/* ============================================================
   Auth Routes — Register, Login, Me
   ============================================================ */

const express = require('express');
const bcrypt = require('bcryptjs');
const { body, validationResult } = require('express-validator');
const { db, COLLECTIONS } = require('../config/firebase');
const { signToken, requireAuth } = require('../middleware/auth');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimit');

const router = express.Router();

// ------------------------------------------------------------
// POST /api/auth/register
// Body: { name, email, password }
// ------------------------------------------------------------
router.post(
    '/register',
    registerLimiter,
    [
        body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Name must be 2-60 characters'),
        body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
        body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    ],
    async (req, res) => {
        try {
            // Validate
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    status: 'error',
                    message: errors.array()[0].msg,
                    errors: errors.array(),
                });
            }

            const { name, email, password } = req.body;

            // Check if email already exists
            const existing = await db
                .collection(COLLECTIONS.USERS)
                .where('email', '==', email)
                .limit(1)
                .get();

            if (!existing.empty) {
                return res.status(409).json({
                    status: 'error',
                    message: 'Email already registered.'
                });
            }

            // Hash password with bcrypt (10 rounds)
            const hashedPassword = await bcrypt.hash(password, 10);

            // Create user in Firestore
            const userRef = await db.collection(COLLECTIONS.USERS).add({
                name,
                email,
                password: hashedPassword,
                role: 'user',
                createdAt: new Date().toISOString(),
            });

            // Sign JWT
            const token = signToken(userRef.id);

            return res.status(201).json({
                status: 'ok',
                message: 'Account created successfully.',
                token,
                user: {
                    id: userRef.id,
                    name,
                    email,
                    role: 'user',
                },
            });
        } catch (error) {
            console.error('Register error:', error);
            return res.status(500).json({
                status: 'error',
                message: 'Registration failed. Please try again.'
            });
        }
    }
);

// ------------------------------------------------------------
// POST /api/auth/login
// Body: { email, password }
// ------------------------------------------------------------
router.post(
    '/login',
    loginLimiter,
    [
        body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
        body('password').notEmpty().withMessage('Password is required'),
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

            const { email, password } = req.body;

            // Find user by email
            const snapshot = await db
                .collection(COLLECTIONS.USERS)
                .where('email', '==', email)
                .limit(1)
                .get();

            if (snapshot.empty) {
                return res.status(401).json({
                    status: 'error',
                    message: 'Invalid email or password.'
                });
            }

            const userDoc = snapshot.docs[0];
            const userData = userDoc.data();

            // Compare password with bcrypt hash
            const match = await bcrypt.compare(password, userData.password);
            if (!match) {
                return res.status(401).json({
                    status: 'error',
                    message: 'Invalid email or password.'
                });
            }

            // Sign JWT
            const token = signToken(userDoc.id);

            return res.json({
                status: 'ok',
                message: 'Login successful.',
                token,
                user: {
                    id: userDoc.id,
                    name: userData.name,
                    email: userData.email,
                    role: userData.role || 'user',
                },
            });
        } catch (error) {
            console.error('Login error:', error);
            return res.status(500).json({
                status: 'error',
                message: 'Login failed. Please try again.'
            });
        }
    }
);

// ------------------------------------------------------------
// GET /api/auth/me
// Requires: Authorization: Bearer <token>
// ------------------------------------------------------------
router.get('/me', requireAuth, (req, res) => {
    res.json({
        status: 'ok',
        user: req.user,
    });
});

// ------------------------------------------------------------
// POST /api/auth/logout
// Note: With JWT, logout is client-side (delete token).
// This endpoint exists for symmetry / future token blacklist.
// ------------------------------------------------------------
router.post('/logout', (req, res) => {
    res.json({
        status: 'ok',
        message: 'Logged out. Please delete your token client-side.'
    });
});

module.exports = router;