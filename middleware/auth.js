/* ============================================================
   Auth Middleware — JWT Verification
   ============================================================ */

const jwt = require('jsonwebtoken');
const { db } = require('../config/firebase');

/**
 * Verify JWT token from Authorization header
 * Attaches req.user = { id, email, role, name } on success
 */
async function requireAuth(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                status: 'error',
                message: 'No token provided. Please log in.'
            });
        }

        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Fetch fresh user from Firestore (to get latest role, etc.)
        const userDoc = await db.collection('users').doc(decoded.userId).get();
        if (!userDoc.exists) {
            return res.status(401).json({
                status: 'error',
                message: 'User no longer exists.'
            });
        }

        const userData = userDoc.data();
        req.user = {
            id: userDoc.id,
            email: userData.email,
            name: userData.name,
            role: userData.role || 'user',
        };

        next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                status: 'error',
                message: 'Token expired. Please log in again.'
            });
        }
        return res.status(401).json({
            status: 'error',
            message: 'Invalid token.'
        });
    }
}

/**
 * Require admin role (must be used AFTER requireAuth)
 */
function requireAdmin(req, res, next) {
    if (!req.user) {
        return res.status(401).json({
            status: 'error',
            message: 'Not authenticated.'
        });
    }
    if (req.user.role !== 'admin') {
        return res.status(403).json({
            status: 'error',
            message: 'Admin access required.'
        });
    }
    next();
}

/**
 * Sign a JWT for a user
 */
function signToken(userId) {
    return jwt.sign(
        { userId },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
}

module.exports = {
    requireAuth,
    requireAdmin,
    signToken,
};