/* ============================================================
   ShopEasy — API Client
   Wrapper around all backend HTTP calls
   Works both locally (same-origin) and deployed (Render backend)
   Includes retry logic for free-tier cold starts
   ============================================================ */

// ------------------------------------------------------------
// BACKEND URL DETECTION
// ------------------------------------------------------------
const API_BASE = (function () {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1' || host === '') {
        return '/api';   // Local dev — same origin
    }
    return 'https://shopeasy-backend-7q1j.onrender.com/api';   // Production
})();

// ------------------------------------------------------------
// AUTH TOKEN MANAGEMENT
// ------------------------------------------------------------
const TokenStore = {
    KEY: 'shopeasy_token',

    get() {
        try {
            return localStorage.getItem(this.KEY);
        } catch (e) {
            return null;
        }
    },

    set(token) {
        try {
            localStorage.setItem(this.KEY, token);
        } catch (e) {
            console.error('Token store error:', e);
        }
    },

    clear() {
        try {
            localStorage.removeItem(this.KEY);
        } catch (e) {}
    },

    has() {
        return !!this.get();
    }
};

// ------------------------------------------------------------
// FETCH WRAPPER (with retry for cold starts)
// ------------------------------------------------------------
async function apiFetch(path, options = {}, retryCount = 0) {
    const url = path.startsWith('http') ? path : API_BASE + path;
    const token = TokenStore.get();

    const headers = {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
    };

    if (token) {
        headers['Authorization'] = 'Bearer ' + token;
    }

    const config = {
        method: options.method || 'GET',
        headers,
    };

    if (options.body) {
        config.body = typeof options.body === 'string'
            ? options.body
            : JSON.stringify(options.body);
    }

    try {
        const response = await fetch(url, config);

        // Retry once on 5xx server errors (Render cold start)
        if (response.status >= 500 && retryCount < 2) {
            console.warn('Server error ' + response.status + ', retrying...', path);
            await new Promise(r => setTimeout(r, 2000));
            return apiFetch(path, options, retryCount + 1);
        }

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            if (response.status === 401) {
                TokenStore.clear();
            }
            const err = new Error(data.message || data.error || 'HTTP ' + response.status);
            err.status = response.status;
            err.data = data;
            throw err;
        }

        return data;
    } catch (error) {
        // Retry once on network error (cold start)
        if (retryCount < 2 && (error.message === 'Failed to fetch' || error.name === 'TypeError')) {
            console.warn('Network error, retrying (' + (retryCount + 1) + '/2)...', path);
            await new Promise(r => setTimeout(r, 3000));
            return apiFetch(path, options, retryCount + 1);
        }
        console.error('API error:', path, error.message);
        throw error;
    }
}

// ------------------------------------------------------------
// API CLIENT
// ------------------------------------------------------------
const API = {
    /* ========== HEALTH ========== */
    health: function () {
        return apiFetch('/health');
    },

    /* ========== AUTH ========== */
    register: async function (name, email, password) {
        const res = await apiFetch('/auth/register', {
            method: 'POST',
            body: { name: name, email: email, password: password },
        });
        if (res.token) TokenStore.set(res.token);
        return res;
    },

    login: async function (email, password) {
        const res = await apiFetch('/auth/login', {
            method: 'POST',
            body: { email: email, password: password },
        });
        if (res.token) TokenStore.set(res.token);
        return res;
    },

    me: function () {
        return apiFetch('/auth/me');
    },

    logout: function () {
        TokenStore.clear();
    },

    /* ========== PRODUCTS ========== */
    getProducts: function (params) {
        params = params || {};
        const qs = new URLSearchParams();
        Object.keys(params).forEach(function (k) {
            const v = params[k];
            if (v !== undefined && v !== null && v !== '') {
                qs.append(k, v);
            }
        });
        const query = qs.toString();
        return apiFetch('/products' + (query ? '?' + query : ''));
    },

    getProduct: function (id) {
        return apiFetch('/products/' + id);
    },

    getCategories: function () {
        return apiFetch('/products/categories');
    },

    getFeatured: function () {
        return apiFetch('/products/featured');
    },

    createProduct: function (product) {
        return apiFetch('/products', {
            method: 'POST',
            body: product,
        });
    },

    updateProduct: function (id, updates) {
        return apiFetch('/products/' + id, {
            method: 'PUT',
            body: updates,
        });
    },

    deleteProduct: function (id) {
        return apiFetch('/products/' + id, { method: 'DELETE' });
    },

    /* ========== ORDERS ========== */
    createOrder: function (order) {
        return apiFetch('/orders', {
            method: 'POST',
            body: order,
        });
    },

    getMyOrders: function () {
        return apiFetch('/orders/my');
    },

    getOrder: function (id) {
        return apiFetch('/orders/' + id);
    },

    getAllOrders: function (filters) {
        filters = filters || {};
        const qs = new URLSearchParams(filters).toString();
        return apiFetch('/orders' + (qs ? '?' + qs : ''));
    },

    updateOrderStatus: function (orderId, status, note) {
        return apiFetch('/orders/' + orderId + '/status', {
            method: 'PUT',
            body: { status: status, note: note },
        });
    },

    updateOrderTracking: function (orderId, tracking) {
        return apiFetch('/orders/' + orderId + '/tracking', {
            method: 'PUT',
            body: tracking,
        });
    },

    /* ========== ADMIN ANALYTICS ========== */
    adminSummary: function () {
        return apiFetch('/admin/analytics/summary');
    },

    adminDailySales: function (date) {
        return apiFetch('/admin/analytics/daily?date=' + date);
    },

    adminRangeSales: function (from, to) {
        return apiFetch('/admin/analytics/range?from=' + from + '&to=' + to);
    },

    adminDailySeries: function (days) {
        days = days || 30;
        return apiFetch('/admin/analytics/daily-series?days=' + days);
    },

    adminMonthly: function () {
        return apiFetch('/admin/analytics/monthly');
    },

    adminTopProducts: function (limit) {
        limit = limit || 10;
        return apiFetch('/admin/analytics/top-products?limit=' + limit);
    },

    adminCategories: function () {
        return apiFetch('/admin/analytics/categories');
    },

    adminStatusBreakdown: function () {
        return apiFetch('/admin/analytics/status-breakdown');
    },

    adminUsers: function () {
        return apiFetch('/admin/users');
    },
};

// Make available globally
window.API = API;
window.TokenStore = TokenStore;
window.API_BASE = API_BASE;