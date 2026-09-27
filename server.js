/* ============================================================
   ShopEasy Backend Server
   Node.js + Express + Firebase
   ============================================================ */

// Load environment variables FIRST
require('dotenv').config();
const helmet = require("helmet");
const express = require('express');
const cors = require('cors');
const path = require('path');
const { apiLimiter } = require('./middleware/rateLimit');

// Initialize Firebase (imports trigger initialization)
require('./config/firebase');

// Import route modules
const healthRoutes = require('./routes/health');
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');
const adminRoutes = require('./routes/admin');

// ============================================================
// Express App Setup
// ============================================================
const app = express();
app.use(helmet());
const PORT = process.env.PORT || 3000;

// ============================================================
// Middleware
// ============================================================

// CORS — allow frontend to call this API
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim());
// Rate limit all API requests
app.use('/api', apiLimiter);
app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (file:// pages, curl, mobile apps)
        if (!origin) return callback(null, true);
        // Allow any localhost origin during development
        if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
            return callback(null, true);
        }
        // Check against whitelist
        if (allowedOrigins.indexOf(origin) !== -1) {
            return callback(null, true);
        }
        callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
}));

// Body parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Simple request logger (dev only)
if (process.env.NODE_ENV !== 'production') {
    app.use((req, res, next) => {
        console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
        next();
    });
}

// ============================================================
// API ROUTES (must come BEFORE static files)
// ============================================================
// API ROUTES (must come BEFORE static files)
app.use('/api', apiLimiter);
app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);

// ============================================================
// SERVE FRONTEND (static files from online-shop folder)
// ============================================================
const FRONTEND_PATH = path.join(__dirname, '..', 'online-shop');
app.use(express.static(FRONTEND_PATH));

// ============================================================
// 404 HANDLER (for unmatched API routes)
// ============================================================
app.use('/api', (req, res) => {
    res.status(404).json({
        status: 'error',
        message: 'API endpoint not found',
        path: req.path,
    });
});

// SPA fallback — any non-API route serves index.html
app.get(/^\/(?!api).*/, (req, res) => {
    res.sendFile(path.join(FRONTEND_PATH, 'index.html'));
});

// ============================================================
// GLOBAL ERROR HANDLER
// ============================================================
app.use((err, req, res, next) => {
    console.error('❌ Server error:', err);
    res.status(err.status || 500).json({
        status: 'error',
        message: err.message || 'Internal server error',
    });
});

// ============================================================
// START SERVER
// ============================================================
app.listen(PORT, () => {
    console.log('');
    console.log('═══════════════════════════════════════════════════════');
    console.log(`🚀 ShopEasy Backend Server running on port ${PORT}`);
    console.log(`📍 API:  http://localhost:${PORT}/api/health`);
    console.log(`🌐 Site: http://localhost:${PORT}/index.html`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log('═══════════════════════════════════════════════════════');
    console.log('');
});