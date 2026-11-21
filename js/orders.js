/* ============================================================
   ShopEasy — Orders + Order Tracking
   Fetches from backend API
   ============================================================ */

const ORDER_STEPS = ['Pending', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'];
const STEP_ICONS = {
    'Pending': '📝',
    'Packed': '📦',
    'Shipped': '🚚',
    'Out for Delivery': '🛵',
    'Delivered': '✅',
    'Cancelled': '❌'
};

/* ------------------------------------------------------------
   Render a single order item row
   ------------------------------------------------------------ */
function renderOrderItemRow(item) {
    const gradient = categoryGradient(item.category || 'home');
    const emoji = item.fallbackEmoji || item.image || '📦';

    return `
        <li style="display:flex;align-items:center;gap:10px;">
            <span style="width:28px;height:28px;background:${gradient};border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0;">
                ${emoji}
            </span>
            <span style="flex:1;">${escapeHtml(item.name)} × ${item.qty}</span>
            <span>${formatPrice(item.subtotal || item.price * item.qty)}</span>
        </li>
    `;
}

/* ------------------------------------------------------------
   Order card (for orders list)
   ------------------------------------------------------------ */
function renderOrderCard(order) {
    const statusClass = 'status-' + (order.status || 'Pending').replace(/\s/g, '-');
    const shortId = String(order.id).slice(-8).toUpperCase();

    let itemRows = '';
    const limit = Math.min((order.items || []).length, 3);
    for (let i = 0; i < limit; i++) {
        itemRows += renderOrderItemRow(order.items[i]);
    }

    let moreHtml = '';
    if (order.items && order.items.length > 3) {
        moreHtml = `
            <li style="color:var(--text-3);font-style:italic;">
                + ${order.items.length - 3} more item${order.items.length - 3 > 1 ? 's' : ''}
            </li>
        `;
    }

    const total = order.pricing?.grandTotal || order.total || 0;

    return `
        <div class="order-card">
            <div class="order-header">
                <div>
                    <div class="order-id">Order #${shortId}</div>
                    <div class="order-date">Placed on ${formatDate(order.createdAt)}</div>
                </div>
                <span class="status-badge ${statusClass}">${order.status}</span>
            </div>
            <ul class="order-items">
                ${itemRows}
                ${moreHtml}
            </ul>
            <div class="order-footer">
                <div class="order-total">Total: ${formatPrice(total)}</div>
                <a href="order-tracking.html?id=${order.id}" class="btn btn-sm">Track Order →</a>
            </div>
        </div>
    `;
}

/* ------------------------------------------------------------
   Boot
   ------------------------------------------------------------ */
document.addEventListener('DOMContentLoaded', async () => {
    const ordersContainer = document.getElementById('ordersContainer');
    const trackContainer = document.getElementById('trackContainer');

    /* ============ ORDERS LIST PAGE ============ */
    if (ordersContainer) {
        if (!Auth.isLogged()) {
            ordersContainer.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🔒</div>
                    <h3>Please log in</h3>
                    <p>Log in to view your orders.</p>
                    <a href="login.html" class="btn">Log in</a>
                </div>
            `;
            return;
        }

        // Loading
        ordersContainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">⏳</div>
                <h3>Loading your orders...</h3>
            </div>
        `;

        try {
            const res = await API.getMyOrders();
            const orders = res.data || [];

            if (!orders.length) {
                ordersContainer.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-icon">📦</div>
                        <h3>No orders yet</h3>
                        <p>When you place orders, they'll appear here.</p>
                        <a href="products.html" class="btn">Start Shopping</a>
                    </div>
                `;
                return;
            }

            ordersContainer.innerHTML = orders.map(renderOrderCard).join('');
        } catch (error) {
            console.error('Failed to load orders:', error);
            ordersContainer.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">⚠️</div>
                    <h3>Could not load orders</h3>
                    <p>${escapeHtml(error.message || 'Please try again')}</p>
                    <button class="btn" onclick="location.reload()">Retry</button>
                </div>
            `;
        }
    }

    /* ============ ORDER TRACKING PAGE ============ */
    if (trackContainer) {
        const id = getQueryParam('id');

        if (!id) {
            trackContainer.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🔍</div>
                    <h3>No order specified</h3>
                    <a href="orders.html" class="btn">View My Orders</a>
                </div>
            `;
            return;
        }

        // Loading
        trackContainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">⏳</div>
                <h3>Loading order...</h3>
            </div>
        `;

        try {
            const res = await API.getOrder(id);
            const order = res.data;

            if (!order) throw new Error('Order not found');

            renderTracking(trackContainer, order);
        } catch (error) {
            console.error('Tracking error:', error);
            trackContainer.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">❌</div>
                    <h3>Order not found</h3>
                    <p>${escapeHtml(error.message || 'This order does not exist.')}</p>
                    <a href="orders.html" class="btn">View My Orders</a>
                </div>
            `;
        }
    }
});

/* ------------------------------------------------------------
   Render order tracking page
   ------------------------------------------------------------ */
function renderTracking(container, order) {
    const shortId = String(order.id).slice(-8).toUpperCase();
    const currentIdx = ORDER_STEPS.indexOf(order.status);
    const steps = ORDER_STEPS;

    let stepHtml = '';
    for (let s = 0; s < steps.length; s++) {
        const step = steps[s];
        let statusClass = '';
        if (s < currentIdx) statusClass = 'done';
        else if (s === currentIdx) statusClass = 'current';

        stepHtml += `
            <div class="step ${statusClass}">
                <div class="step-dot">${STEP_ICONS[step]}</div>
                <div class="step-label">${step}</div>
            </div>
        `;
    }

    const eta = order.estimatedDelivery
        ? new Date(order.estimatedDelivery).toLocaleDateString('en-IN', {
            weekday: 'long', day: 'numeric', month: 'long'
        })
        : 'Soon';

    const agent = order.deliveryAgent || { name: 'Rajesh Kumar', phone: '+91 98765 43210' };

    // Items
    const itemsHtml = (order.items || []).map(renderOrderItemRow).join('');

    const total = order.pricing?.grandTotal || order.total || 0;

    // Address
    const addr = order.address || {};
    const addrDisplay = [addr.name, addr.phone, addr.street, addr.city, addr.pincode]
        .filter(Boolean)
        .join('\n');

    container.innerHTML = `
        <h1 class="section-title" style="font-size:32px;margin-bottom:8px;">
            Track Order #${shortId}
        </h1>
        <p style="color:var(--text-2);margin-bottom:32px;">
            Placed on ${formatDate(order.createdAt)}
        </p>

        <div class="stepper">
            ${stepHtml}
        </div>

        <div class="order-card" style="margin-top:32px;">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;">
                <div>
                    <div style="font-size:12px;color:var(--text-3);text-transform:uppercase;letter-spacing:0.05em;margin-bottom:6px;">Status</div>
                    <div style="font-size:20px;font-weight:700;margin-bottom:16px;">
                        ${STEP_ICONS[order.status] || '📦'} ${order.status}
                    </div>

                    <div style="font-size:12px;color:var(--text-3);text-transform:uppercase;letter-spacing:0.05em;margin-bottom:6px;">Estimated Delivery</div>
                    <div style="font-size:16px;font-weight:600;">${eta}</div>
                </div>

                <div>
                    <div style="font-size:12px;color:var(--text-3);text-transform:uppercase;letter-spacing:0.05em;margin-bottom:6px;">Delivery Agent</div>
                    <div style="font-size:16px;font-weight:600;margin-bottom:4px;">${escapeHtml(agent.name)}</div>
                    <div style="font-size:14px;color:var(--text-2);">${escapeHtml(agent.phone || '')}</div>
                </div>
            </div>

            <div style="margin-top:24px;padding-top:24px;border-top:1px solid var(--border);">
                <div style="font-size:12px;color:var(--text-3);text-transform:uppercase;letter-spacing:0.05em;margin-bottom:12px;">Delivery Address</div>
                <div style="white-space:pre-line;font-size:14px;color:var(--text-2);">${escapeHtml(addrDisplay)}</div>
            </div>
        </div>

        <div class="order-card" style="margin-top:24px;">
            <h3 style="margin-bottom:16px;font-size:18px;">Items in this order</h3>
            <ul class="order-items">${itemsHtml}</ul>
            <div style="margin-top:16px;padding-top:16px;border-top:1px solid var(--border);display:flex;justify-content:space-between;font-weight:700;font-size:18px;">
                <span>Total</span>
                <span>${formatPrice(total)}</span>
            </div>
        </div>

        <div style="margin-top:24px;text-align:center;">
            <a href="orders.html" class="btn btn-outline">← Back to Orders</a>
        </div>
    `;
}