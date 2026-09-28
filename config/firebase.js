/* ============================================================
   Firebase Admin SDK Initialization
   ============================================================ */

const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

// Path to the service account key
const serviceAccountPath = path.join(__dirname, '..', 'serviceAccountKey.json');

// Make sure the key exists before starting
if (!fs.existsSync(serviceAccountPath)) {
    console.error('❌ FATAL: serviceAccountKey.json not found at ' + serviceAccountPath);
    console.error('   Download it from Firebase Console → Project Settings → Service Accounts');
    process.exit(1);
}

const serviceAccount = require(serviceAccountPath);

// Initialize Firebase Admin (only once)
if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: process.env.FIREBASE_PROJECT_ID || serviceAccount.project_id,
    });
    console.log('✅ Firebase Admin SDK initialized for project:', serviceAccount.project_id);
}

// Export the Firestore database and Auth instance
const db = admin.firestore();
const auth = admin.auth();

// Collection names (used across the app)
const COLLECTIONS = {
    USERS: 'users',
    PRODUCTS: 'products',
    ORDERS: 'orders',
    REVIEWS: 'reviews',
    CARTS: 'carts',
};

module.exports = {
    admin,
    db,
    auth,
    COLLECTIONS,
};