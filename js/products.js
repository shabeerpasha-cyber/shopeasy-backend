/* ============================================================
   ShopEasy — Products Page Logic
   Server-side filtering, search, sort, infinite scroll
   ============================================================ */

document.addEventListener('DOMContentLoaded', async () => {
    const params = new URLSearchParams(window.location.search);

    const state = {
        category: params.get('category') || '',
        search:   params.get('q') || '',
        minPrice: '',
        maxPrice: '',
        minRating: '',
        sort:     params.get('sort') || 'popular',
        page:     1,
        limit:    24,
        loading:  false,
        hasMore:  true,
        total:    0,
    };

    const grid          = document.getElementById('productsGrid');
    const countEl       = document.getElementById('productsCount');
    const searchInput   = document.getElementById('filterSearch');
    const sortSelect    = document.getElementById('sortSelect');
    const clearBtn      = document.getElementById('clearFilters');
    const catContainer  = document.getElementById('filterCategories');
    const activeFilters = document.getElementById('activeFilters');

    if (state.search) searchInput.value = state.search;
    if (state.sort) sortSelect.value = state.sort;

    // ---------- CATEGORY LIST ----------
    try {
        const catRes = await API.getCategories();
        const categories = catRes.data || [];
        const totalCount = categories.reduce((sum, c) => sum + (c.count || 0), 0);

        catContainer.innerHTML = `
            <label class="filter-option">
                <input type="radio" name="category" value="" ${!state.category ? 'checked' : ''}>
                <span>All categories</span>
                <span class="count">${totalCount}</span>
            </label>
        ` + categories.map(c => `
            <label class="filter-option">
                <input type="radio" name="category" value="${c.id}" ${state.category === c.id ? 'checked' : ''}>
                <span>${c.icon} ${c.name}</span>
                <span class="count">${c.count}</span>
            </label>
        `).join('');
    } catch (e) {
        console.error('Failed to load categories:', e);
        catContainer.innerHTML = `<p style="color:var(--text-2);font-size:13px;">Could not load categories</p>`;
    }

    // ---------- EVENTS ----------
    let searchTimer;
    searchInput.addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
            state.search = searchInput.value.trim();
            resetAndRender();
        }, 350);
    });

    sortSelect.addEventListener('change', () => {
        state.sort = sortSelect.value;
        resetAndRender();
    });

    catContainer.addEventListener('change', e => {
        state.category = e.target.value;
        resetAndRender();
    });

    document.querySelectorAll('input[name="price"]').forEach(el => {
        el.addEventListener('change', () => {
            const val = el.value;
            if (!val) {
                state.minPrice = '';
                state.maxPrice = '';
            } else {
                const [min, max] = val.split('-');
                state.minPrice = min;
                state.maxPrice = max;
            }
            resetAndRender();
        });
    });

    document.querySelectorAll('input[name="rating"]').forEach(el => {
        el.addEventListener('change', () => {
            state.minRating = el.value;
            resetAndRender();
        });
    });

    clearBtn.addEventListener('click', () => {
        state.category  = '';
        state.search    = '';
        state.minPrice  = '';
        state.maxPrice  = '';
        state.minRating = '';
        state.sort      = 'popular';

        searchInput.value = '';
        sortSelect.value  = 'popular';
        document.querySelector('input[name="price"][value=""]').checked = true;
        document.querySelector('input[name="rating"][value=""]').checked = true;
        document.querySelector('input[name="category"][value=""]').checked = true;

        resetAndRender();
    });

    // ---------- INFINITE SCROLL ----------
    window.addEventListener('scroll', () => {
        if (state.loading || !state.hasMore) return;

        const scrollY = window.scrollY + window.innerHeight;
        const pageHeight = document.documentElement.scrollHeight;

        if (scrollY >= pageHeight - 500) {
            loadMore();
        }
    });

    // ---------- RESET + RENDER ----------
    function resetAndRender() {
        state.page = 1;
        state.hasMore = true;
        state.total = 0;
        grid.innerHTML = '';
        render(true);
    }

    async function loadMore() {
        if (state.loading || !state.hasMore) return;
        state.page++;
        render(false);
    }

    async function render(reset) {
        state.loading = true;

        if (reset && grid.innerHTML === '') {
            grid.innerHTML = skeletonGrid(8);
        } else if (!reset) {
            const loader = document.createElement('div');
            loader.id = 'infiniteLoader';
            loader.style.cssText = 'grid-column:1/-1;text-align:center;padding:20px;color:var(--text-3);';
            loader.textContent = 'Loading more...';
            grid.appendChild(loader);
        }

        try {
            const query = {
                page: state.page,
                limit: state.limit,
                sort: state.sort,
            };
            if (state.category) query.category = state.category;
            if (state.search)   query.search = state.search;
            if (state.minPrice) query.minPrice = state.minPrice;
            if (state.maxPrice) query.maxPrice = state.maxPrice;
            if (state.minRating) query.minRating = state.minRating;

            const res = await API.getProducts(query);
            const products = res.data || [];

            const loader = document.getElementById('infiniteLoader');
            if (loader) loader.remove();

            if (reset) {
                grid.innerHTML = '';
            }

            // Append products + trigger pop-in
            if (products.length) {
                const html = products.map(productCardHTML).join('');
                grid.insertAdjacentHTML('beforeend', html);

                if (typeof window.observeReveal === 'function') {
                    window.observeReveal();
                }
            }

            state.total = res.pagination.total;
            state.hasMore = res.pagination.hasNext;

            countEl.innerHTML = `<strong>${state.total}</strong> products`;

            if (reset && products.length === 0) {
                grid.innerHTML = `
                    <div class="empty-state" style="grid-column:1/-1;">
                        <div class="empty-icon">🔍</div>
                        <h3>No products found</h3>
                        <p>Try adjusting your filters or search</p>
                    </div>
                `;
            }

            if (!state.hasMore && grid.children.length > 0 && !reset) {
                const end = document.createElement('div');
                end.style.cssText = 'grid-column:1/-1;text-align:center;padding:30px;color:var(--text-3);font-size:14px;';
                end.textContent = '— End of results —';
                grid.appendChild(end);
            }

            renderActiveFilters();
        } catch (error) {
            console.error('Products load error:', error);
            if (reset) {
                grid.innerHTML = `
                    <div class="empty-state" style="grid-column:1/-1;">
                        <div class="empty-icon">⚠️</div>
                        <h3>Could not load products</h3>
                        <p>${escapeHtml(error.message || 'Please try again')}</p>
                        <button class="btn" onclick="location.reload()">Retry</button>
                    </div>
                `;
            }
        } finally {
            state.loading = false;
        }
    }

    // ---------- ACTIVE FILTER CHIPS ----------
    function renderActiveFilters() {
        const chips = [];

        if (state.category) {
            const cat = CATEGORIES.find(c => c.id === state.category);
            if (cat) chips.push({ label: `${cat.icon} ${cat.name}`, clear: () => {
                state.category = '';
                document.querySelector('input[name="category"][value=""]').checked = true;
            }});
        }

        if (state.search) {
            chips.push({ label: `"${state.search}"`, clear: () => {
                state.search = '';
                searchInput.value = '';
            }});
        }

        if (state.minPrice || state.maxPrice) {
            chips.push({ label: `₹${state.minPrice || 0} – ₹${state.maxPrice || '∞'}`, clear: () => {
                state.minPrice = '';
                state.maxPrice = '';
                document.querySelector('input[name="price"][value=""]').checked = true;
            }});
        }

        if (state.minRating) {
            chips.push({ label: `★ ${state.minRating}+`, clear: () => {
                state.minRating = '';
                document.querySelector('input[name="rating"][value=""]').checked = true;
            }});
        }

        activeFilters.innerHTML = chips.map((c, i) => `
            <div class="filter-chip">
                ${escapeHtml(c.label)}
                <button data-idx="${i}" title="Remove">✕</button>
            </div>
        `).join('');

        activeFilters.querySelectorAll('button').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.idx);
                chips[idx].clear();
                resetAndRender();
            });
        });
    }

    // ---------- SKELETON ----------
    function skeletonGrid(count) {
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

    render(true);
});