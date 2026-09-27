/* ============================================================
   Products Routes
   Public: list, get single, categories, featured
   Admin: create, update, delete
   ============================================================ */

const express = require('express');
const { body, validationResult, query } = require('express-validator');
const { db, COLLECTIONS } = require('../config/firebase');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
const PRODUCTS = db.collection(COLLECTIONS.PRODUCTS);

// ------------------------------------------------------------
// HELPER: Convert Firestore doc → clean product object
// Includes both the Firestore document ID and the internal numeric ID
// ------------------------------------------------------------
function toProduct(doc) {
    const data = doc.data() || {};
    return {
        ...data,
        firestoreId: doc.id,       // real Firestore document ID (random string)
        internalId: data.id,         // numeric id from the seed script (1..500)
        id: doc.id,                  // alias: default `id` = firestoreId (safest for frontend)
    };
}

// ------------------------------------------------------------
// GET /api/products
// Query params:
//   page       (default 1)
//   limit      (default 24, max 100)
//   category   (optional, e.g. "mobiles")
//   search     (optional)
//   minPrice   (optional)
//   maxPrice   (optional)
//   minRating  (optional)
//   sort       (popular | price_asc | price_desc | rating | newest | discount)
// ------------------------------------------------------------
router.get(
    '/',
    [
        query('page').optional().isInt({ min: 1 }).toInt(),
        query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    ],
    async (req, res) => {
        try {
            const page = parseInt(req.query.page) || 1;
            const limit = Math.min(parseInt(req.query.limit) || 24, 100);
            const category = (req.query.category || '').trim();
            const search = (req.query.search || '').trim().toLowerCase();
            const minPrice = parseFloat(req.query.minPrice) || 0;
            const maxPrice = parseFloat(req.query.maxPrice) || Number.MAX_SAFE_INTEGER;
            const minRating = parseFloat(req.query.minRating) || 0;
            const sort = (req.query.sort || 'popular').toLowerCase();

            const snapshot = await PRODUCTS.get();
            let products = snapshot.docs.map(toProduct);

            // ---------- FILTERS ----------
            if (category) {
                products = products.filter(p => p.category === category);
            }

            if (search) {
                products = products.filter(p =>
                    p.name.toLowerCase().includes(search) ||
                    (p.description || '').toLowerCase().includes(search)
                );
            }

            if (minPrice || maxPrice !== Number.MAX_SAFE_INTEGER) {
                products = products.filter(p => p.price >= minPrice && p.price <= maxPrice);
            }

            if (minRating) {
                products = products.filter(p => p.rating >= minRating);
            }

            // ---------- SORT ----------
            switch (sort) {
                case 'price_asc':
                    products.sort((a, b) => a.price - b.price);
                    break;
                case 'price_desc':
                    products.sort((a, b) => b.price - a.price);
                    break;
                case 'rating':
                    products.sort((a, b) => b.rating - a.rating);
                    break;
                case 'newest':
                    products.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
                    break;
                case 'discount':
                    products.sort((a, b) => b.discount - a.discount);
                    break;
                case 'popular':
                default:
                    products.sort((a, b) => b.reviews - a.reviews);
            }

            // ---------- PAGINATION ----------
            const total = products.length;
            const totalPages = Math.ceil(total / limit);
            const start = (page - 1) * limit;
            const paginated = products.slice(start, start + limit);

            return res.json({
                status: 'ok',
                data: paginated,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages,
                    hasNext: page < totalPages,
                    hasPrev: page > 1,
                },
                filters: {
                    category: category || null,
                    search: search || null,
                    minPrice,
                    maxPrice: maxPrice === Number.MAX_SAFE_INTEGER ? null : maxPrice,
                    minRating,
                    sort,
                },
            });
        } catch (error) {
            console.error('Products list error:', error);
            return res.status(500).json({
                status: 'error',
                message: 'Failed to fetch products.'
            });
        }
    }
);

// ------------------------------------------------------------
// GET /api/products/categories
// Returns list of categories with counts
// ------------------------------------------------------------
router.get('/categories', async (req, res) => {
    try {
        const snapshot = await PRODUCTS.get();
        const counts = {};

        snapshot.docs.forEach(doc => {
            const cat = doc.data().category;
            if (cat) counts[cat] = (counts[cat] || 0) + 1;
        });

        const categories = [
            { id: 'mobiles',     name: 'Mobiles',     icon: '📱' },
            { id: 'fashion',     name: 'Fashion',     icon: '👕' },
            { id: 'electronics', name: 'Electronics', icon: '💻' },
            { id: 'home',        name: 'Home',        icon: '🏠' },
            { id: 'gaming',      name: 'Gaming',      icon: '🎮' },
            { id: 'books',       name: 'Books',       icon: '📚' },
            { id: 'sports',      name: 'Sports',      icon: '🏃' },
            { id: 'appliances',  name: 'Appliances',  icon: '🍳' },
        ].map(c => ({ ...c, count: counts[c.id] || 0 }));

        return res.json({
            status: 'ok',
            data: categories,
        });
    } catch (error) {
        console.error('Categories error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to fetch categories.'
        });
    }
});

