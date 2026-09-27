/* ============================================================
   Firestore Seed Script — Compact
   Generates 500 products + 1 admin user
   Run with: node seed/seedFirestore.js
   ============================================================ */

require('dotenv').config();
const admin = require('firebase-admin');
const path = require('path');
const bcrypt = require('bcryptjs');

const serviceAccount = require('../config/serviceAccountKey.json');
if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
    });
}
const db = admin.firestore();

// ------------------------------------------------------------
// 40 BASE PRODUCTS (will be expanded to 500)
// ------------------------------------------------------------
const BASE_PRODUCTS = [
    // MOBILES
    { name: 'iPhone 15 Pro', cat: 'mobiles', emoji: '📱', base: 129999, desc: 'Titanium build, A17 Pro chip, 48MP camera' },
    { name: 'Samsung Galaxy S24', cat: 'mobiles', emoji: '📱', base: 79999, desc: 'Snapdragon 8 Gen 3, 120Hz AMOLED' },
    { name: 'OnePlus 12', cat: 'mobiles', emoji: '📱', base: 64999, desc: 'Hasselblad camera, 100W charging' },
    { name: 'Google Pixel 8', cat: 'mobiles', emoji: '📱', base: 75999, desc: 'Tensor G3 chip, best camera' },
    { name: 'Xiaomi 14', cat: 'mobiles', emoji: '📱', base: 69999, desc: 'Leica optics, flagship performance' },

    // FASHION
    { name: 'Nike Air Max', cat: 'fashion', emoji: '👟', base: 12999, desc: 'Iconic Air cushioning' },
    { name: 'Adidas Ultraboost', cat: 'fashion', emoji: '👟', base: 17999, desc: 'Responsive Boost midsole' },
    { name: 'Levis 511 Jeans', cat: 'fashion', emoji: '👖', base: 3999, desc: 'Slim fit premium denim' },
    { name: 'H&M Cotton T-Shirt', cat: 'fashion', emoji: '👕', base: 799, desc: 'Organic cotton everyday tee' },
    { name: 'Ray-Ban Aviator', cat: 'fashion', emoji: '🕶️', base: 8999, desc: 'Classic aviator UV400' },
    { name: 'Fossil Chronograph', cat: 'fashion', emoji: '⌚', base: 9999, desc: 'Stainless steel watch' },

    // ELECTRONICS
    { name: 'MacBook Air M3', cat: 'electronics', emoji: '💻', base: 114999, desc: 'M3 chip, 18-hour battery' },
    { name: 'Sony WH-1000XM5', cat: 'electronics', emoji: '🎧', base: 29999, desc: 'Industry-leading noise cancellation' },
    { name: 'AirPods Pro 2', cat: 'electronics', emoji: '🎧', base: 24999, desc: 'Adaptive audio USB-C' },
    { name: 'iPad Air 5', cat: 'electronics', emoji: '📱', base: 59999, desc: 'M1 chip Liquid Retina' },
    { name: 'Canon EOS R50', cat: 'electronics', emoji: '📷', base: 68999, desc: 'Compact mirrorless 4K' },

    // HOME
    { name: 'Ceramic Plant Pot', cat: 'home', emoji: '🪴', base: 899, desc: 'Minimalist drainage design' },
    { name: 'Cotton Throw Blanket', cat: 'home', emoji: '🛋️', base: 1899, desc: 'Soft woven cotton' },
    { name: 'Scented Candle Set', cat: 'home', emoji: '🕯️', base: 1299, desc: 'Soy wax 3-pack' },
    { name: 'Wall Clock Minimal', cat: 'home', emoji: '🕰️', base: 1499, desc: 'Silent sweep wood finish' },
    { name: 'Table Lamp Nordic', cat: 'home', emoji: '💡', base: 2499, desc: 'Warm LED wooden base' },

    // GAMING
    { name: 'PlayStation 5', cat: 'gaming', emoji: '🎮', base: 54999, desc: '4K gaming Blu-ray' },
    { name: 'Xbox Series X', cat: 'gaming', emoji: '🎮', base: 52999, desc: '12 teraflops 4K 120fps' },
    { name: 'Nintendo Switch OLED', cat: 'gaming', emoji: '🎮', base: 34999, desc: '7-inch OLED screen' },
    { name: 'DualSense Controller', cat: 'gaming', emoji: '🎮', base: 5999, desc: 'Haptic feedback triggers' },
    { name: 'Razer BlackWidow', cat: 'gaming', emoji: '⌨️', base: 12999, desc: 'Mechanical RGB keyboard' },

    // BOOKS
    { name: 'Atomic Habits', cat: 'books', emoji: '📖', base: 599, desc: 'James Clear bestseller' },
    { name: 'The Psychology of Money', cat: 'books', emoji: '📖', base: 499, desc: 'Morgan Housel' },
    { name: 'Deep Work', cat: 'books', emoji: '📖', base: 549, desc: 'Cal Newport' },
    { name: 'Sapiens', cat: 'books', emoji: '📖', base: 699, desc: 'Yuval Noah Harari' },
    { name: 'Clean Code', cat: 'books', emoji: '📘', base: 1499, desc: 'Robert C. Martin' },
    { name: 'Zero to One', cat: 'books', emoji: '📕', base: 649, desc: 'Peter Thiel' },

    // SPORTS
    { name: 'Yoga Mat Premium', cat: 'sports', emoji: '🧘', base: 1899, desc: '6mm thick non-slip' },
    { name: 'Adjustable Dumbbells', cat: 'sports', emoji: '🏋️', base: 8999, desc: '5-25kg quick-change' },
    { name: 'Resistance Bands Set', cat: 'sports', emoji: '🎯', base: 899, desc: '5 levels stackable' },
    { name: 'Water Bottle 1L', cat: 'sports', emoji: '🚰', base: 799, desc: 'Insulated stainless steel' },
    { name: 'Fitness Tracker', cat: 'sports', emoji: '⌚', base: 3999, desc: 'Heart rate SpO2 14-day' },

    // APPLIANCES
    { name: 'Air Fryer 5L', cat: 'appliances', emoji: '🍳', base: 6999, desc: 'Oil-free 8 preset modes' },
    { name: 'Espresso Machine', cat: 'appliances', emoji: '☕', base: 14999, desc: '15-bar pressure frother' },
    { name: 'Electric Kettle', cat: 'appliances', emoji: '🫖', base: 2499, desc: '1.7L stainless auto-off' },
    { name: 'Vacuum Cleaner', cat: 'appliances', emoji: '🧹', base: 11999, desc: 'Cordless 45min HEPA' }
];

