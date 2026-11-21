/* ============================================================
   ShopEasy — Product Detail Page
   Fetches single product by Firestore ID from API
   ============================================================ */

document.addEventListener('DOMContentLoaded', async () => {
    const id = getQueryParam('id');
    const container = document.getElementById('productDetail');
    const crumbs = document.getElementById('breadcrumbs');

    // Guard — no ID
    if (!id) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🔍</div>
                <h3>No product specified</h3>
                <p>Please choose a product from the catalog.</p>
                <a href="products.html" class="btn">Browse Products</a>
            </div>
        `;
        crumbs.innerHTML = `<a href="index.html">Home</a><span>/</span><a href="products.html">Products</a>`;
        return;
    }

    // Loading state
    container.innerHTML = `
        <div class="product-detail">
            <div>
                <div class="product-detail-image-main skeleton" style="border-radius:24px;"></div>
            </div>
            <div class="product-detail-info">
                <div class="skeleton skeleton-text" style="width:30%;height:12px;margin-bottom:16px;"></div>
                <div class="skeleton skeleton-text" style="width:80%;height:32px;margin-bottom:12px;"></div>
                <div class="skeleton skeleton-text" style="width:40%;height:16px;margin-bottom:20px;"></div>
                <div class="skeleton skeleton-text" style="width:50%;height:40px;margin-bottom:24px;"></div>
                <div class="skeleton skeleton-text" style="width:100%;height:60px;margin-bottom:24px;"></div>
                <div class="skeleton skeleton-btn" style="height:48px;"></div>
            </div>
        </div>
    `;

    try {
        // Fetch product from API
        const res = await API.getProduct(id);
        const product = res.data;

        if (!product) {
            throw new Error('Product not found');
        }

        // ---------- RENDER ----------
        document.title = `${product.name} — ShopEasy`;

        const cat = CATEGORIES.find(c => c.id === product.category);
        const catName = cat ? cat.name : (product.category || 'General');

        crumbs.innerHTML = `
            <a href="index.html">Home</a><span>/</span>
            <a href="products.html">Products</a><span>/</span>
            <a href="products.html?category=${product.category}">${catName}</a><span>/</span>
            ${escapeHtml(product.name)}
        `;

        const inStock = product.stock > 0;
        const realId = product.firestoreId || product.id;
        const wishlisted = DB.isWishlisted(realId);
        const emoji = product.fallbackEmoji || product.image || '📦';
        const gradient = categoryGradient(product.category);

        // Transparent pricing breakdown
        const deliveryFee = product.deliveryFee !== undefined
            ? product.deliveryFee
            : (product.price > 999 ? 0 : 49);
        const taxPercent = product.taxPercent || 18;
        const taxAmount = Math.round(product.price * taxPercent / 100);
        const finalPrice = product.price + deliveryFee + taxAmount;

        container.innerHTML = `
            <div class="product-detail">
                <div>
                    <div class="product-detail-image-main" style="background:${gradient};">
    ${typeof productImageHTML === 'function' ? productImageHTML(product, 600) : `<span class="product-emoji-large">${emoji}</span>`}
</div>
                </div>

                <div class="product-detail-info">
                    <div class="product-detail-category">${escapeHtml(catName)}</div>
                    <h1>${escapeHtml(product.name)}</h1>

                    <div class="product-detail-rating">
                        <span class="star">★</span>
                        <strong>${(product.rating || 4).toFixed(1)}</strong>
                        <span>(${product.reviews || 0} reviews)</span>
                    </div>

                    <div class="product-detail-price">
                        <span class="current">${formatPrice(product.price)}</span>
                        ${product.discount > 0 ? `
                            <span class="original">${formatPrice(product.originalPrice)}</span>
                            <span class="discount">${product.discount}% off</span>
                        ` : ''}
                    </div>

                    <p class="product-detail-desc">${escapeHtml(product.description || '')}</p>

                    <div class="product-detail-meta">
                        <div class="meta-item">
                            <span class="label">Category</span>
                            <span class="value">${escapeHtml(catName)}</span>
                        </div>
                        <div class="meta-item">
                            <span class="label">Stock</span>
                            <span class="value">${inStock ? product.stock + ' left' : 'Out of stock'}</span>
                        </div>
                        <div class="meta-item">
                            <span class="label">Rating</span>
                            <span class="value">★ ${(product.rating || 4).toFixed(1)} / 5</span>
                        </div>
                    </div>

                    <!-- TRANSPARENT PRICING (Gen-Z feature) -->
                    <div class="transparent-pricing">
                        <div class="tp-title">💰 Transparent Pricing</div>
                        <div class="tp-row">
                            <span>Item price</span>
                            <span>${formatPrice(product.price)}</span>
                        </div>
                        <div class="tp-row">
                            <span>Delivery</span>
                            <span>${deliveryFee === 0 ? '<span style="color:var(--success);">FREE</span>' : formatPrice(deliveryFee)}</span>
                        </div>
                        <div class="tp-row">
                            <span>Tax (${taxPercent}%)</span>
                            <span>${formatPrice(taxAmount)}</span>
                        </div>
                        <div class="tp-row tp-total">
                            <span>Total you pay</span>
                            <span>${formatPrice(finalPrice)}</span>
                        </div>
                    </div>

                    <div class="product-detail-actions">
                        ${inStock ? `
                            <button class="btn" onclick="addToCartDetail('${realId}')">Add to Cart</button>
                            <button class="btn btn-outline" onclick="addAndCheckout('${realId}')">Buy Now</button>
                        ` : `
                            <button class="btn" disabled>Out of Stock</button>
                        `}
                        <button class="btn-icon ${wishlisted ? 'active' : ''}"
                                id="wishBtn"
                                title="Add to wishlist"
                                style="font-size:22px;border:1px solid var(--border);">
                            ${wishlisted ? '❤️' : '🤍'}
                        </button>
                    </div>

                    <div class="product-detail-notice">
                        🚚 Free delivery on orders over ₹499 · 30-day returns
                    </div>
                </div>
            </div>
        `;

        // Wire buttons
        window.addToCartDetail = (prodId) => {
            Cart.add(prodId);
            updateCartBadge();
            toast('Added to cart', 'success');
        };

        window.addAndCheckout = (prodId) => {
            Cart.add(prodId);
            updateCartBadge();
            window.location.href = 'cart.html';
        };

        document.getElementById('wishBtn').addEventListener('click', function () {
            const nowWished = DB.toggleWishlist(realId);
            this.innerHTML = nowWished ? '❤️' : '🤍';
            this.classList.toggle('active', nowWished);
            toast(nowWished ? 'Added to wishlist' : 'Removed from wishlist');
        });

    } catch (error) {
        console.error('Product load error:', error);
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🔍</div>
                <h3>Product not found</h3>
                <p>${escapeHtml(error.message || 'The product may have been removed.')}</p>
                <a href="products.html" class="btn">Browse Products</a>
            </div>
        `;
        crumbs.innerHTML = `<a href="index.html">Home</a><span>/</span><a href="products.html">Products</a>`;
        document.title = 'Not found — ShopEasy';
    }
});