// ------------------------------------------------------------
// GET /api/products/featured
// Top rated products for homepage
// ------------------------------------------------------------
router.get('/featured', async (req, res) => {
    try {
        const snapshot = await PRODUCTS.limit(100).get();
        let products = snapshot.docs.map(toProduct);

        products.sort((a, b) => b.rating - a.rating);
        products = products.slice(0, 8);

        return res.json({
            status: 'ok',
            data: products,
        });
    } catch (error) {
        console.error('Featured error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to fetch featured products.'
        });
    }
});

// ------------------------------------------------------------
// GET /api/products/:id
// Get single product by Firestore document ID
// ------------------------------------------------------------
router.get('/:id', async (req, res) => {
    try {
        const docRef = PRODUCTS.doc(req.params.id);
        const doc = await docRef.get();

        if (!doc.exists) {
            return res.status(404).json({
                status: 'error',
                message: 'Product not found.'
            });
        }

        return res.json({
            status: 'ok',
            data: toProduct(doc),
        });
    } catch (error) {
        console.error('Get product error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to fetch product.'
        });
    }
});

// ------------------------------------------------------------
// POST /api/products (admin only)
// ------------------------------------------------------------
router.post(
    '/',
    requireAuth,
    requireAdmin,
    [
        body('name').trim().isLength({ min: 2, max: 200 }).withMessage('Name is required'),
        body('price').isFloat({ min: 0 }).withMessage('Valid price required'),
        body('category').trim().notEmpty().withMessage('Category required'),
        body('stock').optional().isInt({ min: 0 }).withMessage('Stock must be non-negative'),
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
                name, description = '', category, image = '📦',
                fallbackEmoji = '📦', price, originalPrice,
                stock = 0, discount = 0,
            } = req.body;

            const newProduct = {
                name,
                description,
                category,
                image,
                fallbackEmoji,
                price: Number(price),
                originalPrice: Number(originalPrice) || Number(price),
                discount: Number(discount),
                rating: 4.0,
                reviews: 0,
                stock: Number(stock),
                deliveryFee: Number(price) > 999 ? 0 : 49,
                taxPercent: 18,
                priceHistory: [
                    { price: Number(originalPrice) || Number(price), date: new Date().toISOString() }
                ],
                createdAt: new Date().toISOString(),
            };

            const docRef = await PRODUCTS.add(newProduct);
            const savedDoc = await docRef.get();

            return res.status(201).json({
                status: 'ok',
                message: 'Product created.',
                data: toProduct(savedDoc),
            });
        } catch (error) {
            console.error('Create product error:', error);
            return res.status(500).json({
                status: 'error',
                message: 'Failed to create product.'
            });
        }
    }
);

// ------------------------------------------------------------
// PUT /api/products/:id (admin only)
// ------------------------------------------------------------
router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        const docRef = PRODUCTS.doc(req.params.id);
        const doc = await docRef.get();

        if (!doc.exists) {
            return res.status(404).json({
                status: 'error',
                message: 'Product not found.'
            });
        }

        const updates = { ...req.body };
        delete updates.id;
        delete updates.firestoreId;
        delete updates.internalId;
        delete updates.createdAt;

        await docRef.update(updates);
        const updatedDoc = await docRef.get();

        return res.json({
            status: 'ok',
            message: 'Product updated.',
            data: toProduct(updatedDoc),
        });
    } catch (error) {
        console.error('Update product error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to update product.'
        });
    }
});

// ------------------------------------------------------------
// DELETE /api/products/:id (admin only)
// ------------------------------------------------------------
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        const docRef = PRODUCTS.doc(req.params.id);
        const doc = await docRef.get();

        if (!doc.exists) {
            return res.status(404).json({
                status: 'error',
                message: 'Product not found.'
            });
        }

        await docRef.delete();

        return res.json({
            status: 'ok',
            message: 'Product deleted.'
        });
    } catch (error) {
        console.error('Delete product error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Failed to delete product.'
        });
    }
});

module.exports = router;