// ------------------------------------------------------------
// VARIANTS SUFFIX — Each base gets 12 variants to reach 500
// ------------------------------------------------------------
const VARIANT_SUFFIXES = [
    { tag: 'Pro',        priceMult: 1.15, ratingBoost: 0.3 },
    { tag: 'Max',        priceMult: 1.25, ratingBoost: 0.2 },
    { tag: 'Plus',       priceMult: 1.10, ratingBoost: 0.1 },
    { tag: 'Mini',       priceMult: 0.75, ratingBoost: 0.0 },
    { tag: 'Lite',       priceMult: 0.65, ratingBoost: -0.2 },
    { tag: 'Ultra',      priceMult: 1.40, ratingBoost: 0.4 },
    { tag: '2024 Edition', priceMult: 1.05, ratingBoost: 0.1 },
    { tag: 'Limited',    priceMult: 1.30, ratingBoost: 0.2 },
    { tag: 'Classic',    priceMult: 0.95, ratingBoost: 0.1 },
    { tag: 'Signature',  priceMult: 1.20, ratingBoost: 0.3 },
    { tag: 'Elite',      priceMult: 1.35, ratingBoost: 0.35 },
    { tag: 'Sport',      priceMult: 1.00, ratingBoost: 0.05 }
];

// ------------------------------------------------------------
// PRODUCT GENERATOR
// ------------------------------------------------------------
function generateProducts() {
    const products = [];
    let id = 1;

    // Deterministic pseudo-random
    let rngSeed = 42;
    function rand() {
        rngSeed = (rngSeed * 9301 + 49297) % 233280;
        return rngSeed / 233280;
    }

    BASE_PRODUCTS.forEach(base => {
        VARIANT_SUFFIXES.forEach(suffix => {
            const discount = Math.floor(10 + rand() * 45);
            const originalPrice = Math.round(base.base * suffix.priceMult);
            const price = Math.round(originalPrice * (1 - discount / 100));
            const rating = Math.min(5, Math.max(3.2, Math.round((4.0 + suffix.ratingBoost + rand() * 0.6) * 10) / 10));
            const reviews = Math.floor(20 + rand() * 3000);
            const stock = Math.floor(3 + rand() * 80);

            // Only add suffix if not "Standard"
            const fullName = `${base.name} ${suffix.tag}`;

            products.push({
                id: id++,
                name: fullName,
                description: `${base.desc}. ${suffix.tag} edition with enhanced features.`,
                category: base.cat,
                image: base.emoji,
                fallbackEmoji: base.emoji,
                price: price,
                originalPrice: originalPrice,
                discount: discount,
                rating: rating,
                reviews: reviews,
                stock: stock,
                // For Gen-Z "Real Price Tracker" feature
                priceHistory: [
                    { price: originalPrice, date: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString() },
                    { price: Math.round(originalPrice * 0.95), date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString() },
                    { price: price, date: new Date().toISOString() }
                ],
                // For Gen-Z "Carbon Footprint" (future)
                carbonFootprint: Math.round(0.5 + rand() * 5 * 10) / 10,
                // For Gen-Z "Transparent Pricing"
                deliveryFee: price > 999 ? 0 : 49,
                taxPercent: 18,
                createdAt: new Date(Date.now() - Math.floor(rand() * 100 * 24 * 60 * 60 * 1000)).toISOString()
            });
        });
    });

    // We have 41 base × 12 = 492 products. Add 8 more to hit 500.
    const extras = [
        { name: 'Anker PowerCore 20K', cat: 'electronics', emoji: '🔋', base: 3499, desc: '20,000mAh fast charging' },
        { name: 'Logitech MX Master 3S', cat: 'electronics', emoji: '🖱️', base: 8999, desc: 'Silent clicks 8K DPI' },
        { name: 'Keychron K8 Pro', cat: 'electronics', emoji: '⌨️', base: 11999, desc: 'Wireless mechanical' },
        { name: 'Bose QuietComfort', cat: 'electronics', emoji: '🎧', base: 34999, desc: 'Premium noise cancellation' },
        { name: 'Amazon Echo Dot 5', cat: 'electronics', emoji: '🔊', base: 4499, desc: 'Smart speaker with Alexa' },
        { name: 'Leather Wallet', cat: 'fashion', emoji: '👛', base: 1999, desc: 'Genuine leather RFID' },
        { name: 'Silk Saree', cat: 'fashion', emoji: '👗', base: 8999, desc: 'Handwoven silk saree' },
        { name: 'Sports Backpack', cat: 'sports', emoji: '🎒', base: 2299, desc: 'Water resistant shoe compartment' }
    ];

    extras.forEach(ex => {
        const discount = Math.floor(10 + rand() * 45);
        const price = Math.round(ex.base * (1 - discount / 100));
        products.push({
            id: id++,
            name: ex.name,
            description: ex.desc,
            category: ex.cat,
            image: ex.emoji,
            fallbackEmoji: ex.emoji,
            price: price,
            originalPrice: ex.base,
            discount: discount,
            rating: Math.round((4.0 + rand() * 0.9) * 10) / 10,
            reviews: Math.floor(20 + rand() * 3000),
            stock: Math.floor(3 + rand() * 80),
            priceHistory: [
                { price: ex.base, date: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString() },
                { price: price, date: new Date().toISOString() }
            ],
            carbonFootprint: Math.round((0.5 + rand() * 5) * 10) / 10,
            deliveryFee: price > 999 ? 0 : 49,
            taxPercent: 18,
            createdAt: new Date().toISOString()
        });
    });

    return products;
}

