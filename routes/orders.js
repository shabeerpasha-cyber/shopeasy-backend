/* ============================================================
   Orders Routes
   Customer: create order, view my orders, view single order
   Admin: view all orders, update status, update tracking
   ============================================================ */

const express = require('express');
const { body, validationResult } = require('express-validator');
const { db, COLLECTIONS } = require('../config/firebase');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
const ORDERS = db.collection(COLLECTIONS.ORDERS);
const PRODUCTS = db.collection(COLLECTIONS.PRODUCTS);

// Valid order statuses (in progression order)
const ORDER_STATUSES = ['Pending', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'];

// ------------------------------------------------------------
// POST /api/orders (auth required)
// Body: { items, address, paymentMethod, paymentDetails }
// Server-side computes: prices, tax, delivery, total
// ------------------------------------------------------------
router.post(
    '/',
    requireAuth,
    [
        body('items').isArray({ min: 1 }).withMessage('At least one item required'),
        body('address').isObject().withMessage('Address required'),
        body('paymentMethod').optional().isIn(['COD', 'Card', 'UPI']).withMessage('Invalid payment method'),
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    status: 'error',
                    message: errors.array()[0].msg,
                });
            }

            const {
                items,
                address,
                paymentMethod = 'COD',
                paymentDetails = {}
            } = req.body;

            // ---- FETCH PRODUCTS FROM DB (never trust client prices) ----
            const orderItems = [];
            let itemsTotal = 0;
            let itemsOriginalTotal = 0;
            let totalDeliveryFee = 0;
            let totalTax = 0;

            for (const item of items) {
                const productDoc = await PRODUCTS.doc(item.productId).get();
                if (!productDoc.exists) {
                    return res.status(400).json({
                        status: 'error',
                        message: `Product ${item.productId} not found.`,
                    });
                }

                const product = productDoc.data();
                const qty = parseInt(item.qty) || 1;

                if (product.stock < qty) {
                    return res.status(400).json({
                        status: 'error',
                        message: `Only ${product.stock} units of ${product.name} available.`,
                    });
                }

                const subtotal = product.price * qty;
                const originalSubtotal = (product.originalPrice || product.price) * qty;
                const deliveryFee = (product.deliveryFee || 0) * qty;
                const tax = Math.round(subtotal * (product.taxPercent || 18) / 100);

                itemsTotal += subtotal;
                itemsOriginalTotal += originalSubtotal;
                totalDeliveryFee += deliveryFee;
                totalTax += tax;

                orderItems.push({
                    productId: productDoc.id,
                    name: product.name,
                    image: product.image,
                    fallbackEmoji: product.fallbackEmoji,
                    category: product.category,
                    qty,
                    price: product.price,
                    originalPrice: product.originalPrice || product.price,
                    subtotal,
                    tax,
                    deliveryFee,
                });
            }

            // ---- TRANSPARENT PRICING ----
            const grandTotal = itemsTotal + totalDeliveryFee + totalTax;
            const savings = itemsOriginalTotal - itemsTotal;

            const pricing = {
                itemsTotal,
                itemsOriginalTotal,
                deliveryFee: totalDeliveryFee,
                tax: totalTax,
                taxPercent: 18,
                grandTotal,
                savings,
                freeDeliveryOver: 999,
            };

            // ---- SANITIZE paymentDetails ----
            // Only keep safe fields, don't trust client for anything critical
            const cleanPaymentDetails = {
                method: paymentMethod,
            };

            if (paymentMethod === 'COD') {
                // Delivery date + time slot for COD
                if (paymentDetails.deliveryDate) {
                    cleanPaymentDetails.deliveryDate = String(paymentDetails.deliveryDate);
                }
                if (paymentDetails.deliverySlot) {
                    cleanPaymentDetails.deliverySlot = String(paymentDetails.deliverySlot);
                }
            } else if (paymentMethod === 'Card') {
                // Never store full card numbers — only last 4
                if (paymentDetails.cardLast4) {
                    cleanPaymentDetails.cardLast4 = String(paymentDetails.cardLast4).slice(-4);
                }
                if (paymentDetails.cardholderName) {
                    cleanPaymentDetails.cardholderName = String(paymentDetails.cardholderName);
                }
            } else if (paymentMethod === 'UPI') {
                if (paymentDetails.upiId) {
                    cleanPaymentDetails.upiId = String(paymentDetails.upiId);
                }
            }

            // ---- CREATE ORDER ----
            const newOrder = {
                userId: req.user.id,
                userEmail: req.user.email,
                userName: req.user.name,
                items: orderItems,
                pricing,
                address,
                paymentMethod,
                paymentDetails: cleanPaymentDetails,
                status: 'Pending',
                timeline: [
                    { status: 'Pending', at: new Date().toISOString(), note: 'Order placed' }
                ],
                deliveryAgent: null,
                estimatedDelivery: cleanPaymentDetails.deliveryDate
                    ? new Date(cleanPaymentDetails.deliveryDate).toISOString()
                    : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
                createdAt: new Date().toISOString(),
            };

            const docRef = await ORDERS.add(newOrder);

            // ---- DECREMENT STOCK ----
            for (const item of items) {
                const productRef = PRODUCTS.doc(item.productId);
                const productDoc = await productRef.get();
                if (productDoc.exists) {
                    const newStock = Math.max(0, productDoc.data().stock - item.qty);
                    await productRef.update({ stock: newStock });
                }
            }

            return res.status(201).json({
                status: 'ok',
                message: 'Order placed successfully.',
                data: { id: docRef.id, ...newOrder },
            });
        } catch (error) {
            console.error('Create order error:', error);
            return res.status(500).json({
                status: 'error',
                message: 'Failed to place order.'
            });
        }
    }
);

