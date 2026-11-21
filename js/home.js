/* ============================================================
   ShopEasy — Homepage Logic
   Uses ProductCache from data.js (do NOT redefine here)
   ============================================================ */

document.addEventListener('DOMContentLoaded', async () => {

    const categoryStrip = document.getElementById('categoryStrip');
    const trendingGrid = document.getElementById('trendingGrid');
    const newGrid = document.getElementById('newGrid');

    if (trendingGrid) trendingGrid.innerHTML = skeletonCards(8);
    if (newGrid) newGrid.innerHTML = skeletonCards(8);

    try {
        await ProductCache.load();

        try {
            const featuredRes = await API.getFeatured();
            ProductCache.featured = featuredRes.data || [];
        } catch (e) {
            console.warn('Featured fetch failed, using cache');
        }

        const products = ProductCache.all || [];

        // ---------- CATEGORY STRIP ----------
        if (categoryStrip) {
            renderCategoryStrip(categoryStrip);
        }

        // ---------- TRENDING ----------
        const trending = [...products]
            .sort((a, b) => (b.rating || 0) - (a.rating || 0))
            .slice(0, 8);

        if (trendingGrid) {
            renderProductGrid(trendingGrid, trending);
            if (typeof window.observeReveal === 'function') window.observeReveal();
        }

        // ---------- NEW ARRIVALS ----------
        const newest = [...products]
            .sort((a, b) => {
                const da = new Date(a.createdAt || 0);
                const db = new Date(b.createdAt || 0);
                return db - da;
            })
            .slice(0, 8);

        if (newGrid) {
            renderProductGrid(newGrid, newest);
            if (typeof window.observeReveal === 'function') window.observeReveal();
        }

    } catch (error) {
        console.error('Homepage load error:', error);

        const errorHtml = `
            <div style="grid-column:1/-1;text-align:center;padding:60px 20px;">
                <div style="font-size:48px;margin-bottom:16px;">⚠️</div>
                <h3 style="margin-bottom:8px;color:#fff;">Couldn't load products</h3>
                <p style="color:rgba(255,255,255,0.6);margin-bottom:16px;">Please check your connection and try again.</p>
                <button class="btn" onclick="location.reload()">Retry</button>
            </div>
        `;

        if (trendingGrid) trendingGrid.innerHTML = errorHtml;
        if (newGrid) newGrid.innerHTML = '';
    }
});

/* ------------------------------------------------------------
   SKELETON LOADER
   ------------------------------------------------------------ */
function skeletonCards(count) {
    let html = '';
    for (let i = 0; i < count; i++) {
        html += `
            <div class="product-card skeleton-card">
                <div class="product-image skeleton"></div>
                <div class="product-body">
                    <div class="skeleton skeleton-text" style="width:40%;height:10px;"></div>
                    <div class="skeleton skeleton-text" style="width:80%;height:16px;margin:8px 0;"></div>
                    <div class="skeleton skeleton-text" style="width:60%;height:10px;"></div>
                    <div class="skeleton skeleton-text" style="width:50%;height:20px;margin:12px 0;"></div>
                    <div class="skeleton skeleton-btn" style="height:36px;"></div>
                </div>
            </div>
        `;
    }
    return html;
}

/* ------------------------------------------------------------
   HOT DEALS — 5 lowest-priced products WITH LOCAL IMAGES ONLY
   ------------------------------------------------------------ */
document.addEventListener('DOMContentLoaded', async () => {
    const grid = document.getElementById('hotDealsGrid');
    if (!grid) return;

    try {
        let products = (typeof ProductCache !== 'undefined' && ProductCache.all) || [];
        if (!products.length && typeof ProductCache !== 'undefined') {
            products = await ProductCache.load(50);
        }
        if (!products.length) return;

        // Filter: only products that have a matching local image
        const withLocal = products.filter(p => {
            const name = (p.name || '').toLowerCase().trim();
            if (!window.PRODUCT_IMAGE_MAP) return false;

            // Exact match
            if (PRODUCT_IMAGE_MAP[name]) return true;

            // Core-name match (strips suffixes)
            const core = name
                .replace(/\s+(max|ultra|plus|mini|pro|sport|edition|lite|air)$/g, '')
                .trim();
            for (const key in PRODUCT_IMAGE_MAP) {
                const coreKey = key
                    .replace(/\s+(max|ultra|plus|mini|pro|sport|edition|lite|air)$/g, '')
                    .trim();
                if (coreKey === core) return true;
            }

            // Partial match
            const keyWords = Object.keys(PRODUCT_IMAGE_MAP).join(' ').split(/\s+/);
            const nameWords = name.split(/\s+/);
            const matches = keyWords.filter(w => nameWords.includes(w) && w.length > 3).length;
            return matches >= 2;
        });

        if (!withLocal.length) {
            console.warn('[Hot Deals] No products with local images found');
            grid.innerHTML = '<p style="color:rgba(255,255,255,0.5);padding:40px;text-align:center;">No deals available</p>';
            return;
        }

        // Sort by price ascending, pick 5
        const hotDeals = [...withLocal]
            .filter(p => p.price)
            .sort((a, b) => a.price - b.price)
            .slice(0, 5);

        grid.innerHTML = hotDeals.map(p => {
            const emoji = p.fallbackEmoji || '📦';
            const price = '₹' + p.price.toLocaleString('en-IN');
            const oldPrice = p.originalPrice ? '₹' + p.originalPrice.toLocaleString('en-IN') : '';
            const discount = p.originalPrice && p.originalPrice > p.price
                ? Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)
                : 0;
            const rating = p.rating ? p.rating.toFixed(1) : '';
            const reviews = p.reviews ? `(${p.reviews})` : '';
            const category = (p.category || 'product').toUpperCase();

            const imgHTML = typeof productImageHTML === 'function'
                ? productImageHTML(p, 400)
                : emoji;

            return `
                <div class="product-card" onclick="window.location.href='product.html?id=${p.firestoreId || p.id}'">
                    ${discount > 0 ? `<span class="discount-badge">-${discount}%</span>` : ''}
                    <div class="product-image">${imgHTML}</div>
                    <div class="product-info">
                        <div class="product-category">${escapeHtml(category)}</div>
                        <h3 class="product-title">${escapeHtml(p.name)}</h3>
                        ${rating ? `<div class="product-rating">★ ${rating} ${reviews}</div>` : ''}
                        <div class="price-row" style="margin-top:8px;">
                            <span class="price">${price}</span>
                            ${oldPrice ? `<span class="old-price">${oldPrice}</span>` : ''}
                        </div>
                        <button class="add-to-cart-btn" onclick="event.stopPropagation(); addToCart('${p.firestoreId || p.id}', 1)">
                            Add to Cart
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        console.log('[Hot Deals] Rendered', hotDeals.length, 'products');
    } catch (err) {
        console.error('[Hot Deals] Error:', err);
    }
});