// ------------------------------------------------------------
// SEED FUNCTION
// ------------------------------------------------------------
async function seedFirestore() {
    console.log('');
    console.log('═══════════════════════════════════════════════════════');
    console.log('🌱  ShopEasy — Firestore Seeder');
    console.log('═══════════════════════════════════════════════════════');

    // ---- SEED PRODUCTS ----
    console.log('\n📦 Generating products...');
    const products = generateProducts();
    console.log(`   → Generated ${products.length} products`);

    console.log('\n🗑️  Clearing existing products...');
    const existingProducts = await db.collection('products').get();
    if (existingProducts.size > 0) {
        const deleteBatch = db.batch();
        existingProducts.docs.forEach(doc => deleteBatch.delete(doc.ref));
        await deleteBatch.commit();
        console.log(`   → Deleted ${existingProducts.size} old products`);
    } else {
        console.log('   → No existing products to delete');
    }

    console.log('\n📤 Uploading products to Firestore...');
    // Firestore batches are limited to 500 writes
    const chunkSize = 400;
    for (let i = 0; i < products.length; i += chunkSize) {
        const chunk = products.slice(i, i + chunkSize);
        const batch = db.batch();
        chunk.forEach(product => {
            const docRef = db.collection('products').doc();
            batch.set(docRef, product);
        });
        await batch.commit();
        console.log(`   → Uploaded ${Math.min(i + chunkSize, products.length)} / ${products.length}`);
    }

    // ---- SEED ADMIN USER ----
    console.log('\n👤 Creating admin user...');
    const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;
const adminName = process.env.ADMIN_NAME || 'Admin';

if (!adminEmail || !adminPassword) {
    throw new Error(
        'ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env before seeding.'
    );
}
    // Check if admin exists
    const existingAdmin = await db.collection('users').where('email', '==', adminEmail).get();

    if (existingAdmin.size === 0) {
        const hashedPassword = await bcrypt.hash(adminPassword, 10);
        await db.collection('users').add({
            name: adminName,
            email: adminEmail,
            password: hashedPassword,
            role: 'admin',
            createdAt: new Date().toISOString()
        });
        console.log(`   → Admin created: ${adminEmail} / ${adminPassword}`);
    } else {
        console.log(`   → Admin already exists: ${adminEmail}`);
    }

    // ---- DONE ----
    console.log('');
    console.log('═══════════════════════════════════════════════════════');
    console.log('✅ SEED COMPLETE');
    console.log(`   Products: ${products.length}`);
    console.log(`   Admin: ${adminEmail}`);
    console.log('═══════════════════════════════════════════════════════');
    console.log('');
    console.log('   Check Firebase Console → Firestore → products');
    console.log('');

    process.exit(0);
}

seedFirestore().catch(err => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
});