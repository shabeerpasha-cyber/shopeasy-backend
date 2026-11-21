/* ============================================================
   ShopEasy — Scroll Reveal + Product Pop-In
   ============================================================ */

(function () {

    // Fallback if IntersectionObserver not supported
    if (!('IntersectionObserver' in window)) {
        document.querySelectorAll('.reveal, .reveal-fade, .reveal-scale, .product-card')
            .forEach(function (el) {
                el.classList.add('visible', 'pop-in');
                el.style.opacity = '1';
            });
        return;
    }

    /* ---------- Section reveal observer ---------- */
    var sectionObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                sectionObserver.unobserve(entry.target);
            }
        });
    }, {
        rootMargin: '0px 0px -50px 0px',
        threshold: 0.1
    });

    /* ---------- Product pop-in observer ---------- */
    var productObserver = new IntersectionObserver(function (entries) {
        var i = 0;
        entries.forEach(function (entry) {
            if (entry.isIntersecting) {
                entry.target.style.setProperty('--i', i);
                entry.target.classList.add('pop-in');
                i++;
                productObserver.unobserve(entry.target);
            }
        });
    }, {
        rootMargin: '0px 0px -30px 0px',
        threshold: 0.02
    });

    /* ---------- Observe everything ---------- */
    function observeAll() {
        document.querySelectorAll(
            '.reveal:not(.visible), .reveal-fade:not(.visible), .reveal-scale:not(.visible)'
        ).forEach(function (el) { sectionObserver.observe(el); });

        document.querySelectorAll('.product-card:not(.pop-in)')
            .forEach(function (el) { productObserver.observe(el); });
    }

    document.addEventListener('DOMContentLoaded', observeAll);
    window.observeReveal = observeAll;

    // Initial scans
    setTimeout(observeAll, 300);
    setTimeout(observeAll, 800);
    setTimeout(observeAll, 1500);
    setTimeout(observeAll, 3000);

    // Watch for dynamically added cards
    if (window.MutationObserver) {
        var mo = new MutationObserver(function () { observeAll(); });
        mo.observe(document.body, { childList: true, subtree: true });
    }

    /* ---------- SAFETY NET — force pop-in any visible card ---------- */
    setInterval(function () {
        document.querySelectorAll('.product-card:not(.pop-in)').forEach(function (el) {
            var rect = el.getBoundingClientRect();
            var inView = rect.top < window.innerHeight && rect.bottom > 0;
            if (inView) {
                el.classList.add('pop-in');
            }
        });
    }, 500);
})();