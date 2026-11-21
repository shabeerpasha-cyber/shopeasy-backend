/* ============================================================
   ShopEasy — Shared App Layer
   Navbar, product cards, search, wishlist helpers
   Uses API-backed data (ProductCache)
   ============================================================ */

/* ------------------------------------------------------------
   NAVBAR
   ------------------------------------------------------------ */
function renderNav() {
    const user = Auth.current();
    const cartCount = Cart.count();
    const nav = document.getElementById('navbar');
    if (!nav) return;

    const currentPage = window.location.pathname.split('/').pop() || 'index.html';

    nav.innerHTML = `
        <a href="index.html" class="dark-logo" style="display:flex;align-items:center;gap:8px;text-decoration:none;">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 60" width="160" height="40" style="display:block;">
                <defs>
                    <linearGradient id="bagGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" style="stop-color:#ff6b35;stop-opacity:1" />
                        <stop offset="100%" style="stop-color:#ef4444;stop-opacity:1" />
                    </linearGradient>
                </defs>
                <rect x="8" y="18" width="36" height="34" rx="6" fill="url(#bagGrad)"/>
                <path d="M 18 18 Q 18 8 26 8 Q 34 8 34 18" stroke="url(#bagGrad)" stroke-width="3.5" fill="none" stroke-linecap="round"/>
                <path d="M 26 28 L 28 33 L 33 34 L 28 36 L 26 41 L 24 36 L 19 34 L 24 33 Z" fill="#ffffff"/>
                <text x="56" y="42" font-family="Inter, -apple-system, sans-serif" font-size="24" font-weight="800" fill="#ffffff" letter-spacing="-0.5">Shop</text>
                <text x="118" y="42" font-family="Inter, -apple-system, sans-serif" font-size="24" font-weight="800" fill="#ff6b35" letter-spacing="-0.5">Easy</text>
            </svg>
        </a>

        <div class="search-wrap" id="searchWrap">
            <input type="text"
                   id="globalSearch"
                   placeholder="Search products..."
                   autocomplete="off">
            <div class="search-dropdown hidden" id="searchDropdown"></div>
        </div>

        <ul class="nav-links">
            <li><a href="products.html" class="${currentPage === 'products.html' ? 'active' : ''}">Products</a></li>
            ${user ? `
                ${user.role === 'admin' ? `<li><a href="admin/index.html">Admin</a></li>` : ''}
                <li><a href="orders.html">Orders</a></li>
                <li><a href="#" id="logoutBtn">Logout (${escapeHtml(user.name)})</a></li>
            ` : `
                <li><a href="login.html">Login</a></li>
                <li><a href="register.html">Register</a></li>
            `}
            <li>
                <a href="cart.html" class="cart-link">
                    Cart
                    <span class="cart-badge" data-count="${cartCount}">${cartCount}</span>
                </a>
            </li>
        </ul>
    `;

    // Logout
    const logout = document.getElementById('logoutBtn');
    if (logout) {
        logout.addEventListener('click', e => {
            e.preventDefault();
            Auth.logout();
            toast('Logged out');
            setTimeout(() => window.location.href = 'index.html', 400);
        });
    }

    // Search
    initGlobalSearch();
}

/* ------------------------------------------------------------
   PRODUCT CARD
   Uses firestoreId as the real ID (for API calls)
   ------------------------------------------------------------ */
function productCardHTML(p) {
    const realId = p.firestoreId || p.id;
    const wishlisted = DB.isWishlisted(realId);
    const inStock = p.stock > 0;
    const emoji = p.fallbackEmoji || p.image || '📦';
    const gradient = categoryGradient(p.category);

    // Use real image if available, fallback to emoji
    const imgHTML = typeof productImageHTML === 'function'
        ? productImageHTML(p, 400)
        : `<span class="product-emoji">${emoji}</span>`;

    return `
        <div class="product-card" data-id="${realId}">
            <a href="product.html?id=${realId}" class="product-image-link">
                <div class="product-image" style="background:${gradient};">
                    ${imgHTML}
                </div>
            </a>
            <button class="product-wish ${wishlisted ? 'active' : ''}"
                    onclick="handleWishlist(event, '${realId}')"
                    title="Add to wishlist">
                ${wishlisted ? '❤️' : '🤍'}
            </button>
            <div class="product-body">
                <div class="product-category">${escapeHtml(p.category)}</div>
                <a href="product.html?id=${realId}" class="product-name">${escapeHtml(p.name)}</a>
                <div class="product-rating">
                    <span class="star">★</span>
                    <span>${(p.rating || 4).toFixed(1)}</span>
                    <span>(${p.reviews || 0})</span>
                </div>
                <div class="product-pricing">
                    <span class="price">${formatPrice(p.price)}</span>
                    ${p.discount > 0 ? `
                        <span class="price-original">${formatPrice(p.originalPrice)}</span>
                        <span class="discount">${p.discount}% off</span>
                    ` : ''}
                </div>
                ${inStock ? `
                    <button class="btn btn-block btn-sm" onclick="handleAddToCart(event, '${realId}')">
                        Add to Cart
                    </button>
                ` : `
                    <button class="btn btn-block btn-sm" disabled>Out of Stock</button>
                `}
            </div>
        </div>
    `;
}

