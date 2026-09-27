/* ============================================================
   Health Check Route
   GET /api/health — confirms the server is running
   ============================================================ */

const express = require('express');
const router = express.Router();
const { db, COLLECTIONS } = require('../config/firebase');

// Simple status endpoint
router.get('/health', async (req, res) => {
    try {
        // Optional: test Firestore connection with a quick read
        await db.collection(COLLECTIONS.PRODUCTS).limit(1).get();

        res.json({
            status: 'ok',
            message: 'Backend is running',
            timestamp: new Date().toISOString(),
            firestore: 'connected',
            environment: process.env.NODE_ENV || 'development',
        });
    } catch (error) {
        res.status(500).json({
            status: 'error',
            message: 'Backend running but Firestore unreachable',
            error: error.message,
        });
    }
});

// Root endpoint
router.get('/', (req, res) => {
    res.json({
        name: 'ShopEasy API',
        version: '1.0.0',
        endpoints: {
            health: 'GET /api/health',
        },
    });
});

module.exports = router;