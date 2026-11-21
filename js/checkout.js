/* ============================================================
   ShopEasy — Checkout Page (with COD time slot, UPI, Card)
   ============================================================ */

document.addEventListener('DOMContentLoaded', async () => {
    const wrap = document.getElementById('checkoutWrap');
    if (!wrap) return;

    wrap.innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">⏳</div>
            <h3>Preparing checkout...</h3>
        </div>
    `;

    if (!Auth.isLogged()) {
        wrap.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🔒</div>
                <h3>Please log in to checkout</h3>
                <p>You need an account to place an order.</p>
                <a href="login.html" class="btn">Log in</a>
                <a href="register.html" class="btn btn-outline" style="margin-left:8px;">Register</a>
            </div>
        `;
        return;
    }

    try {
        await ProductCache.load();
    } catch (e) {
        console.error('Failed to load products:', e);
    }

    const items = Cart.items();
    if (!items.length) {
        wrap.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🛒</div>
                <h3>Your cart is empty</h3>
                <p>Add products before checking out.</p>
                <a href="products.html" class="btn">Shop Now</a>
            </div>
        `;
        return;
    }

    const user = Auth.current();
    renderForm();

    function renderForm() {
        const items = Cart.items();
        const subtotal = Cart.total();
        const deliveryFee = subtotal > 999 ? 0 : 49;
        const tax = Math.round(subtotal * 18 / 100);
        const grandTotal = subtotal + deliveryFee + tax;

        // Minimum date: tomorrow. Max: 7 days out
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const minDate = tomorrow.toISOString().split('T')[0];

        const maxDate = new Date();
        maxDate.setDate(maxDate.getDate() + 7);
        const maxDateStr = maxDate.toISOString().split('T')[0];

        wrap.innerHTML = `
            <div class="checkout-grid-layout">

                <div class="checkout-form-card">
                    <h2>Shipping details</h2>
                    <p class="checkout-subtitle">Where should we deliver your order?</p>

                    <form id="checkoutForm">
                        <div class="form-group">
                            <label>Full Name</label>
                            <input type="text" id="name" value="${escapeHtml(user.name)}" required>
                        </div>

                        <div class="form-group">
                            <label>Phone Number</label>
                            <input type="tel" id="phone" placeholder="9876543210" pattern="[0-9]{10}" required>
                        </div>

                        <div class="form-group">
                            <label>Delivery Address</label>
                            <textarea id="address" rows="3" placeholder="House no., street, area, city, PIN" required></textarea>
                        </div>

                        <div class="form-group">
                            <label>Payment Method</label>
                            <select id="payment" required>
                                <option value="COD">Cash on Delivery</option>
                                <option value="UPI">UPI (Scan QR)</option>
                                <option value="Card">Credit / Debit Card</option>
                            </select>
                        </div>

                        <!-- COD: Date + Time Slot -->
                        <div id="codSection" class="payment-section">
                            <h3 class="payment-section-title">📅 Preferred Delivery Slot</h3>
                            <div class="form-group">
                                <label>Preferred Date</label>
                                <input type="date" id="deliveryDate" min="${minDate}" max="${maxDateStr}" value="${minDate}">
                            </div>
                            <div class="form-group">
                                <label>Preferred Time Slot</label>
                                <div class="time-slots">
                                    <label class="time-slot">
                                        <input type="radio" name="timeSlot" value="9 AM - 12 PM" checked>
                                        <span>🌅 9 AM – 12 PM</span>
                                    </label>
                                    <label class="time-slot">
                                        <input type="radio" name="timeSlot" value="12 PM - 3 PM">
                                        <span>☀️ 12 PM – 3 PM</span>
                                    </label>
                                    <label class="time-slot">
                                        <input type="radio" name="timeSlot" value="3 PM - 6 PM">
                                        <span>🌤️ 3 PM – 6 PM</span>
                                    </label>
                                    <label class="time-slot">
                                        <input type="radio" name="timeSlot" value="6 PM - 9 PM">
                                        <span>🌙 6 PM – 9 PM</span>
                                    </label>
                                </div>
                            </div>
                        </div>

                        <!-- UPI Section -->
                        <div id="upiSection" class="payment-section" style="display:none;">
                            <h3 class="payment-section-title">📱 Scan to Pay</h3>
                            <p class="payment-hint">Scan this QR with any UPI app (GPay, PhonePe, Paytm, etc.)</p>
                            <div class="upi-qr-wrap">
                                <img id="upiQR"
                                     src="https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(`upi://pay?pa=shabeer-963@nyes&pn=ShopEasy&am=${grandTotal}&cu=INR&tn=Order from ShopEasy`)}&size=220x220&margin=8"
                                     alt="UPI QR Code"
                                     width="220" height="220">
                                <div class="upi-id">UPI ID: <strong>shabeer-963@nyes</strong></div>
                                <div class="upi-amount">Amount: <strong>${formatPrice(grandTotal)}</strong></div>
                            </div>
                            <p class="payment-note">⚠️ After payment, click Place Order. Verification will happen offline.</p>
                        </div>

                        <!-- Card Section -->
                        <div id="cardSection" class="payment-section" style="display:none;">
                            <h3 class="payment-section-title">💳 Card Details</h3>
                            <div class="form-group">
                                <label>Card Number</label>
                                <input type="text" id="cardNumber" placeholder="1234 5678 9012 3456" maxlength="19" inputmode="numeric">
                            </div>
                            <div class="form-group">
                                <label>Cardholder Name</label>
                                <input type="text" id="cardName" placeholder="Name on card">
                            </div>
                            <div class="card-row">
                                <div class="form-group">
                                    <label>Expiry</label>
                                    <input type="text" id="cardExpiry" placeholder="MM/YY" maxlength="5" inputmode="numeric">
                                </div>
                                <div class="form-group">
                                    <label>CVV</label>
                                    <input type="password" id="cardCVV" placeholder="123" maxlength="4" inputmode="numeric">
                                </div>
                            </div>
                            <p class="payment-note">⚠️ Demo only — no real payment will be processed.</p>
                        </div>

                        <button type="submit" class="btn btn-block" id="placeOrderBtn">
                            Place Order →
                        </button>
                    </form>
                </div>

                <div class="checkout-summary-card">
                    <h2>Order summary</h2>
                    <p class="checkout-subtitle">${items.length} item${items.length > 1 ? 's' : ''}</p>

                    <ul class="checkout-items">
                        ${items.map(({ product, qty, subtotal }) => {
                            const emoji = product.fallbackEmoji || product.image || '📦';
                            const gradient = categoryGradient(product.category);
                            return `
                                <li>
                                    <span class="checkout-item-img" style="background:${gradient};">
                                        ${emoji}
                                    </span>
                                    <span class="checkout-item-name">${escapeHtml(product.name)} × ${qty}</span>
                                    <span class="checkout-item-price">${formatPrice(subtotal)}</span>
                                </li>
                            `;
                        }).join('')}
                    </ul>

                    <div class="checkout-totals">
                        <div class="totals-row">
                            <span>Subtotal</span>
                            <span>${formatPrice(subtotal)}</span>
                        </div>
                        <div class="totals-row">
                            <span>Delivery</span>
                            <span>${deliveryFee === 0 ? '<span style="color:#10b981;">FREE</span>' : formatPrice(deliveryFee)}</span>
                        </div>
                        <div class="totals-row">
                            <span>Tax (18%)</span>
                            <span>${formatPrice(tax)}</span>
                        </div>
                        <div class="totals-row totals-grand">
                            <span>Total</span>
                            <span>${formatPrice(grandTotal)}</span>
                        </div>
                    </div>
                </div>

            </div>
        `;

        // Wire payment method switcher
        const paymentSelect = document.getElementById('payment');
        const codSection = document.getElementById('codSection');
        const upiSection = document.getElementById('upiSection');
        const cardSection = document.getElementById('cardSection');

        paymentSelect.addEventListener('change', () => {
            codSection.style.display = 'none';
            upiSection.style.display = 'none';
            cardSection.style.display = 'none';

            if (paymentSelect.value === 'COD') codSection.style.display = 'block';
            else if (paymentSelect.value === 'UPI') upiSection.style.display = 'block';
            else if (paymentSelect.value === 'Card') cardSection.style.display = 'block';
        });

        // Card number formatting
        const cardNum = document.getElementById('cardNumber');
        if (cardNum) {
            cardNum.addEventListener('input', (e) => {
                let v = e.target.value.replace(/\s/g, '').replace(/\D/g, '');
                v = v.match(/.{1,4}/g)?.join(' ') || v;
                e.target.value = v;
            });
        }

        const cardExp = document.getElementById('cardExpiry');
        if (cardExp) {
            cardExp.addEventListener('input', (e) => {
                let v = e.target.value.replace(/\D/g, '');
                if (v.length >= 2) v = v.slice(0, 2) + '/' + v.slice(2, 4);
                e.target.value = v;
            });
        }

        // Submit
        document.getElementById('checkoutForm').addEventListener('submit', placeOrder);
    }

    async function placeOrder(e) {
        e.preventDefault();

        const name = document.getElementById('name').value.trim();
        const phone = document.getElementById('phone').value.trim();
        const address = document.getElementById('address').value.trim();
        const payment = document.getElementById('payment').value;
        const btn = document.getElementById('placeOrderBtn');

        if (!name || !phone || !address) {
            toast('Please fill all fields', 'error');
            return;
        }

        // Build extra payment info
        let paymentDetails = { method: payment };

        if (payment === 'COD') {
            const date = document.getElementById('deliveryDate').value;
            const slot = document.querySelector('input[name="timeSlot"]:checked')?.value || '';
            if (!date || !slot) {
                toast('Please select delivery date and time slot', 'error');
                return;
            }
            paymentDetails.deliveryDate = date;
            paymentDetails.deliverySlot = slot;
        }

        if (payment === 'Card') {
            const cNum = document.getElementById('cardNumber').value.replace(/\s/g, '');
            const cName = document.getElementById('cardName').value.trim();
            const cExp = document.getElementById('cardExpiry').value;
            const cCvv = document.getElementById('cardCVV').value;

            if (cNum.length < 12 || !cName || cExp.length < 5 || cCvv.length < 3) {
                toast('Please fill all card details correctly', 'error');
                return;
            }
            paymentDetails.cardLast4 = cNum.slice(-4);
            paymentDetails.cardholderName = cName;
        }

        if (payment === 'UPI') {
            paymentDetails.upiId = 'shabeer-963@nyes';
        }

        btn.disabled = true;
        btn.textContent = 'Placing order...';

        try {
            const orderItems = Cart.items().map(({ product, qty }) => ({
                productId: product.firestoreId || product.id,
                qty
            }));

            const payload = {
                items: orderItems,
                address: {
                    name,
                    phone,
                    street: address,
                    city: 'Mumbai',
                    pincode: '400001'
                },
                paymentMethod: payment,
                paymentDetails: paymentDetails
            };

            const res = await API.createOrder(payload);
            const order = res.data || res;

            const rawId = order?.id || order?.firestoreId || '';
            const orderId = String(rawId).slice(-6).toUpperCase() || 'N/A';
            const totalAmount = order?.pricing?.grandTotal || order?.total || 0;

            Cart.clear();
            if (typeof updateCartBadge === 'function') updateCartBadge();

            // Success screen
            wrap.innerHTML = `
                <div class="checkout-success-card">
                    <div class="success-emoji">🎉</div>
                    <h3 class="success-title">Order placed!</h3>
                    <p class="success-text">
                        Your order <strong>#${escapeHtml(orderId)}</strong> has been placed successfully.
                    </p>
                    <p class="success-total">
                        Total: <strong>${formatPrice(totalAmount)}</strong>
                    </p>
                    ${paymentDetails.deliveryDate ? `
                        <p class="success-text" style="color:rgba(255,255,255,0.6);">
                            Delivery: <strong>${paymentDetails.deliveryDate}</strong> · ${escapeHtml(paymentDetails.deliverySlot)}
                        </p>
                    ` : ''}
                    <div class="success-actions">
                        ${rawId ? `<a href="invoice.html?id=${rawId}" class="btn" style="background:#10b981;color:#fff;">📄 View Invoice</a>` : ''}
                        ${rawId ? `<a href="order-tracking.html?id=${rawId}" class="btn">Track Order</a>` : ''}
                        <a href="products.html" class="btn btn-outline">Continue Shopping</a>
                    </div>
                </div>
            `;
            toast('Order placed successfully!', 'success');

        } catch (error) {
            console.error('Order error:', error);
            toast(error.message || 'Failed to place order', 'error');
            btn.disabled = false;
            btn.textContent = 'Place Order →';
        }
    }
});