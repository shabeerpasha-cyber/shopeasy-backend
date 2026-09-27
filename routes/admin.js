/* ============================================================
   Admin Analytics Routes
   All endpoints require admin authentication
   ============================================================ */

const express = require('express');
const { db, COLLECTIONS } = require('../config/firebase');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
const ORDERS = db.collection(COLLECTIONS.ORDERS);
const PRODUCTS = db.collection(COLLECTIONS.PRODUCTS);

// ------------------------------------------------------------
// HELPER: Validate date string
// ------------------------------------------------------------
function isValidDate(dateStr) {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    return !isNaN(d.getTime());
}

// ------------------------------------------------------------
// HELPER: Get day boundaries
// ------------------------------------------------------------
function getDayBounds(dateStr) {
    const d = new Date(dateStr);
    d.setHours(0, 0, 0, 0);
    const start = d.getTime();
    d.setHours(23, 59, 59, 999);
    const end = d.getTime();
    return { start, end };
}

// ------------------------------------------------------------
// GET /api/admin/analytics/summary
// ------------------------------------------------------------
router.get('/analytics/summary', requireAuth, requireAdmin, async (req, res) => {
    try {
        const [ordersSnap, productsSnap, usersSnap] = await Promise.all([
            ORDERS.get(),
            PRODUCTS.get(),
            db.collection(COLLECTIONS.USERS).get(),
        ]);

        const orders = ordersSnap.docs.map(d => d.data());

        let totalRevenue = 0;
        let totalCost = 0;
        let completedOrders = 0;
        let pendingOrders = 0;
        let cancelledOrders = 0;

        for (const order of orders) {
            if (order.status === 'Cancelled') {
                cancelledOrders++;
                continue;
            }

            completedOrders++;
            if (['Pending', 'Packed', 'Shipped', 'Out for Delivery'].includes(order.status)) {
                pendingOrders++;
            }

            const orderRevenue = order.pricing ? order.pricing.itemsTotal : 0;
            totalRevenue += orderRevenue;

            if (order.items && order.items.length) {
                const productDocs = await Promise.all(
                    order.items.map(item => PRODUCTS.doc(item.productId).get())
                );
                for (let i = 0; i < order.items.length; i++) {
                    const costPrice = productDocs[i].exists ? (productDocs[i].data().costPrice || 0) : 0;
                    totalCost += costPrice * order.items[i].qty;
                }
            }
        }

        const profit = totalRevenue - totalCost;
        const avgOrderValue = completedOrders > 0 ? Math.round(totalRevenue / completedOrders) : 0;
        const profitMargin = totalRevenue > 0 ? Math.round((profit / totalRevenue) * 100 * 10) / 10 : 0;

        return res.json({
            status: 'ok',
            data: {
                totalRevenue,
                totalCost,
                profit,
                profitMargin,
                loss: profit < 0 ? Math.abs(profit) : 0,
                totalOrders: orders.length,
                completedOrders,
                pendingOrders,
                cancelledOrders,
                avgOrderValue,
                totalProducts: productsSnap.size,
                totalUsers: usersSnap.size,
            },
        });
    } catch (error) {
        console.error('Summary error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to compute summary.'
        });
    }
});

// ------------------------------------------------------------
// GET /api/admin/analytics/daily?date=YYYY-MM-DD
// ------------------------------------------------------------
router.get('/analytics/daily', requireAuth, requireAdmin, async (req, res) => {
    try {
        const { date } = req.query;

        if (!isValidDate(date)) {
            return res.status(400).json({
                status: 'error',
                message: 'Valid date query param required (YYYY-MM-DD).'
            });
        }

        const { start, end } = getDayBounds(date);
        const snapshot = await ORDERS.get();
        const allOrders = snapshot.docs.map(d => d.data());

        const orders = allOrders.filter(o => {
            const t = new Date(o.createdAt).getTime();
            return t >= start && t <= end && o.status !== 'Cancelled';
        });

        let revenue = 0;
        let cost = 0;
        let itemCount = 0;

        for (const order of orders) {
            revenue += order.pricing ? order.pricing.itemsTotal : 0;

            if (order.items) {
                itemCount += order.items.reduce((sum, i) => sum + i.qty, 0);

                const productDocs = await Promise.all(
                    order.items.map(item => PRODUCTS.doc(item.productId).get())
                );
                for (let i = 0; i < order.items.length; i++) {
                    const costPrice = productDocs[i].exists ? (productDocs[i].data().costPrice || 0) : 0;
                    cost += costPrice * order.items[i].qty;
                }
            }
        }

        const profit = revenue - cost;

        return res.json({
            status: 'ok',
            data: {
                date,
                orders: orders.length,
                itemCount,
                revenue,
                cost,
                profit,
                profitMargin: revenue > 0 ? Math.round((profit / revenue) * 100 * 10) / 10 : 0,
                avgOrderValue: orders.length > 0 ? Math.round(revenue / orders.length) : 0,
            },
        });
    } catch (error) {
        console.error('Daily analytics error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to compute daily analytics.'
        });
    }
});

