/* ============================================================
   ShopEasy — Shopping Vibe Components
   Rotating promo banner + marquee
   ============================================================ */

const PROMO_MESSAGES = [
    { icon: '🎉', text: '<strong>BIG SAVINGS</strong> — Up to 70% off sitewide' },
    { icon: '🚚', text: '<strong>FREE SHIPPING</strong> on orders over ₹499' },
    { icon: '⚡', text: '<strong>NEW ARRIVALS</strong> — Fresh drops every week' },
    { icon: '🎁', text: '<strong>USE CODE</strong> WELCOME10 for 10% off your first order' },
    { icon: '🔄', text: '<strong>30-DAY RETURNS</strong> — Shop with confidence' }
];

const MARQUEE_ITEMS = [
    '🔥 FLASH SALE',
    '60% OFF SITEWIDE',
    'LIMITED TIME ONLY',
    '⚡ FREE SHIPPING',
    '🎁 USE CODE WELCOME10',
    '💎 PREMIUM QUALITY',
    '⭐ 10,000+ HAPPY CUSTOMERS',
    '🔄 30-DAY RETURNS'
];

/* ------------------------------------------------------------
   ROTATING PROMO BANNER
   ------------------------------------------------------------ */
function initPromoBanner() {
    const banner = document.getElementById('promoBanner');
    if (!banner) return;

    // Build all messages
    banner.innerHTML = PROMO_MESSAGES.map((msg, i) => `
        <div class="promo-banner-message ${i === 0 ? 'active' : ''}" data-index="${i}">
            <span>${msg.icon}</span>
            <span>${msg.text}</span>
        </div>
    `).join('');

    let current = 0;
    const messages = banner.querySelectorAll('.promo-banner-message');

    setInterval(() => {
        const prev = messages[current];
        prev.classList.remove('active');
        prev.classList.add('previous');
        setTimeout(() => prev.classList.remove('previous'), 500);

        current = (current + 1) % messages.length;
        messages[current].classList.add('active');
    }, 4000);
}

/* ------------------------------------------------------------
   MARQUEE
   ------------------------------------------------------------ */
function initMarquee() {
    const track = document.getElementById('marqueeTrack');
    if (!track) return;

    // Duplicate the items so the loop looks seamless
    const items = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS];
    track.innerHTML = items.map(text => `
        <span class="marquee-item">${text}</span>
    `).join('');
}

/* ------------------------------------------------------------
   INJECT (called from every page)
   ------------------------------------------------------------ */
function renderVibe() {
    initPromoBanner();
    initMarquee();
}

document.addEventListener('DOMContentLoaded', () => {
    renderVibe();
});