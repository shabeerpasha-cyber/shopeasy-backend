/* ============================================================
   Patch: Add costPrice to all existing products
   Run once: node seed/patchCostPrice.js
   ============================================================ */

require('dotenv').config();
const admin = require('firebase-admin');
const path = require('path');

const serviceAccount = require('../config/serviceAccountKey.json');
if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
    });
}
const db = admin.firestore();

async function patchCostPrice() {
    console.log('');
    console.log('═══════════════════════════════════════════════');
    console.log('💰 Patching Products with costPrice');
    console.log('═══════════════════════════════════════════════');

    const snapshot = await db.collection('products').get();
    console.log(`\n📦 Found ${snapshot.size} products`);

    let updated = 0;
    let skipped = 0;
    let batch = db.batch();
    let batchCount = 0;

    for (const doc of snapshot.docs) {
        const data = doc.data();

        if (data.costPrice) {
            skipped++;
            continue;
        }

        // Cost is roughly 60-65% of original price (typical retail margin)
        const original = data.originalPrice || data.price;
        const costPrice = Math.round(original * 0.62);

        batch.update(doc.ref, { costPrice });
        batchCount++;
        updated++;

        // Commit every 400 (Firestore batch limit is 500)
        if (batchCount >= 400) {
            await batch.commit();
            console.log(`   → Committed ${batchCount} updates`);
            batch = db.batch();
            batchCount = 0;
        }
    }

    // Final commit
    if (batchCount > 0) {
        await batch.commit();
        console.log(`   → Committed final ${batchCount} updates`);
    }

    console.log('');
    console.log('═══════════════════════════════════════════════');
    console.log(`✅ PATCH COMPLETE`);
    console.log(`   Updated: ${updated}`);
    console.log(`   Skipped (already had costPrice): ${skipped}`);
    console.log('═══════════════════════════════════════════════');
    console.log('');

    process.exit(0);
}

patchCostPrice().catch(err => {
    console.error('❌ Patch failed:', err);
    process.exit(1);
});