// ------------------------------------------------------------
// GET /api/orders/my (auth required)
// ------------------------------------------------------------
router.get('/my', requireAuth, async (req, res) => {
    try {
        const snapshot = await ORDERS
            .where('userId', '==', req.user.id)
            .get();

        const orders = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        return res.json({
            status: 'ok',
            count: orders.length,
            data: orders,
        });
    } catch (error) {
        console.error('Get my orders error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to fetch your orders.'
        });
    }
});

// ------------------------------------------------------------
// GET /api/orders (admin only)
// ------------------------------------------------------------
router.get('/', requireAuth, requireAdmin, async (req, res) => {
    try {
        const snapshot = await ORDERS.get();
        let orders = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        const { status, userId, dateFrom, dateTo } = req.query;

        if (status) orders = orders.filter(o => o.status === status);
        if (userId) orders = orders.filter(o => o.userId === userId);
        if (dateFrom) {
            const from = new Date(dateFrom).getTime();
            orders = orders.filter(o => new Date(o.createdAt).getTime() >= from);
        }
        if (dateTo) {
            const to = new Date(dateTo).getTime() + 24 * 60 * 60 * 1000;
            orders = orders.filter(o => new Date(o.createdAt).getTime() <= to);
        }

        orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        return res.json({
            status: 'ok',
            count: orders.length,
            data: orders,
        });
    } catch (error) {
        console.error('Get all orders error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to fetch orders.'
        });
    }
});

// ------------------------------------------------------------
// GET /api/orders/:id (auth required)
// ------------------------------------------------------------
router.get('/:id', requireAuth, async (req, res) => {
    try {
        const docRef = ORDERS.doc(req.params.id);
        const doc = await docRef.get();

        if (!doc.exists) {
            return res.status(404).json({
                status: 'error',
                message: 'Order not found.'
            });
        }

        const order = { id: doc.id, ...doc.data() };

        if (req.user.role !== 'admin' && order.userId !== req.user.id) {
            return res.status(403).json({
                status: 'error',
                message: 'You do not have access to this order.'
            });
        }

        return res.json({
            status: 'ok',
            data: order,
        });
    } catch (error) {
        console.error('Get order error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to fetch order.'
        });
    }
});

// ------------------------------------------------------------
// PUT /api/orders/:id/status (admin only)
// ------------------------------------------------------------
router.put(
    '/:id/status',
    requireAuth,
    requireAdmin,
    [
        body('status').isIn(ORDER_STATUSES).withMessage('Invalid status'),
        body('note').optional().isString(),
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    status: 'error',
                    message: errors.array()[0].msg,
                });
            }

            const docRef = ORDERS.doc(req.params.id);
            const doc = await docRef.get();

            if (!doc.exists) {
                return res.status(404).json({
                    status: 'error',
                    message: 'Order not found.'
                });
            }

            const { status, note = '' } = req.body;
            const order = doc.data();
            const timeline = order.timeline || [];
            timeline.push({
                status,
                at: new Date().toISOString(),
                note: note || `Status changed to ${status}`,
            });

            await docRef.update({ status, timeline });

            return res.json({
                status: 'ok',
                message: `Order status updated to ${status}.`,
                data: { id: doc.id, ...order, status, timeline },
            });
        } catch (error) {
            console.error('Update status error:', error);
            return res.status(500).json({
                status: 'error',
                message: 'Failed to update order status.'
            });
        }
    }
);

// ------------------------------------------------------------
// PUT /api/orders/:id/tracking (admin only)
// ------------------------------------------------------------
router.put('/:id/tracking', requireAuth, requireAdmin, async (req, res) => {
    try {
        const docRef = ORDERS.doc(req.params.id);
        const doc = await docRef.get();

        if (!doc.exists) {
            return res.status(404).json({
                status: 'error',
                message: 'Order not found.'
            });
        }

        const { deliveryAgent, estimatedDelivery } = req.body;
        const updates = {};

        if (deliveryAgent) updates.deliveryAgent = deliveryAgent;
        if (estimatedDelivery) updates.estimatedDelivery = estimatedDelivery;

        await docRef.update(updates);

        return res.json({
            status: 'ok',
            message: 'Delivery tracking updated.',
            data: { id: doc.id, ...doc.data(), ...updates },
        });
    } catch (error) {
        console.error('Update tracking error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to update tracking.'
        });
    }
});

module.exports = router;