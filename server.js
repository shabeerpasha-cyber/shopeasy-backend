/* ============================================================
   ShopEasy Backend Server
   Node.js + Express + Firebase
   ============================================================ */

// Load environment variables FIRST
require('dotenv').config();

const helmet = require('helmet');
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
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'",
        "'unsafe-inline'",
        "'unsafe-eval'",
        "https://cdn.jsdelivr.net",
        "https://cdnjs.cloudflare.com"
      ],
      scriptSrcAttr: ["'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:", "https:", "blob:"],
      connectSrc: ["'self'", "http://localhost:3000", "https://shopeasy-backend-7q1j.onrender.com"],
    }
  },
  crossOriginEmbedderPolicy: false,
}));

const PORT = process.env.PORT || 3000;

// ============================================================
// Middleware
// ============================================================

// CORS — allow configured origins
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean);

app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (mobile apps, curl, same-origin)
        if (!origin) return callback(null, true);
        if (allowedOrigins.indexOf(origin) !== -1) return callback(null, true);
        // In development, allow any localhost
        if (process.env.NODE_ENV === 'development' && origin.indexOf('localhost') !== -1) {
            return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
    },
    credentials: true
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting on API routes
app.use('/api', apiLimiter);

// Request logging (dev only)
if (process.env.NODE_ENV !== 'production') {
    app.use((req, res, next) => {
        console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
        next();
    });
}

// ============================================================
// Static Files (frontend)
// ============================================================

const FRONTEND_PATH = path.join(__dirname, '..', 'online-shop');

// Serve static files
app.use(express.static(FRONTEND_PATH));

// Also serve if backend folder is deployed alone
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
const { cacheMiddleware } = require('./middleware/cache');

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);

// Products — cache for 5 minutes (products rarely change)
app.use('/api/products', cacheMiddleware(300), productRoutes);

// Orders — cache for 30 seconds (updates when order placed)
app.use('/api/orders', cacheMiddleware(30), orderRoutes);

// Admin analytics — cache for 5 minutes (heavy reads, chart data changes slowly)
app.use('/api/admin/analytics', cacheMiddleware(300));
app.use('/api/admin', adminRoutes);
// ============================================================
// Root route
// ============================================================

app.get('/', (req, res) => {
    res.json({
        name: 'ShopEasy API',
        status: 'ok',
        version: '1.0.0',
        endpoints: {
            health: '/api/health',
            auth: '/api/auth',
            products: '/api/products',
            orders: '/api/orders',
            admin: '/api/admin'
        }
    });
});

// ============================================================
// 404 handler
// ============================================================

app.use((req, res) => {
    if (req.path.startsWith('/api')) {
        return res.status(404).json({ error: 'Endpoint not found' });
    }
    // For non-API routes, serve index.html (SPA fallback)
    res.sendFile(path.join(FRONTEND_PATH, 'index.html'), (err) => {
        if (err) {
            res.status(404).send('Not Found');
        }
    });
});

// ============================================================
// Error handler
// ============================================================

app.use((err, req, res, next) => {
    console.error('Server error:', err.message);
    if (process.env.NODE_ENV === 'production') {
        res.status(err.status || 500).json({ error: 'Something went wrong' });
    } else {
        res.status(err.status || 500).json({
            error: err.message,
            stack: err.stack
        });
    }
});

// ============================================================
// Start server
// ============================================================

app.listen(PORT, () => {
    console.log('');
    console.log('═══════════════════════════════════════════════════');
    console.log('🚀 ShopEasy Backend Server running on port ' + PORT);
    console.log('🔗 API:  http://localhost:' + PORT + '/api/health');
    console.log('🌐 Site: http://localhost:' + PORT + '/index.html');
    console.log('📦 Environment: ' + (process.env.NODE_ENV || 'development'));
    console.log('═══════════════════════════════════════════════════');
    console.log('');
});

module.exports = app;
