/* ============================================================
   Health Check Route
   GET /api/health — confirms the server is running
   ============================================================ */

const express = require('express');
const router = express.Router();
const { db, COLLECTIONS } = require('../config/firebase');

// GET /api/health
router.get('/', async (req, res) => {
    try {
        // Test Firestore connection with a quick read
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

module.exports = router;