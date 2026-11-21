/* ============================================================
   ShopEasy — Invoice Page
   Fetches order by ID and renders a printable invoice
   ============================================================ */

document.addEventListener('DOMContentLoaded', async () => {
    const orderId = getQueryParam('id');

    if (!orderId) {
        document.getElementById('invoiceContainer').innerHTML = `
            <div style="text-align:center;padding:80px 20px;">
                <div style="font-size:64px;margin-bottom:20px;">❓</div>
                <h2 style="color:#18181b;">No order specified</h2>
                <p style="color:#71717a;margin-bottom:24px;">Please select an order to view its invoice.</p>
                <a href="orders.html" style="background:#18181b;color:#fff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:600;">Go to Orders</a>
            </div>
        `;
        return;
    }

    try {
        const res = await API.getOrder(orderId);
        const order = res.data;

        if (!order) throw new Error('Order not found');

        renderInvoice(order, orderId);

    } catch (err) {
        console.error('Invoice error:', err);
        document.getElementById('invoiceContainer').innerHTML = `
            <div style="text-align:center;padding:80px 20px;">
                <div style="font-size:64px;margin-bottom:20px;">⚠️</div>
                <h2 style="color:#18181b;">Could not load invoice</h2>
                <p style="color:#71717a;margin-bottom:24px;">${err.message}</p>
                <a href="orders.html" style="background:#18181b;color:#fff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:600;">Back to Orders</a>
            </div>
        `;
    }
});

function renderInvoice(order, orderId) {
    const fmt = (n) => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 });

    // Invoice meta
    const orderDate = order.createdAt ? new Date(order.createdAt) : new Date();
    const invoiceNumber = 'INV-' + String(orderId).slice(-8).toUpperCase();

    document.getElementById('invoiceMeta').innerHTML = `
        <strong>${invoiceNumber}</strong><br>
        Date: ${orderDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}<br>
        Order ID: #${String(orderId).slice(-6).toUpperCase()}
    `;

    // Customer
    const addr = order.address || {};
    document.getElementById('customerName').textContent = addr.name || order.userName || 'Customer';
    document.getElementById('customerPhone').textContent = addr.phone ? '📞 ' + addr.phone : '';
    document.getElementById('customerAddress').textContent =
        [addr.street, addr.city, addr.pincode].filter(Boolean).join(', ') || 'Address not provided';

    // Items
    const items = order.items || [];
    const itemsHTML = items.map(item => `
        <tr>
            <td>
                <strong>${escapeHtml(item.name || 'Product')}</strong>
            </td>
            <td>${item.qty || 1}</td>
            <td>${fmt(item.price || 0)}</td>
            <td>${fmt((item.price || 0) * (item.qty || 1))}</td>
        </tr>
    `).join('');

    document.getElementById('invoiceItems').innerHTML = itemsHTML ||
        '<tr><td colspan="4" style="text-align:center;padding:30px;color:#71717a;">No items</td></tr>';

    // Totals
    const pricing = order.pricing || {};
    const subtotal = pricing.subtotal || items.reduce((s, i) => s + (i.price || 0) * (i.qty || 1), 0);
    const delivery = pricing.deliveryFee || 0;
    const totalTax = pricing.tax || Math.round(subtotal * 0.18);
    const cgst = Math.round(totalTax / 2);
    const sgst = Math.round(totalTax / 2);
    const grand = pricing.grandTotal || (subtotal + delivery + totalTax);

    document.getElementById('subtotal').textContent = fmt(subtotal);
    document.getElementById('deliveryFee').textContent = delivery === 0 ? 'FREE' : fmt(delivery);
    document.getElementById('cgst').textContent = fmt(cgst);
    document.getElementById('sgst').textContent = fmt(sgst);
    document.getElementById('grandTotal').textContent = fmt(grand);
}