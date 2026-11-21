/* ============================================================
   ShopEasy — Data Layer
   Now powered by the backend API (Firebase Firestore)
   Cart & Wishlist stay in localStorage (fast, per-user)
   ============================================================ */

// ============================================================
// CATEGORIES (static — matches backend)
// ============================================================
const CATEGORIES = [
    { id: 'mobiles',     name: 'Mobiles',     icon: '📱' },
    { id: 'fashion',     name: 'Fashion',     icon: '👕' },
    { id: 'electronics', name: 'Electronics', icon: '💻' },
    { id: 'home',        name: 'Home',        icon: '🏠' },
    { id: 'gaming',      name: 'Gaming',      icon: '🎮' },
    { id: 'books',       name: 'Books',       icon: '📚' },
    { id: 'sports',      name: 'Sports',      icon: '🏃' },
    { id: 'appliances',  name: 'Appliances',  icon: '🍳' }
];

// ============================================================
// PRODUCT CACHE (in-memory)
// ============================================================
const ProductCache = {
    all: [],
    loaded: false,
    featured: [],

    async load() {
        if (this.loaded) return this.all;
        try {
            const res = await API.getProducts({ limit: 100 });
            this.all = res.data || [];
            this.loaded = true;
            return this.all;
        } catch (e) {
            console.error('Failed to load products:', e);
            return [];
        }
    },

    async getById(id) {
        const cached = this.all.find(p => p.id === id || p.firestoreId === id);
        if (cached) return cached;
        try {
            const res = await API.getProduct(id);
            return res.data;
        } catch (e) {
            console.error('Failed to load product:', id, e);
            return null;
        }
    },

    getFeatured() {
        return this.featured;
    },

    clear() {
        this.all = [];
        this.featured = [];
        this.loaded = false;
    }
};

// ============================================================
// DB — BACKWARD-COMPATIBLE WRAPPER
// ============================================================
const DB = {
    KEYS: {
        products: 'shopeasy_products_cache',
        users:    'shopeasy_users',
        session:  'shopeasy_session',
        cart:     'shopeasy_cart',
        orders:   'shopeasy_orders_cache',
        wishlist: 'shopeasy_wishlist',
        seeded:   'shopeasy_seeded'
    },

    _get(key, fallback = null) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            return fallback;
        }
    },

    _set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (e) {
            console.error('DB write error:', e);
        }
    },

    seed() {
        return;
    },

    async getProductsAsync() {
        return await ProductCache.load();
    },

    getProducts() {
        return ProductCache.all;
    },

    saveProducts() {},

    async getProduct(id) {
        return await ProductCache.getById(id);
    },

    getProductSync(id) {
        return ProductCache.all.find(p => p.id === id || p.firestoreId === id);
    },

    async addProduct(product) {
        const res = await API.createProduct(product);
        ProductCache.clear();
        return res.data;
    },

    async updateProduct(id, updates) {
        const res = await API.updateProduct(id, updates);
        ProductCache.clear();
        return res.data;
    },

    async deleteProduct(id) {
        await API.deleteProduct(id);
        ProductCache.clear();
    },

    getUsers() {
        return this._get(this.KEYS.users, []);
    },

    getUserByEmail(email) {
        const users = this.getUsers();
        return users.find(u => u.email.toLowerCase() === email.toLowerCase());
    },

    getSession() {
        const token = TokenStore.get();
        if (!token) return null;
        return this._get(this.KEYS.session, null);
    },

    setSession(user) {
        this._set(this.KEYS.session, user);
    },

    clearSession() {
        localStorage.removeItem(this.KEYS.session);
        TokenStore.clear();
    },

    getCart() {
        return this._get(this.KEYS.cart, {});
    },

    saveCart(cart) {
        this._set(this.KEYS.cart, cart);
    },

    async getOrdersAsync() {
        try {
            const res = await API.getMyOrders();
            return res.data || [];
        } catch (e) {
            console.error('Failed to load orders:', e);
            return [];
        }
    },

    getOrders() {
        return this._get(this.KEYS.orders, []);
    },

    saveOrders(orders) {
        this._set(this.KEYS.orders, orders);
    },

    async addOrder(order) {
        const res = await API.createOrder(order);
        return res.data;
    },

    async getOrder(id) {
        try {
            const res = await API.getOrder(id);
            return res.data;
        } catch (e) {
            return null;
        }
    },

    async updateOrderStatus(orderId, status) {
        return await API.updateOrderStatus(orderId, status);
    },

    getWishlist() {
        return this._get(this.KEYS.wishlist, []);
    },

    saveWishlist(w) {
        this._set(this.KEYS.wishlist, w);
    },

    toggleWishlist(productId) {
        const w = this.getWishlist();
        const idx = w.indexOf(productId);
        if (idx === -1) w.push(productId);
        else w.splice(idx, 1);
        this.saveWishlist(w);
        return w.includes(productId);
    },

    isWishlisted(productId) {
        return this.getWishlist().includes(productId);
    }
};