// ------------------------------------------------------------
// GET /api/admin/analytics/range?from=...&to=...
// ------------------------------------------------------------
router.get('/analytics/range', requireAuth, requireAdmin, async (req, res) => {
    try {
        const { from, to } = req.query;

        if (!isValidDate(from) || !isValidDate(to)) {
            return res.status(400).json({
                status: 'error',
                message: 'Valid from and to query params required.'
            });
        }

        const start = getDayBounds(from).start;
        const end = getDayBounds(to).end;

        const snapshot = await ORDERS.get();
        const allOrders = snapshot.docs.map(d => d.data());

        const orders = allOrders.filter(o => {
            const t = new Date(o.createdAt).getTime();
            return t >= start && t <= end && o.status !== 'Cancelled';
        });

        let revenue = 0;
        let cost = 0;

        for (const order of orders) {
            revenue += order.pricing ? order.pricing.itemsTotal : 0;

            if (order.items) {
                const productDocs = await Promise.all(
                    order.items.map(item => PRODUCTS.doc(item.productId).get())
                );
                for (let i = 0; i < order.items.length; i++) {
                    const costPrice = productDocs[i].exists ? (productDocs[i].data().costPrice || 0) : 0;
                    cost += costPrice * order.items[i].qty;
                }
            }
        }

        const profit = revenue - cost;

        return res.json({
            status: 'ok',
            data: {
                from,
                to,
                orders: orders.length,
                revenue,
                cost,
                profit,
                profitMargin: revenue > 0 ? Math.round((profit / revenue) * 100 * 10) / 10 : 0,
                avgOrderValue: orders.length > 0 ? Math.round(revenue / orders.length) : 0,
            },
        });
    } catch (error) {
        console.error('Range analytics error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to compute range analytics.'
        });
    }
});

// ------------------------------------------------------------
// GET /api/admin/analytics/daily-series?days=30
// ------------------------------------------------------------
router.get('/analytics/daily-series', requireAuth, requireAdmin, async (req, res) => {
    try {
        const days = Math.min(parseInt(req.query.days) || 30, 90);
        const snapshot = await ORDERS.get();
        const allOrders = snapshot.docs.map(d => d.data());

        const series = {};
        const today = new Date();
        today.setHours(23, 59, 59, 999);

        for (let i = days - 1; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            const key = d.toISOString().split('T')[0];
            series[key] = { date: key, orders: 0, revenue: 0 };
        }

        allOrders.forEach(order => {
            if (order.status === 'Cancelled') return;
            const key = new Date(order.createdAt).toISOString().split('T')[0];
            if (series[key]) {
                series[key].orders++;
                series[key].revenue += order.pricing ? order.pricing.itemsTotal : 0;
            }
        });

        const data = Object.values(series).sort((a, b) => a.date.localeCompare(b.date));

        return res.json({
            status: 'ok',
            days,
            data,
        });
    } catch (error) {
        console.error('Daily series error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to compute daily series.'
        });
    }
});

