/* ============================================================
   ShopEasy — Admin Panel (API-powered with Chart.js)
   ============================================================ */

document.addEventListener('DOMContentLoaded', function () {
    var onAdminPage = window.location.pathname.indexOf('/admin/') !== -1;

    if (onAdminPage && !Auth.isAdmin()) {
        toast('Admin access required', 'error');
        setTimeout(function () {
            window.location.href = '../login.html';
        }, 600);
        return;
    }

    var statsGrid = document.getElementById('statsGrid');
    if (statsGrid) initDashboard();

    var productForm = document.getElementById('productForm');
    if (productForm) initProductForm();

    /* ============================================================
       DASHBOARD
       ============================================================ */
    function initDashboard() {
        statsGrid.innerHTML = statsSkeleton();

        API.adminSummary()
            .then(function (res) {
                renderStats(res.data);
            })
            .catch(function (err) {
                console.error('Summary error:', err);
                statsGrid.innerHTML =
                    '<div style="grid-column:1/-1;padding:40px;text-align:center;color:var(--text-2);">' +
                    'Could not load analytics: ' + escapeHtml(err.message) +
                    '</div>';
            });

        initTabs();
    }

    function statsSkeleton() {
        var html = '';
        for (var i = 0; i < 4; i++) {
            html +=
                '<div class="stat-card">' +
                '<div class="skeleton skeleton-text" style="width:60%;height:32px;margin:0 auto 8px;"></div>' +
                '<div class="skeleton skeleton-text" style="width:40%;height:14px;margin:0 auto;"></div>' +
                '</div>';
        }
        return html;
    }

    function renderStats(d) {
        statsGrid.innerHTML =
            '<div class="stat-card">' +
                '<div class="stat-value">' + formatPrice(d.totalRevenue) + '</div>' +
                '<div class="stat-label">Total Revenue</div>' +
            '</div>' +
            '<div class="stat-card">' +
                '<div class="stat-value" style="color:var(--success);">' + formatPrice(d.profit) + '</div>' +
                '<div class="stat-label">Profit (' + d.profitMargin + '% margin)</div>' +
            '</div>' +
            '<div class="stat-card">' +
                '<div class="stat-value">' + d.totalOrders + '</div>' +
                '<div class="stat-label">Orders</div>' +
            '</div>' +
            '<div class="stat-card">' +
                '<div class="stat-value">' + d.totalProducts + '</div>' +
                '<div class="stat-label">Products · ' + d.totalUsers + ' Users</div>' +
            '</div>';
    }

    function initTabs() {
        var tabs = document.querySelectorAll('.admin-tab');
        var content = document.getElementById('tabContent');

        function activateTab(name) {
            for (var i = 0; i < tabs.length; i++) {
                tabs[i].classList.toggle('active', tabs[i].dataset.tab === name);
            }
            renderTabContent(name, content);
        }

        for (var i = 0; i < tabs.length; i++) {
            (function (tab) {
                tab.addEventListener('click', function () {
                    activateTab(tab.dataset.tab);
                });
            })(tabs[i]);
        }

        activateTab('products');
    }

    function renderTabContent(name, container) {
        switch (name) {
            case 'products':  renderProductsTab(container);  break;
            case 'orders':    renderOrdersTab(container);    break;
            case 'users':     renderUsersTab(container);     break;
            case 'analytics': renderAnalyticsTab(container); break;
        }
    }

    /* ============================================================
       PRODUCTS TAB
       ============================================================ */
    function renderProductsTab(container) {
        container.innerHTML =
            '<div class="admin-actions-bar">' +
                '<input type="text" class="admin-search" id="adminProductSearch" placeholder="Search products...">' +
                '<div style="display:flex;gap:10px;">' +
                    '<a href="add-product.html" class="btn btn-sm">+ Add Product</a>' +
                '</div>' +
            '</div>' +
            '<div id="productsTableWrap"><p style="padding:40px;text-align:center;color:var(--text-2);">Loading products...</p></div>';

        API.getProducts({ limit: 100 })
            .then(function (res) {
                renderProductsTable(res.data || []);
            })
            .catch(function (err) {
                document.getElementById('productsTableWrap').innerHTML =
                    '<p style="padding:40px;text-align:center;color:var(--danger);">Error: ' + escapeHtml(err.message) + '</p>';
            });

        document.getElementById('adminProductSearch').addEventListener('input', function (e) {
            var q = e.target.value.toLowerCase().trim();
            if (!q) {
                API.getProducts({ limit: 100 }).then(function (res) {
                    renderProductsTable(res.data || []);
                });
                return;
            }
            API.getProducts({ search: q, limit: 100 }).then(function (res) {
                renderProductsTable(res.data || []);
            });
        });
    }

    function renderProductsTable(products) {
        var wrap = document.getElementById('productsTableWrap');
        if (!wrap) return;

        if (!products.length) {
            wrap.innerHTML =
                '<div class="empty-state">' +
                    '<div class="empty-icon">📦</div>' +
                    '<h3>No products found</h3>' +
                '</div>';
            return;
        }

        var rows = '';
        var limit = Math.min(products.length, 100);
        for (var i = 0; i < limit; i++) {
            var p = products[i];
            var realId = p.firestoreId || p.id;
            var gradient = categoryGradient(p.category);
            var emoji = p.fallbackEmoji || '📦';
            var stockColor = p.stock < 5 ? 'var(--danger)' : 'inherit';
            var stockWarning = p.stock < 5 ? ' ⚠️' : '';

            rows +=
                '<tr>' +
                    '<td>' +
                        '<div style="display:flex;align-items:center;gap:10px;">' +
                            '<span style="width:32px;height:32px;background:' + gradient + ';border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0;">' +
                                emoji +
                            '</span>' +
                            '<span style="font-weight:500;">' + escapeHtml(p.name) + '</span>' +
                        '</div>' +
                    '</td>' +
                    '<td style="color:var(--text-2);">' + escapeHtml(p.category) + '</td>' +
                    '<td style="font-weight:600;">' + formatPrice(p.price) + '</td>' +
                    '<td><span style="color:' + stockColor + ';">' + p.stock + stockWarning + '</span></td>' +
                    '<td>' +
                        '<div style="display:flex;gap:6px;">' +
                            '<a href="add-product.html?id=' + realId + '" class="btn btn-sm btn-outline">Edit</a>' +
                            '<button class="btn btn-sm btn-danger" onclick="deleteProductConfirm(\'' + realId + '\', \'' + escapeHtml(p.name).replace(/'/g, '') + '\')">Delete</button>' +
                        '</div>' +
                    '</td>' +
                '</tr>';
        }

        wrap.innerHTML =
            '<p style="color:var(--text-2);font-size:13px;margin-bottom:12px;">Showing ' + products.length + ' product' + (products.length !== 1 ? 's' : '') + '</p>' +
            '<table class="table">' +
                '<thead>' +
                    '<tr>' +
                        '<th>Product</th>' +
                        '<th>Category</th>' +
                        '<th>Price</th>' +
                        '<th>Stock</th>' +
                        '<th style="width:180px;">Actions</th>' +
                    '</tr>' +
                '</thead>' +
                '<tbody>' + rows + '</tbody>' +
            '</table>';
    }

    /* ============================================================
       ORDERS TAB — with delivery date, time slot, and urgent alerts
       ============================================================ */
    function renderOrdersTab(container) {
        container.innerHTML = '<p style="padding:40px;text-align:center;color:var(--text-2);">Loading orders...</p>';

        API.getAllOrders()
            .then(function (res) {
                var orders = res.data || [];

                if (!orders.length) {
                    container.innerHTML =
                        '<div class="empty-state">' +
                            '<div class="empty-icon">📦</div>' +
                            '<h3>No orders yet</h3>' +
                            '<p>Customer orders will appear here.</p>' +
                        '</div>';
                    return;
                }

                var STATUSES = ['Pending', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'];
                var today = new Date();
                today.setHours(0, 0, 0, 0);

                // Count urgent orders
                var urgentCount = 0;
                var overdueCount = 0;
                for (var u = 0; u < orders.length; u++) {
                    var ou = orders[u];
                    var ddu = ou.paymentDetails && ou.paymentDetails.deliveryDate;
                    if (ddu && ou.status !== 'Delivered' && ou.status !== 'Cancelled') {
                        var dU = new Date(ddu);
                        dU.setHours(0, 0, 0, 0);
                        var daysU = Math.round((dU - today) / 86400000);
                        if (daysU >= 0 && daysU <= 2) urgentCount++;
                        if (daysU < 0) overdueCount++;
                    }
                }

                // Alert banner
                var alertHtml = '';

                if (overdueCount > 0) {
                    alertHtml +=
                        '<div style="background:linear-gradient(135deg,#fee2e2,#fecaca);border:1px solid #ef4444;border-radius:14px;padding:18px 24px;margin-bottom:16px;display:flex;align-items:center;gap:14px;">' +
                            '<span style="font-size:28px;">⚠️</span>' +
                            '<div>' +
                                '<div style="font-weight:800;font-size:16px;color:#7f1d1d;">' +
                                    overdueCount + ' order' + (overdueCount !== 1 ? 's' : '') + ' overdue!' +
                                '</div>' +
                                '<div style="font-size:13px;color:#991b1b;margin-top:2px;">' +
                                    'Delivery date has passed but order is not delivered yet' +
                                '</div>' +
                            '</div>' +
                        '</div>';
                }

                if (urgentCount > 0) {
                    alertHtml +=
                        '<div style="background:linear-gradient(135deg,#fef3c7,#fde68a);border:1px solid #f59e0b;border-radius:14px;padding:18px 24px;margin-bottom:24px;display:flex;align-items:center;gap:14px;">' +
                            '<span style="font-size:28px;">🚨</span>' +
                            '<div>' +
                                '<div style="font-weight:800;font-size:16px;color:#78350f;">' +
                                    urgentCount + ' order' + (urgentCount !== 1 ? 's' : '') + ' need urgent delivery' +
                                '</div>' +
                                '<div style="font-size:13px;color:#92400e;margin-top:2px;">' +
                                    'Delivery scheduled within the next 2 days' +
                                '</div>' +
                            '</div>' +
                        '</div>';
                }

                var html = alertHtml;

                for (var i = 0; i < orders.length; i++) {
                    var o = orders[i];
                    var statusClass = 'status-' + (o.status || 'Pending').replace(/\s/g, '-');
                    var shortId = String(o.id).slice(-8).toUpperCase();

                    var statusOptions = '';
                    for (var s = 0; s < STATUSES.length; s++) {
                        statusOptions += '<option value="' + STATUSES[s] + '"' +
                            (STATUSES[s] === o.status ? ' selected' : '') + '>' +
                            STATUSES[s] + '</option>';
                    }

                    var itemsHtml = '';
                    if (o.items && o.items.length) {
                        for (var k = 0; k < o.items.length; k++) {
                            var item = o.items[k];
                            var gradient = categoryGradient(item.category || 'home');
                            var emoji = item.fallbackEmoji || '📦';

                            itemsHtml +=
                                '<li style="display:flex;align-items:center;gap:10px;">' +
                                    '<span style="width:28px;height:28px;background:' + gradient + ';border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0;">' +
                                        emoji +
                                    '</span>' +
                                    '<span style="flex:1;">' + escapeHtml(item.name) + ' × ' + item.qty + '</span>' +
                                    '<span>' + formatPrice(item.subtotal || item.price * item.qty) + '</span>' +
                                '</li>';
                        }
                    }

                    var total = o.pricing ? o.pricing.grandTotal : (o.total || 0);

                    // Delivery info
                    var deliveryHtml = '';
                    var urgentBadge = '';
                    if (o.paymentDetails && o.paymentDetails.deliveryDate) {
                        var dd = new Date(o.paymentDetails.deliveryDate);
                        dd.setHours(0, 0, 0, 0);
                        var daysUntil = Math.round((dd - today) / 86400000);

                        var formattedDate = dd.toLocaleDateString('en-IN', {
                            day: '2-digit', month: 'short', year: 'numeric'
                        });
                        var slot = o.paymentDetails.deliverySlot || '';

                        var isUrgent = daysUntil >= 0 && daysUntil <= 2 &&
                            o.status !== 'Delivered' && o.status !== 'Cancelled';

                        var isOverdue = daysUntil < 0 &&
                            o.status !== 'Delivered' && o.status !== 'Cancelled';

                        if (isUrgent) {
                            urgentBadge =
                                '<span style="background:#f59e0b;color:#fff;font-size:10px;font-weight:800;letter-spacing:0.06em;padding:4px 10px;border-radius:999px;margin-left:8px;">' +
                                    '⚡ ' + (daysUntil === 0 ? 'TODAY' : daysUntil === 1 ? 'TOMORROW' : daysUntil + ' DAYS') +
                                '</span>';
                        } else if (isOverdue) {
                            urgentBadge =
                                '<span style="background:#ef4444;color:#fff;font-size:10px;font-weight:800;letter-spacing:0.06em;padding:4px 10px;border-radius:999px;margin-left:8px;">' +
                                    '⚠️ OVERDUE' +
                                '</span>';
                        }

                       deliveryHtml =
    '<div style="background:#2a1a0f;border:2px solid #ff6b35;border-radius:10px;padding:14px 16px;margin-top:12px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;">' +
        '<span style="font-size:20px;">📅</span>' +
        '<div style="flex:1;min-width:180px;">' +
            '<div style="font-size:11px;color:#ffb088;text-transform:uppercase;letter-spacing:0.08em;font-weight:700;">Preferred Delivery</div>' +
            '<div style="font-size:15px;font-weight:800;color:#ffffff;margin-top:4px;">' +
                formattedDate + (slot ? ' · ' + escapeHtml(slot) : '') +
                urgentBadge +
            '</div>' +
        '</div>' +
    '</div>';
                    }

                    html +=
                        '<div class="order-card">' +
                            '<div class="order-header">' +
                                '<div>' +
                                    '<div class="order-id">Order #' + shortId + '</div>' +
                                    '<div class="order-date">' + formatDate(o.createdAt) + ' · ' + escapeHtml(o.userName || 'Unknown') + '</div>' +
                                    '<div style="font-size:12px;color:rgba(255,255,255,0.5);margin-top:4px;">' +
                                        '💳 ' + escapeHtml(o.paymentMethod || 'COD') +
                                    '</div>' +
                                '</div>' +
                                '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">' +
                                    '<span class="status-badge ' + statusClass + '">' + escapeHtml(o.status || 'Pending') + '</span>' +
                                    '<select onchange="updateOrderStatusAdmin(\'' + o.id + '\', this.value)" ' +
                                            'style="padding:6px 10px;border:1px solid var(--border);border-radius:6px;font-size:13px;">' +
                                        statusOptions +
                                    '</select>' +
                                '</div>' +
                            '</div>' +
                            '<ul class="order-items">' + itemsHtml + '</ul>' +
                            deliveryHtml +
                            '<div style="text-align:right;font-weight:700;margin-top:12px;">Total: ' + formatPrice(total) + '</div>' +
                        '</div>';
                }

                container.innerHTML = html;
            })
            .catch(function (err) {
                container.innerHTML = '<p style="padding:40px;text-align:center;color:var(--danger);">Error: ' + escapeHtml(err.message) + '</p>';
            });
    }

    /* ============================================================
       USERS TAB
       ============================================================ */
    function renderUsersTab(container) {
        container.innerHTML = '<p style="padding:40px;text-align:center;color:var(--text-2);">Loading users...</p>';

        API.adminUsers()
            .then(function (res) {
                var users = res.data || [];
                var rows = '';

                for (var i = 0; i < users.length; i++) {
                    var u = users[i];
                    var roleClass = u.role === 'admin' ? 'status-Shipped' : 'status-Pending';
                    var created = u.createdAt ? formatDate(u.createdAt) : '—';

                    rows +=
                        '<tr>' +
                            '<td style="font-weight:500;">' + escapeHtml(u.name) + '</td>' +
                            '<td style="color:var(--text-2);">' + escapeHtml(u.email) + '</td>' +
                            '<td><span class="status-badge ' + roleClass + '">' + u.role + '</span></td>' +
                            '<td style="color:var(--text-2);font-size:13px;">' + created + '</td>' +
                        '</tr>';
                }

                container.innerHTML =
                    '<p style="color:var(--text-2);font-size:13px;margin-bottom:12px;">' + users.length + ' user' + (users.length !== 1 ? 's' : '') + '</p>' +
                    '<table class="table">' +
                        '<thead>' +
                            '<tr>' +
                                '<th>Name</th>' +
                                '<th>Email</th>' +
                                '<th>Role</th>' +
                                '<th>Registered</th>' +
                            '</tr>' +
                        '</thead>' +
                        '<tbody>' + rows + '</tbody>' +
                    '</table>';
            })
            .catch(function (err) {
                container.innerHTML = '<p style="padding:40px;text-align:center;color:var(--danger);">Error: ' + escapeHtml(err.message) + '</p>';
            });
    }

    /* ============================================================
       ANALYTICS TAB — Chart.js visualizations
       ============================================================ */
    function renderAnalyticsTab(container) {
        if (window._shopeasy_charts) {
            Object.values(window._shopeasy_charts).forEach(function (c) {
                try { c.destroy(); } catch (e) {}
            });
        }
        window._shopeasy_charts = {};

        container.innerHTML =
            '<div style="display:grid;gap:24px;">' +

                '<div id="analyticsSummary" style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px;">' +
                    '<div class="skeleton" style="height:100px;border-radius:12px;"></div>' +
                    '<div class="skeleton" style="height:100px;border-radius:12px;"></div>' +
                    '<div class="skeleton" style="height:100px;border-radius:12px;"></div>' +
                    '<div class="skeleton" style="height:100px;border-radius:12px;"></div>' +
                '</div>' +

                '<div class="order-card">' +
                    '<h3 style="margin-bottom:16px;font-size:18px;">📈 Revenue (last 30 days)</h3>' +
                    '<div style="height:300px;position:relative;">' +
                        '<canvas id="chartDailySeries"></canvas>' +
                    '</div>' +
                '</div>' +

                '<div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;">' +
                    '<div class="order-card">' +
                        '<h3 style="margin-bottom:16px;font-size:18px;">📂 Sales by category</h3>' +
                        '<div style="height:300px;position:relative;">' +
                            '<canvas id="chartCategories"></canvas>' +
                        '</div>' +
                    '</div>' +
                    '<div class="order-card">' +
                        '<h3 style="margin-bottom:16px;font-size:18px;">📋 Order status</h3>' +
                        '<div style="height:300px;position:relative;">' +
                            '<canvas id="chartStatus"></canvas>' +
                        '</div>' +
                    '</div>' +
                '</div>' +

                '<div class="order-card">' +
                    '<h3 style="margin-bottom:16px;font-size:18px;">🏆 Top selling products</h3>' +
                    '<div style="height:360px;position:relative;">' +
                        '<canvas id="chartTopProducts"></canvas>' +
                    '</div>' +
                '</div>' +

                '<div class="order-card">' +
                    '<h3 style="margin-bottom:16px;font-size:18px;">📊 Monthly revenue</h3>' +
                    '<div style="height:300px;position:relative;">' +
                        '<canvas id="chartMonthly"></canvas>' +
                    '</div>' +
                '</div>' +

                '<div class="order-card">' +
                    '<h3 style="margin-bottom:16px;font-size:18px;">📅 Sales for a specific date</h3>' +
                    '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;">' +
                        '<input type="date" id="datePicker" style="padding:10px 14px;border:1px solid var(--border);border-radius:8px;font-size:14px;">' +
                        '<button class="btn" id="loadDateBtn">Load that day</button>' +
                    '</div>' +
                    '<div id="dailyResult" style="margin-top:20px;"></div>' +
                '</div>' +

            '</div>';

        API.adminSummary().then(function (res) {
            var d = res.data;
            document.getElementById('analyticsSummary').innerHTML =
                '<div class="stat-card">' +
                    '<div class="stat-value">' + formatPrice(d.totalRevenue) + '</div>' +
                    '<div class="stat-label">Revenue</div>' +
                '</div>' +
                '<div class="stat-card">' +
                    '<div class="stat-value" style="color:var(--success);">' + formatPrice(d.profit) + '</div>' +
                    '<div class="stat-label">Profit (' + d.profitMargin + '% margin)</div>' +
                '</div>' +
                '<div class="stat-card">' +
                    '<div class="stat-value">' + formatPrice(d.totalCost) + '</div>' +
                    '<div class="stat-label">Cost of goods</div>' +
                '</div>' +
                '<div class="stat-card">' +
                    '<div class="stat-value">' + d.totalOrders + '</div>' +
                    '<div class="stat-label">Orders · ' + d.totalUsers + ' users</div>' +
                '</div>';
        });

        API.adminDailySeries(30).then(function (res) {
            var series = res.data || [];
            var labels = series.map(function (d) {
                var dt = new Date(d.date);
                return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
            });
            var revenues = series.map(function (d) { return d.revenue; });
            var ordersArr = series.map(function (d) { return d.orders; });

            window._shopeasy_charts.daily = new Chart(document.getElementById('chartDailySeries'), {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [
                        {
                            label: 'Revenue (₹)',
                            data: revenues,
                            borderColor: '#18181b',
                            backgroundColor: 'rgba(24,24,27,0.08)',
                            tension: 0.3,
                            fill: true,
                            pointRadius: 3,
                            pointBackgroundColor: '#18181b',
                            yAxisID: 'y'
                        },
                        {
                            label: 'Orders',
                            data: ordersArr,
                            borderColor: '#10b981',
                            backgroundColor: 'rgba(16,185,129,0.1)',
                            tension: 0.3,
                            fill: false,
                            pointRadius: 3,
                            pointBackgroundColor: '#10b981',
                            yAxisID: 'y1',
                            borderDash: [5, 5]
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: { mode: 'index', intersect: false },
                    plugins: { legend: { position: 'bottom' } },
                    scales: {
                        y: {
                            beginAtZero: true,
                            position: 'left',
                            ticks: {
                                callback: function (v) { return '₹' + v.toLocaleString('en-IN'); }
                            }
                        },
                        y1: {
                            beginAtZero: true,
                            position: 'right',
                            grid: { drawOnChartArea: false },
                            ticks: { precision: 0 }
                        }
                    }
                }
            });
        });

        API.adminCategories().then(function (res) {
            var cats = res.data || [];
            if (!cats.length) {
                document.getElementById('chartCategories').outerHTML = '<p style="color:var(--text-3);text-align:center;padding:40px;">No sales yet</p>';
                return;
            }
            var colors = ['#667eea', '#f093fb', '#4facfe', '#43e97b', '#fa709a', '#30cfd0', '#a8edea', '#ff9a9e'];

            window._shopeasy_charts.categories = new Chart(document.getElementById('chartCategories'), {
                type: 'doughnut',
                data: {
                    labels: cats.map(function (c) {
                        return c.category.charAt(0).toUpperCase() + c.category.slice(1);
                    }),
                    datasets: [{
                        data: cats.map(function (c) { return c.revenue; }),
                        backgroundColor: colors.slice(0, cats.length),
                        borderWidth: 2,
                        borderColor: '#ffffff'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 12 } } },
                        tooltip: {
                            callbacks: {
                                label: function (ctx) { return ctx.label + ': ' + formatPrice(ctx.parsed); }
                            }
                        }
                    }
                }
            });
        });

        API.adminStatusBreakdown().then(function (res) {
            var statuses = (res.data || []).filter(function (s) { return s.count > 0; });
            if (!statuses.length) {
                document.getElementById('chartStatus').outerHTML = '<p style="color:var(--text-3);text-align:center;padding:40px;">No orders yet</p>';
                return;
            }
            var colorMap = {
                'Pending': '#f59e0b',
                'Packed': '#3b82f6',
                'Shipped': '#6366f1',
                'Out for Delivery': '#f97316',
                'Delivered': '#10b981',
                'Cancelled': '#ef4444'
            };

            window._shopeasy_charts.status = new Chart(document.getElementById('chartStatus'), {
                type: 'pie',
                data: {
                    labels: statuses.map(function (s) { return s.status; }),
                    datasets: [{
                        data: statuses.map(function (s) { return s.count; }),
                        backgroundColor: statuses.map(function (s) { return colorMap[s.status] || '#94a3b8'; }),
                        borderWidth: 2,
                        borderColor: '#ffffff'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 12 } } }
                    }
                }
            });
        });

        API.adminTopProducts(10).then(function (res) {
            var products = res.data || [];
            if (!products.length) {
                document.getElementById('chartTopProducts').outerHTML = '<p style="color:var(--text-3);text-align:center;padding:40px;">No sales yet</p>';
                return;
            }

            window._shopeasy_charts.topProducts = new Chart(document.getElementById('chartTopProducts'), {
                type: 'bar',
                data: {
                    labels: products.map(function (p) {
                        return p.name.length > 30 ? p.name.slice(0, 30) + '…' : p.name;
                    }),
                    datasets: [{
                        label: 'Revenue (₹)',
                        data: products.map(function (p) { return p.totalRevenue; }),
                        backgroundColor: 'rgba(24,24,27,0.85)',
                        borderRadius: 6
                    }]
                },
                options: {
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: function (ctx) {
                                    var p = products[ctx.dataIndex];
                                    return [p.name, 'Revenue: ' + formatPrice(p.totalRevenue), p.totalQty + ' sold'];
                                }
                            }
                        }
                    },
                    scales: {
                        x: {
                            beginAtZero: true,
                            ticks: {
                                callback: function (v) { return '₹' + v.toLocaleString('en-IN'); }
                            }
                        }
                    }
                }
            });
        });

        API.adminMonthly().then(function (res) {
            var months = res.data || [];
            if (!months.length) {
                document.getElementById('chartMonthly').outerHTML = '<p style="color:var(--text-3);text-align:center;padding:40px;">No sales yet</p>';
                return;
            }

            window._shopeasy_charts.monthly = new Chart(document.getElementById('chartMonthly'), {
                type: 'bar',
                data: {
                    labels: months.map(function (m) {
                        var parts = m.month.split('-');
                        var d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1);
                        return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
                    }),
                    datasets: [{
                        label: 'Revenue (₹)',
                        data: months.map(function (m) { return m.revenue; }),
                        backgroundColor: 'rgba(16,185,129,0.8)',
                        borderRadius: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                callback: function (v) { return '₹' + v.toLocaleString('en-IN'); }
                            }
                        }
                    }
                }
            });
        });

        var today = new Date().toISOString().split('T')[0];
        document.getElementById('datePicker').value = today;

        document.getElementById('loadDateBtn').addEventListener('click', function () {
            var date = document.getElementById('datePicker').value;
            if (!date) return;

            var resultEl = document.getElementById('dailyResult');
            resultEl.innerHTML = '<p style="color:var(--text-2);">Loading...</p>';

            API.adminDailySales(date)
                .then(function (res) {
                    var d = res.data;
                    resultEl.innerHTML =
                        '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px;">' +
                            '<div><div style="font-size:12px;color:var(--text-3);text-transform:uppercase;margin-bottom:4px;">Orders</div><div style="font-size:22px;font-weight:700;">' + d.orders + '</div></div>' +
                            '<div><div style="font-size:12px;color:var(--text-3);text-transform:uppercase;margin-bottom:4px;">Revenue</div><div style="font-size:22px;font-weight:700;">' + formatPrice(d.revenue) + '</div></div>' +
                            '<div><div style="font-size:12px;color:var(--text-3);text-transform:uppercase;margin-bottom:4px;">Profit</div><div style="font-size:22px;font-weight:700;color:var(--success);">' + formatPrice(d.profit) + '</div></div>' +
                            '<div><div style="font-size:12px;color:var(--text-3);text-transform:uppercase;margin-bottom:4px;">Items sold</div><div style="font-size:22px;font-weight:700;">' + d.itemCount + '</div></div>' +
                        '</div>';
                })
                .catch(function (err) {
                    resultEl.innerHTML = '<p style="color:var(--danger);">Error: ' + escapeHtml(err.message) + '</p>';
                });
        });
    }

    /* ============================================================
       ADD / EDIT PRODUCT FORM
       ============================================================ */
    function initProductForm() {
        var catSelect = document.getElementById('category');
        var catOptions = '';
        for (var i = 0; i < CATEGORIES.length; i++) {
            catOptions += '<option value="' + CATEGORIES[i].id + '">' + CATEGORIES[i].icon + ' ' + CATEGORIES[i].name + '</option>';
        }
        catSelect.innerHTML = catOptions;

        var editId = getQueryParam('id');
        var isEdit = !!editId;

        if (isEdit) {
            API.getProduct(editId)
                .then(function (res) {
                    var product = res.data;
                    if (!product) throw new Error('Product not found');

                    document.getElementById('formTitle').textContent = 'Edit Product';
                    document.getElementById('pageTitle').textContent = 'Edit Product';
                    document.title = 'Edit Product — Admin';

                    document.getElementById('name').value = product.name;
                    document.getElementById('description').value = product.description || '';
                    document.getElementById('price').value = product.price;
                    document.getElementById('originalPrice').value = product.originalPrice || product.price;
                    document.getElementById('stock').value = product.stock;
                    document.getElementById('category').value = product.category;
                    document.getElementById('image').value = product.fallbackEmoji || '📦';
                })
                .catch(function () {
                    toast('Product not found', 'error');
                    setTimeout(function () {
                        window.location.href = 'index.html';
                    }, 800);
                });
        }

        productForm.addEventListener('submit', function (e) {
            e.preventDefault();

            var name = document.getElementById('name').value.trim();
            var description = document.getElementById('description').value.trim();
            var price = parseFloat(document.getElementById('price').value);
            var originalPrice = parseFloat(document.getElementById('originalPrice').value);
            var stock = parseInt(document.getElementById('stock').value);
            var category = document.getElementById('category').value;
            var image = document.getElementById('image').value.trim() || '📦';

            if (!name || !price || !originalPrice || isNaN(stock)) {
                showFormError('Please fill all required fields.');
                return;
            }

            if (originalPrice < price) {
                showFormError('Original price must be greater than or equal to current price.');
                return;
            }

            var discount = originalPrice > price
                ? Math.round(((originalPrice - price) / originalPrice) * 100)
                : 0;

            var data = {
                name: name,
                description: description,
                price: price,
                originalPrice: originalPrice,
                stock: stock,
                category: category,
                image: image,
                fallbackEmoji: image,
                discount: discount
            };

            var promise = isEdit
                ? API.updateProduct(editId, data)
                : API.createProduct(data);

            promise
                .then(function () {
                    toast(isEdit ? 'Product updated' : 'Product added');
                    setTimeout(function () {
                        window.location.href = 'index.html';
                    }, 500);
                })
                .catch(function (err) {
                    showFormError(err.message || 'Something went wrong.');
                });
        });
    }

    function showFormError(msg) {
        var box = document.getElementById('errorBox');
        if (box) box.innerHTML = '<div class="alert alert-error">' + escapeHtml(msg) + '</div>';
    }
});

/* ============================================================
   GLOBAL ACTIONS
   ============================================================ */

function deleteProductConfirm(id, name) {
    if (!confirm('Delete "' + name + '"? This cannot be undone.')) return;

    API.deleteProduct(id)
        .then(function () {
            toast('Product deleted');
            location.reload();
        })
        .catch(function (err) {
            toast('Failed to delete: ' + err.message, 'error');
        });
}

function updateOrderStatusAdmin(orderId, status) {
    API.updateOrderStatus(orderId, status)
        .then(function () {
            toast('Order status updated to ' + status);
            setTimeout(function () {
                location.reload();
            }, 600);
        })
        .catch(function (err) {
            toast('Failed: ' + err.message, 'error');
        });
}