// ============================================================
// CART (localStorage, but sends to backend at checkout)
// ============================================================
const Cart = {
    get()      { return DB.getCart(); },

    count() {
        return Object.values(this.get()).reduce((a, b) => a + b, 0);
    },

    add(productId, qty = 1) {
        const cart = this.get();
        cart[productId] = (cart[productId] || 0) + qty;
        DB.saveCart(cart);
    },

    remove(productId) {
        const cart = this.get();
        delete cart[productId];
        DB.saveCart(cart);
    },

    updateQty(productId, qty) {
        const cart = this.get();
        qty = parseInt(qty);
        if (qty <= 0) delete cart[productId];
        else cart[productId] = qty;
        DB.saveCart(cart);
    },

    clear() {
        DB.saveCart({});
    },

    items() {
        const cart = this.get();
        const products = DB.getProducts();
        return Object.entries(cart).map(([id, qty]) => {
            const product = products.find(p => p.firestoreId === id || p.id === id);
            if (!product) return null;
            return {
                product,
                qty,
                subtotal: product.price * qty
            };
        }).filter(Boolean);
    },

    total() {
        return this.items().reduce((s, i) => s + i.subtotal, 0);
    },

    originalTotal() {
        return this.items().reduce((s, i) =>
            s + (i.product.originalPrice || i.product.price) * i.qty, 0);
    },

    toOrderPayload() {
        const cart = this.get();
        return Object.entries(cart).map(([productId, qty]) => ({
            productId,
            qty
        }));
    }
};

// ============================================================
// AUTH (backend-powered with JWT)
// ============================================================
const Auth = {
    current() {
        return DB.getSession();
    },

    isLogged() {
        return !!DB.getSession() && TokenStore.has();
    },

    isAdmin() {
        const u = DB.getSession();
        return !!(u && u.role === 'admin');
    },

    async login(email, password) {
        try {
            const res = await API.login(email, password);
            DB.setSession(res.user);
            return { ok: true, user: res.user };
        } catch (error) {
            return { ok: false, error: error.message || 'Login failed.' };
        }
    },

    async register(name, email, password) {
        try {
            const res = await API.register(name, email, password);
            DB.setSession(res.user);
            return { ok: true, user: res.user };
        } catch (error) {
            return { ok: false, error: error.message || 'Registration failed.' };
        }
    },

    logout() {
        DB.clearSession();
        API.logout();
    },

    async refresh() {
        try {
            const res = await API.me();
            DB.setSession(res.user);
            return res.user;
        } catch (e) {
            DB.clearSession();
            return null;
        }
    }
};

// ============================================================
// UTILITIES
// ============================================================
function formatPrice(n) {
    return '₹' + Number(n).toLocaleString('en-IN');
}

function formatDate(ts) {
    return new Date(ts).toLocaleString('en-IN', {
        day: 'numeric', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
}

function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function toast(message, type = 'success') {
    let el = document.querySelector('.toast');
    if (!el) {
        el = document.createElement('div');
        el.className = 'toast';
        document.body.appendChild(el);
    }
    el.textContent = message;
    el.className = 'toast ' + type;
    requestAnimationFrame(() => el.classList.add('show'));
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), 2400);
}

function getQueryParam(name) {
    return new URLSearchParams(window.location.search).get(name);
}