// ------------------------------------------------------------
// GET /api/admin/analytics/monthly
// ------------------------------------------------------------
router.get('/analytics/monthly', requireAuth, requireAdmin, async (req, res) => {
    try {
        const snapshot = await ORDERS.get();
        const allOrders = snapshot.docs.map(d => d.data());

        const months = {};
        allOrders.forEach(order => {
            if (order.status === 'Cancelled') return;
            const d = new Date(order.createdAt);
            const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
            if (!months[key]) {
                months[key] = { month: key, orders: 0, revenue: 0 };
            }
            months[key].orders++;
            months[key].revenue += order.pricing ? order.pricing.itemsTotal : 0;
        });

        const data = Object.values(months).sort((a, b) => a.month.localeCompare(b.month));

        return res.json({
            status: 'ok',
            data,
        });
    } catch (error) {
        console.error('Monthly error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to compute monthly data.'
        });
    }
});

// ------------------------------------------------------------
// GET /api/admin/analytics/top-products?limit=10
// ------------------------------------------------------------
router.get('/analytics/top-products', requireAuth, requireAdmin, async (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 10, 50);
        const snapshot = await ORDERS.get();
        const allOrders = snapshot.docs.map(d => d.data());

        const productStats = {};

        allOrders.forEach(order => {
            if (order.status === 'Cancelled') return;
            if (!order.items) return;

            order.items.forEach(item => {
                if (!productStats[item.productId]) {
                    productStats[item.productId] = {
                        productId: item.productId,
                        name: item.name,
                        image: item.image,
                        category: item.category,
                        totalQty: 0,
                        totalRevenue: 0,
                        orderCount: 0,
                    };
                }
                productStats[item.productId].totalQty += item.qty;
                productStats[item.productId].totalRevenue += item.subtotal || (item.price * item.qty);
                productStats[item.productId].orderCount++;
            });
        });

        const topProducts = Object.values(productStats)
            .sort((a, b) => b.totalQty - a.totalQty)
            .slice(0, limit);

        return res.json({
            status: 'ok',
            data: topProducts,
        });
    } catch (error) {
        console.error('Top products error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to compute top products.'
        });
    }
});

// ------------------------------------------------------------
// GET /api/admin/analytics/categories
// ------------------------------------------------------------
router.get('/analytics/categories', requireAuth, requireAdmin, async (req, res) => {
    try {
        const snapshot = await ORDERS.get();
        const allOrders = snapshot.docs.map(d => d.data());

        const categories = {};

        allOrders.forEach(order => {
            if (order.status === 'Cancelled') return;
            if (!order.items) return;

            order.items.forEach(item => {
                const cat = item.category || 'other';
                if (!categories[cat]) {
                    categories[cat] = { category: cat, qty: 0, revenue: 0 };
                }
                categories[cat].qty += item.qty;
                categories[cat].revenue += item.subtotal || (item.price * item.qty);
            });
        });

        const data = Object.values(categories).sort((a, b) => b.revenue - a.revenue);

        return res.json({
            status: 'ok',
            data,
        });
    } catch (error) {
        console.error('Categories analytics error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to compute category analytics.'
        });
    }
});

// ------------------------------------------------------------
// GET /api/admin/analytics/status-breakdown
// ------------------------------------------------------------
router.get('/analytics/status-breakdown', requireAuth, requireAdmin, async (req, res) => {
    try {
        const snapshot = await ORDERS.get();
        const allOrders = snapshot.docs.map(d => d.data());

        const counts = {
            'Pending': 0,
            'Packed': 0,
            'Shipped': 0,
            'Out for Delivery': 0,
            'Delivered': 0,
            'Cancelled': 0,
        };

        allOrders.forEach(order => {
            if (counts[order.status] !== undefined) {
                counts[order.status]++;
            }
        });

        const data = Object.entries(counts).map(([status, count]) => ({ status, count }));

        return res.json({
            status: 'ok',
            data,
        });
    } catch (error) {
        console.error('Status breakdown error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to compute status breakdown.'
        });
    }
});

// ------------------------------------------------------------
// GET /api/admin/users
// ------------------------------------------------------------
router.get('/users', requireAuth, requireAdmin, async (req, res) => {
    try {
        const snapshot = await db.collection(COLLECTIONS.USERS).get();
        const users = snapshot.docs.map(doc => {
            const data = doc.data();
            delete data.password;
            return { id: doc.id, ...data };
        });

        users.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

        return res.json({
            status: 'ok',
            count: users.length,
            data: users,
        });
    } catch (error) {
        console.error('List users error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to fetch users.'
        });
    }
});

module.exports = router;