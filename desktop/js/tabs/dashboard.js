// ─── Вкладка: Панель управления (Дашборд) ────────────────────────────────────

async function renderDashboardTab(container) {
    container.innerHTML = `<div style="padding: 40px; text-align: center; color: #666;">Загрузка данных...</div>`;

    const fname = window.currentUser?.firstName || 'Имя администратора';
    updateHeader(`Добро пожаловать, ${fname}!`, 'Обзор ключевых показателей магазина');

    try {
        const token = localStorage.getItem('adminToken');
        const response = await fetch(window.__API_URL__ + '/admin/analytics/dashboard', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) throw new Error('Ошибка загрузки статистики');

        const data = await response.json();
        const { kpi, charts, lastOrders, lowStockProducts } = data;

        const formatMoney = (val) => Number(val).toLocaleString('ru-RU') + ' ₽';
        const getGrowthHTML = (percent, text) => {
            if (percent === null || percent === undefined) return `<span class="kpi-change neutral">Нет данных</span>`;
            if (percent > 0) return `<span class="kpi-change positive">+${percent}% ${text}</span>`;
            if (percent < 0) return `<span class="kpi-change negative">${percent}% ${text}</span>`;
            return `<span class="kpi-change neutral">0% ${text}</span>`;
        };

        const html = `
            <div class="dashboard-grid">
                <div class="kpi-row">
                    <div class="kpi-card">
                        <div class="kpi-header"><span>Продажи за неделю</span><i class="fa-solid fa-arrow-trend-up"></i></div>
                        <div class="kpi-value">${formatMoney(kpi.salesWeekly || 0)}</div>
                        ${getGrowthHTML(kpi.salesGrowthPercent, 'к прошлой неделе')}
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-header"><span>Заказов за неделю</span><i class="fa-solid fa-cart-shopping"></i></div>
                        <div class="kpi-value">${kpi.ordersWeekly || 0}</div>
                        ${getGrowthHTML(kpi.ordersGrowthPercent, 'к прошлой неделе')}
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-header"><span>Позиций в каталоге</span><i class="fa-solid fa-boxes-stacked"></i></div>
                        <div class="kpi-value">${kpi.totalStock || 0}</div>
                        <span class="kpi-change negative">${kpi.lowStockCount || 0} с низким остатком</span>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-header"><span>Активных клиентов</span><i class="fa-solid fa-user-group"></i></div>
                        <div class="kpi-value">${kpi.activeClients || 0}</div>
                        ${getGrowthHTML(kpi.clientsGrowthPercent, 'за месяц')}
                    </div>
                </div>

                <div class="charts-row">
                    <div class="dashboard-panel">
                        <h3>Продажи за неделю</h3>
                        <div class="chart-container"><canvas id="salesChart"></canvas></div>
                    </div>
                    <div class="dashboard-panel">
                        <h3>Количество заказов</h3>
                        <div class="chart-container"><canvas id="ordersChart"></canvas></div>
                    </div>
                </div>

                <div class="lists-row">
                    <div class="dashboard-panel scrollable-panel">
                        <h3>Последние заказы</h3>
                        <div class="scroll-wrapper">
                            ${(lastOrders || []).map(o => {
                                const fn = (o.user && o.user.firstName) || '';
                                const ln = (o.user && o.user.lastName) || '';
                                const client = o.user ? (fn + ' ' + ln).trim() : 'ID: ' + o.userId;
                                const statusInfo = getStatusInfo(o.status);
                                const amount = formatMoney(Number(o.totalAmount || 0));
                                return '<div class="dash-list-item">' +
                                    '<div class="dash-item-left">' +
                                    '<span class="dash-item-title">#' + o.id + '</span>' +
                                    '<span class="dash-item-sub">' + client + '</span>' +
                                    '</div>' +
                                    '<div class="dash-item-right">' +
                                    '<span class="dash-item-value">' + amount + '</span>' +
                                    '<span class="badge ' + statusInfo.class + '" style="zoom: 0.8">' + statusInfo.label + '</span>' +
                                    '</div>' +
                                    '</div>';
                            }).join('')}
                        </div>
                    </div>
                    <div class="dashboard-panel scrollable-panel">
                        <h3>Низкие остатки на складе</h3>
                        <div class="scroll-wrapper">
                            ${(lowStockProducts || []).map(p => {
                                const skuText = p.sku ? '(' + p.sku + ')' : '';
                                return '<div class="low-stock-item">' +
                                    '<span class="low-stock-title">' + p.name + ' ' + skuText + '</span>' +
                                    '<span class="low-stock-badge">Осталось: ' + p.stockQuantity + ' шт.</span>' +
                                    '</div>';
                            }).join('')}
                        </div>
                    </div>
                </div>
            </div>
        `;
        container.innerHTML = html;
        initCharts(charts);

    } catch (e) {
        console.error(e);
        container.innerHTML = `<div style="padding: 40px; text-align: center; color: #e53e3e;">Не удалось загрузить данные панели управления</div>`;
    }
}

function initCharts(data) {
    if (!window.Chart || !data || data.length === 0) return;

    const labels = data.map(d => {
        const date = new Date(d.date);
        const days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
        return days[date.getDay()];
    });

    const salesData = data.map(d => d.sales);
    const ordersData = data.map(d => d.ordersCount);

    const ctxSales = document.getElementById('salesChart')?.getContext('2d');
    if (ctxSales) {
        new Chart(ctxSales, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'Продажи (₽)',
                    data: salesData,
                    borderColor: '#6366f1',
                    backgroundColor: 'rgba(99, 102, 241, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
        });
    }

    const ctxOrders = document.getElementById('ordersChart')?.getContext('2d');
    if (ctxOrders) {
        new Chart(ctxOrders, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Заказы',
                    data: ordersData,
                    backgroundColor: '#818cf8',
                    borderRadius: 4
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
        });
    }
}
