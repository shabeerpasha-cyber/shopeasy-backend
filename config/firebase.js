/* ============================================================
   Firebase Admin SDK Initialization
   Supports BOTH:
   1. Env vars (Render production)
   2. serviceAccountKey.json file (local dev)
   ============================================================ */

const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

let serviceAccount;

// ---------- Priority 1: Load from env vars (Render) ----------
if (process.env.FIREBASE_PRIVATE_KEY && process.env.FIREBASE_CLIENT_EMAIL) {
    console.log('🔑 Loading Firebase credentials from environment variables');

    serviceAccount = {
        type: process.env.FIREBASE_TYPE || 'service_account',
        project_id: process.env.FIREBASE_PROJECT_ID,
        private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
        // Replace literal \n with real newlines (env vars store it as string)
        private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        client_email: process.env.FIREBASE_CLIENT_EMAIL,
        client_id: process.env.FIREBASE_CLIENT_ID,
        auth_uri: 'https://accounts.google.com/o/oauth2/auth',
        token_uri: 'https://oauth2.googleapis.com/token',
        auth_provider_x509_cert_url: 'https://www.googleapis.com/oauth2/v1/certs',
        client_x509_cert_url: process.env.FIREBASE_CLIENT_X509_CERT_URL,
    };
} else {
    // ---------- Priority 2: Load from JSON file (local dev) ----------
    // Check both possible locations: project root and config/ folder
    const possiblePaths = [
        path.join(__dirname, '..', 'serviceAccountKey.json'),  // project root
        path.join(__dirname, 'serviceAccountKey.json'),         // config/ folder
    ];

    let foundPath = null;
    for (const p of possiblePaths) {
        if (fs.existsSync(p)) {
            foundPath = p;
            break;
        }
    }

    if (!foundPath) {
        console.error('❌ FATAL: Firebase credentials not found');
        console.error('   Tried env vars: FIREBASE_PRIVATE_KEY, FIREBASE_CLIENT_EMAIL');
        console.error('   Tried files:');
        possiblePaths.forEach(p => console.error('     - ' + p));
        console.error('   Download serviceAccountKey.json from Firebase Console → Project Settings → Service Accounts');
        process.exit(1);
    }

    console.log('📁 Loading Firebase credentials from file:', foundPath);
    serviceAccount = require(foundPath);
}

// ---------- Initialize Firebase Admin (only once) ----------
if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: process.env.FIREBASE_PROJECT_ID || serviceAccount.project_id,
    });
    console.log('✅ Firebase Admin SDK initialized for project:', serviceAccount.project_id);
}

// ---------- Export the Firestore database and Auth instance ----------
const db = admin.firestore();
const auth = admin.auth();

// ---------- Collection names ----------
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