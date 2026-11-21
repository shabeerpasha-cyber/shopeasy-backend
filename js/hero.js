/* ============================================================
   ShopEasy — Hero Carousel
   Fetches own products, doesn't depend on ProductCache
   ============================================================ */

document.addEventListener('DOMContentLoaded', async () => {
    const slidesEl = document.getElementById('heroSlides');
    const dotsEl   = document.getElementById('heroDotsNav');
    const prevBtn  = document.getElementById('heroPrev');
    const nextBtn  = document.getElementById('heroNext');

    if (!slidesEl) return;

    // Load products directly
    let products = [];
    try {
        // Try in-memory cache first (fast)
        if (window.ProductCache && ProductCache.all && ProductCache.all.length) {
            products = ProductCache.all;
        } else {
            // Fetch from API directly
            const res = await API.getProducts({ limit: 100 });
            products = res.data || [];
        }
    } catch (err) {
        console.error('[Hero] Product fetch failed:', err);
        slidesEl.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:rgba(255,255,255,0.4);font-size:14px;">Could not load products</div>`;
        return;
    }

    if (!products.length) {
        slidesEl.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:rgba(255,255,255,0.4);font-size:14px;">No products found</div>`;
        return;
    }

    // Pick 3 random products
    // Prefer products that have local images (looks better for demo)
// Only use products that have local images (the 20 you downloaded)
const withLocalImages = products.filter(p => {
    const name = (p.name || '').toLowerCase().trim();
    if (!window.PRODUCT_IMAGE_MAP) return false;
    // Exact match
    if (PRODUCT_IMAGE_MAP[name]) return true;
    // Core match
    const core = name.replace(/\s+(max|ultra|plus|mini|pro|sport|edition|lite|air)$/g, '').trim();
    for (const key in PRODUCT_IMAGE_MAP) {
        const coreKey = key.replace(/\s+(max|ultra|plus|mini|pro|sport|edition|lite|air)$/g, '').trim();
        if (coreKey === core) return true;
    }
    return false;
});

const pool = withLocalImages.length >= 3 ? withLocalImages : products;
const shuffled = [...pool].sort(() => Math.random() - 0.5);
const heroProducts = shuffled.slice(0, 3);
    slidesEl.innerHTML = heroProducts.map((p, i) => {
        const emoji = p.fallbackEmoji || p.image || '📦';
        const price = p.price ? '₹' + p.price.toLocaleString('en-IN') : '';
        const originalPrice = p.originalPrice ? '₹' + p.originalPrice.toLocaleString('en-IN') : '';
        const category = (p.category || 'product').toUpperCase();
        const tagline = (p.description || category + ' products').slice(0, 120);
        const imgHTML = typeof productImageHTML === 'function'
            ? productImageHTML(p, 600)
            : emoji;

        return `
            <div class="hero-slide ${i === 0 ? 'active' : ''}" data-index="${i}">
                <div class="hero-slide-text">
                    <span class="hero-slide-eyebrow">JUST DROPPED</span>
                    <h1 class="hero-slide-title">${escapeHtml(p.name)}</h1>
                    <p class="hero-slide-tagline">${escapeHtml(tagline)}</p>
                    <a href="product.html?id=${p.firestoreId || p.id}" class="hero-slide-cta">
                        Shop Now <span>→</span>
                    </a>
                    ${price ? `<span class="hero-slide-price"><strong>${price}</strong>${originalPrice ? ` <s>${originalPrice}</s>` : ''}</span>` : ''}
                </div>
                <div class="hero-slide-visual">
                    <div class="hero-slide-image">${imgHTML}</div>
                </div>
            </div>
        `;
    }).join('');

    // Build dots
    if (dotsEl) {
        dotsEl.innerHTML = heroProducts.map((_, i) =>
            `<button class="hero-dot ${i === 0 ? 'active' : ''}" data-index="${i}" aria-label="Slide ${i + 1}"></button>`
        ).join('');
    }

    // Rotation logic
    let current = 0;
    const total = heroProducts.length;
    let timer = null;

    function goTo(idx) {
        const slides = slidesEl.querySelectorAll('.hero-slide');
        const dots = dotsEl ? dotsEl.querySelectorAll('.hero-dot') : [];
        slides.forEach((s, i) => s.classList.toggle('active', i === idx));
        dots.forEach((d, i) => d.classList.toggle('active', i === idx));
        current = idx;
    }

    function next() { goTo((current + 1) % total); }
    function prev() { goTo((current - 1 + total) % total); }

    function startAuto() {
        stopAuto();
        timer = setInterval(next, 5500);
    }
    function stopAuto() {
        if (timer) { clearInterval(timer); timer = null; }
    }

    if (nextBtn) nextBtn.addEventListener('click', () => { next(); startAuto(); });
    if (prevBtn) prevBtn.addEventListener('click', () => { prev(); startAuto(); });

    if (dotsEl) {
        dotsEl.addEventListener('click', (e) => {
            const btn = e.target.closest('.hero-dot');
            if (!btn) return;
            goTo(parseInt(btn.dataset.index));
            startAuto();
        });
    }

    const carousel = document.getElementById('heroCarousel');
    if (carousel) {
        carousel.addEventListener('mouseenter', stopAuto);
        carousel.addEventListener('mouseleave', startAuto);

        let touchStartX = 0;
        carousel.addEventListener('touchstart', (e) => {
            touchStartX = e.touches[0].clientX;
        }, { passive: true });
        carousel.addEventListener('touchend', (e) => {
            const diff = e.changedTouches[0].clientX - touchStartX;
            if (Math.abs(diff) > 50) {
                if (diff < 0) next();
                else prev();
                startAuto();
            }
        }, { passive: true });
    }

    startAuto();
    console.log('[Hero] Carousel initialized with', total, 'slides');
});