function renderProductGrid(container, products) {
    if (!container) return;
    if (!products.length) {
        container.innerHTML = `
            <div class="empty-state" style="grid-column:1/-1;">
                <div class="empty-icon">🔍</div>
                <h3>No products found</h3>
                <p>Try adjusting your filters or search</p>
            </div>
        `;
        return;
    }
    container.innerHTML = products.map(productCardHTML).join('');
}

/* ------------------------------------------------------------
   ACTION HANDLERS
   ------------------------------------------------------------ */
function handleAddToCart(event, productId) {
    event.preventDefault();
    event.stopPropagation();
    Cart.add(productId);
    updateCartBadge();
    toast('Added to cart', 'success');
}

function handleWishlist(event, productId) {
    event.preventDefault();
    event.stopPropagation();
    const nowWishlisted = DB.toggleWishlist(productId);
    const btn = event.currentTarget;
    btn.innerHTML = nowWishlisted ? '❤️' : '🤍';
    btn.classList.toggle('active', nowWishlisted);
    toast(nowWishlisted ? 'Added to wishlist' : 'Removed from wishlist');
}

function updateCartBadge() {
    const count = Cart.count();
    document.querySelectorAll('.cart-badge').forEach(el => {
        el.textContent = count;
        el.dataset.count = count;
    });
}

/* ------------------------------------------------------------
   GLOBAL SEARCH DROPDOWN
   Uses ProductCache (loaded from API)
   ------------------------------------------------------------ */
function initGlobalSearch() {
    const input = document.getElementById('globalSearch');
    const dropdown = document.getElementById('searchDropdown');
    if (!input || !dropdown) return;

    let debounceTimer;

    input.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            const q = input.value.trim().toLowerCase();
            if (q.length < 1) {
                dropdown.classList.add('hidden');
                return;
            }
            showSearchResults(q, dropdown);
        }, 120);
    });

    input.addEventListener('focus', () => {
        if (input.value.trim().length >= 1) {
            showSearchResults(input.value.trim().toLowerCase(), dropdown);
        }
    });

    document.addEventListener('click', e => {
        if (!e.target.closest('#searchWrap')) {
            dropdown.classList.add('hidden');
        }
    });

    input.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            dropdown.classList.add('hidden');
            input.blur();
        }
        if (e.key === 'Enter') {
            const q = input.value.trim();
            if (q) window.location.href = `products.html?q=${encodeURIComponent(q)}`;
        }
    });
}

function showSearchResults(q, dropdown) {
    const products = ProductCache.all;
    const matches = products
        .filter(p =>
            (p.name || '').toLowerCase().includes(q) ||
            (p.category || '').toLowerCase().includes(q)
        )
        .slice(0, 6);

    if (!matches.length) {
        dropdown.innerHTML = `
            <div class="search-empty">
                No results for "<strong>${escapeHtml(q)}</strong>"
            </div>
        `;
        dropdown.classList.remove('hidden');
        return;
    }

    dropdown.innerHTML = `
        ${matches.map(p => {
            const realId = p.firestoreId || p.id;
            const emoji = p.fallbackEmoji || p.image || '📦';
            const gradient = categoryGradient(p.category);
            return `
                <a href="product.html?id=${realId}" class="search-item">
                    <div class="search-item-img" style="background:${gradient};">
                        <span style="font-size:20px;">${emoji}</span>
                    </div>
                    <div class="search-item-info">
                        <div class="search-item-name">${escapeHtml(p.name)}</div>
                        <div class="search-item-cat">${escapeHtml(p.category)}</div>
                    </div>
                    <div class="search-item-price">${formatPrice(p.price)}</div>
                </a>
            `;
        }).join('')}
        <a href="products.html?q=${encodeURIComponent(q)}" class="search-view-all">
            View all results for "${escapeHtml(q)}" →
        </a>
    `;
    dropdown.classList.remove('hidden');
}

/* ------------------------------------------------------------
   CATEGORY STRIP (homepage)
   ------------------------------------------------------------ */
function renderCategoryStrip(container) {
    if (!container) return;
    container.innerHTML = CATEGORIES.map(c => `
        <a href="products.html?category=${c.id}" class="category-card">
            <span class="category-icon">${c.icon}</span>
            <span class="category-name">${c.name}</span>
        </a>
    `).join('');
}

/* ------------------------------------------------------------
   BOOT — runs on every page load
   ------------------------------------------------------------ */
document.addEventListener('DOMContentLoaded', async () => {
    // Try to refresh session from backend (verify JWT is still valid)
    if (TokenStore.has()) {
        try {
            await Auth.refresh();
        } catch (e) {
            // Token invalid — session cleared automatically
        }
    }

    renderNav();
    updateCartBadge();
});