// ============================================================
// CATEGORY GRADIENTS
// ============================================================
function categoryGradient(cat) {
    const gradients = {
        mobiles:     'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        fashion:     'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
        electronics: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
        home:        'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
        gaming:      'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
        books:       'linear-gradient(135deg, #30cfd0 0%, #330867 100%)',
        sports:      'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
        appliances:  'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)'
    };
    return gradients[cat] || 'linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%)';
}

// ============================================================
// PRODUCT IMAGE HELPER — Local images + Picsum fallback
// ============================================================

// Map product names → local image files
const PRODUCT_IMAGE_MAP = {
    'fossil chronograph mini': 'fossil-chronograph.avif',
    'table lamp nordic lite': 'table-lamp-nordic.avif',
    'nike air max sport': 'nike-air-max.avif',
    'iphone 15 pro plus': 'iphone-15-pro.avif',
    'ceramic plant pot ultra': 'ceramic-plant-pot.avif',
    'scented candle set 2024': 'scented-candle.avif',
    "levi's 511 jeans plus": 'levis-511-jeans.avif',
    'air fryer 5l max': 'air-fryer.avif',
    'canon eos r50 ultra': 'canon-eos-r50.avif',
    'sports backpack': 'sports-backpack.avif',
    'amazon echo dot 5': 'echo-dot.avif',
    'logitech g102 lightsync': 'logitech-g102.avif',
    'sony wh-ch520': 'sony-wh-ch520.avif',
    'boat airdopes 141 pro': 'boat-airdopes.avif',
    'noise colorfit pro 5': 'noise-colorfit.avif',
    'wildcraft laptop backpack': 'wildcraft-backpack.avif',
    'macbook air m2': 'macbook-air-m2.avif',
    'playstation 5 dualsense': 'ps5-dualsense.avif',
    'dior sauvage edp': 'dior-sauvage.avif',
    'apple watch series 9': 'apple-watch-9.avif',
};

function productImageUrl(product, size = 400) {
    const name = (product.name || '').toLowerCase().trim();

    // Extract the "core" product name (remove suffix words)
    // E.g., "air fryer 5l max" → "air fryer 5l"
    const coreName = name
        .replace(/\s+(max|ultra|plus|mini|pro|sport|edition|lite|air)$/g, '')
        .trim();

    // Try exact match first
    if (PRODUCT_IMAGE_MAP[name]) {
        return `images/products/${PRODUCT_IMAGE_MAP[name]}`;
    }

    // Try core-name match
    for (const key in PRODUCT_IMAGE_MAP) {
        const coreKey = key
            .replace(/\s+(max|ultra|plus|mini|pro|sport|edition|lite|air)$/g, '')
            .trim();
        if (coreKey === coreName) {
            return `images/products/${PRODUCT_IMAGE_MAP[key]}`;
        }
    }

    // Try partial match (key contained in product name)
    for (const key in PRODUCT_IMAGE_MAP) {
        const keyWords = key.split(/\s+/);
        const nameWords = name.split(/\s+/);
        const matches = keyWords.filter(w => nameWords.includes(w)).length;
        if (matches >= 2) {
            return `images/products/${PRODUCT_IMAGE_MAP[key]}`;
        }
    }

    // Fallback: Picsum
    const id = product.firestoreId || product.id || name || 'product';
    const safeId = String(id).replace(/[^a-zA-Z0-9]/g, '').slice(0, 30) || 'shop';
    return `https://picsum.photos/seed/${safeId}/${size}/${size}`;
}

function productImageHTML(product, size = 400, emojiFallback = '📦') {
    const url = productImageUrl(product, size);
    const emoji = product.fallbackEmoji || product.image || emojiFallback;
    const alt = (product.name || 'Product').replace(/"/g, '&quot;');

    return `<img 
        src="${url}" 
        alt="${alt}" 
        loading="lazy" 
        onerror="this.style.display='none';this.parentElement.innerHTML='${emoji}';"
    >`;
}

window.productImageUrl = productImageUrl;
window.productImageHTML = productImageHTML;
window.PRODUCT_IMAGE_MAP = PRODUCT_IMAGE_MAP;