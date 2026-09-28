/* ============================================================
   Simple in-memory cache for Firestore reads
   Saves Firestore quota by caching responses for N seconds
   ============================================================ */

const cache = new Map();

/**
 * Cache middleware factory
 * @param {number} ttlSeconds - How long to cache (default 60s)
 */
function cacheMiddleware(ttlSeconds = 60) {
    return (req, res, next) => {
        // Only cache GET requests
        if (req.method !== 'GET') return next();

        const key = req.originalUrl;
        const now = Date.now();
        const cached = cache.get(key);

        if (cached && cached.expires > now) {
            // Cache hit
            res.set('X-Cache', 'HIT');
            res.set('Cache-Control', `public, max-age=${ttlSeconds}`);
            return res.json(cached.data);
        }

        // Cache miss — intercept res.json
        const originalJson = res.json.bind(res);
        res.json = (data) => {
            // Only cache successful responses
            if (res.statusCode === 200) {
                cache.set(key, {
                    data,
                    expires: now + ttlSeconds * 1000,
                });
            }
            res.set('X-Cache', 'MISS');
            return originalJson(data);
        };

        next();
    };
}

/**
 * Clear cache (useful after writes — new product, order, etc.)
 */
function clearCache() {
    cache.clear();
}

/**
 * Clear specific cache entry
 */
function clearCacheKey(pattern) {
    for (const key of cache.keys()) {
        if (key.includes(pattern)) {
            cache.delete(key);
        }
    }
}

module.exports = { cacheMiddleware, clearCache, clearCacheKey };