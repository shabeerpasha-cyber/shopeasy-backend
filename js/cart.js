/* ============================================================
   ShopEasy — Cart Page
   Loads product details from API, renders cart items
   ============================================================ */

document.addEventListener('DOMContentLoaded', async () => {
    const container = document.getElementById('cartContainer');
    if (!container) return;

    // Show loading
    container.innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">⏳</div>
            <h3>Loading your cart...</h3>
        </div>
    `;

    try {
        // Load products from API so Cart.items() can resolve them
        await ProductCache.load();
    } catch (e) {
        console.error('Failed to load products for cart:', e);
    }

    function render() {
        const items = Cart.items();

        if (!items.length) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🛒</div>
                    <h3>Your cart is empty</h3>
                    <p>Browse our products and add something you like.</p>
                    <a href="products.html" class="btn">Shop Now</a>
                </div>
            `;
            return;
        }

        const rows = items.map(({ product, qty, subtotal }) => {
            const realId = product.firestoreId || product.id;
            const emoji = product.fallbackEmoji || product.image || '📦';
            const gradient = categoryGradient(product.category);

            return `
                <tr>
                    <td>
                        <div style="display:flex;align-items:center;gap:12px;">
                            <div style="width:48px;height:48px;background:${gradient};border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:24px;flex-shrink:0;">
                                ${emoji}
                            </div>
                            <div>
                                <a href="product.html?id=${realId}" style="font-weight:600;display:block;">${escapeHtml(product.name)}</a>
                                <span style="font-size:12px;color:var(--text-3);">${escapeHtml(product.category)}</span>
                            </div>
                        </div>
                    </td>
                    <td>${formatPrice(product.price)}</td>
                    <td>
                        <input type="number" class="qty-input" value="${qty}" min="1"
                               onchange="window.updateQty('${realId}', this.value)">
                    </td>
                    <td><strong>${formatPrice(subtotal)}</strong></td>
                    <td>
                        <button class="btn-icon" onclick="window.removeItem('${realId}')" title="Remove" style="font-size:16px;">✕</button>
                    </td>
                </tr>
            `;
        }).join('');

        const total = Cart.total();
        const originalTotal = Cart.originalTotal();
        const savings = originalTotal - total;

        container.innerHTML = `
            <table class="table">
                <thead>
                    <tr>
                        <th>Product</th>
                        <th>Price</th>
                        <th>Qty</th>
                        <th>Subtotal</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>

            <div class="cart-summary">
                <div>
                    <div class="cart-total">
                        Total: <span>${formatPrice(total)}</span>
                    </div>
                    ${savings > 0 ? `
                        <div style="font-size:13px;color:var(--success);margin-top:4px;">
                            You save ${formatPrice(savings)}!
                        </div>
                    ` : ''}
                </div>
                <div class="cart-actions">
                    <a href="products.html" class="btn btn-outline">Continue shopping</a>
                    <a href="checkout.html" class="btn">Proceed to Checkout →</a>
                </div>
            </div>
        `;
    }

    // Global handlers (for inline onclick)
    window.updateQty = (productId, val) => {
        const qty = parseInt(val);
        if (qty <= 0) {
            Cart.remove(productId);
        } else {
            Cart.updateQty(productId, qty);
        }
        updateCartBadge();
        render();
    };

    window.removeItem = (productId) => {
        Cart.remove(productId);
        updateCartBadge();
        toast('Removed from cart');
        render();
    };

    render();
});