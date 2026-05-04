// ─── Вкладка: Аналитика ───────────────────────────────────────────────────────

async function renderAnalyticsTab(container) {
    // Состояние вкладки
    let state = {
        period: 'year',
        dynamicsType: 'revenue', // 'revenue' | 'orders'
        categoryType: 'revenue', // 'revenue' | 'count'
        topProductsType: 'revenue', // 'revenue' | 'count'
        data: null
    };

    // Экземпляры графиков
    let dynamicsChart = null;
    let categoryChart = null;

    container.innerHTML = `
        <div class="analytics-full-container">
            <div class="analytics-toolbar">
                <div class="period-selector">
                    <button class="period-btn" data-period="day">Сутки</button>
                    <button class="period-btn" data-period="week">Неделя</button>
                    <button class="period-btn" data-period="month">Месяц</button>
                    <button class="period-btn active" data-period="year">За год</button>
                </div>
                <button class="action-btn-outline export-report-btn">
                    <i class="fa-solid fa-file-pdf"></i> Экспорт отчёта
                </button>
            </div>

            <!-- KPI Карточки -->
            <div class="stats-grid" id="kpi-container">
                <div style="padding: 20px; color: #666;">Загрузка показателей...</div>
            </div>

            <!-- Основные графики -->
            <div class="charts-main-row">
                <!-- Динамика продаж -->
                <div class="analytics-card">
                    <div class="card-header-flex">
                        <div class="card-title">Динамика продаж</div>
                        <div class="toggle-group" id="dynamics-toggle">
                            <button class="toggle-btn active" data-val="revenue">Выручка</button>
                            <button class="toggle-btn" data-val="orders">Заказы</button>
                        </div>
                    </div>
                    <div style="height: 320px;"><canvas id="chart-dynamics"></canvas></div>
                </div>

                <!-- Продажи по категориям -->
                <div class="analytics-card">
                    <div class="card-header-flex">
                        <div class="card-title">Продажи по категориям</div>
                        <div class="toggle-group" id="category-toggle">
                            <button class="toggle-btn active" data-val="revenue">Выручка</button>
                            <button class="toggle-btn" data-val="count">Продажи</button>
                        </div>
                    </div>
                    <div style="height: 320px; display:flex; justify-content:center;">
                        <canvas id="chart-categories" style="max-width:320px;"></canvas>
                    </div>
                </div>
            </div>

            <!-- Нижний ряд -->
            <div class="charts-main-row" style="grid-template-columns: 1fr;">
                <div class="analytics-card">
                    <div class="card-header-flex">
                        <div class="card-title">Топ 5 товаров</div>
                        <div class="toggle-group" id="top-products-toggle">
                            <button class="toggle-btn active" data-val="revenue">По выручке</button>
                            <button class="toggle-btn" data-val="count">По кол-ву продаж</button>
                        </div>
                    </div>
                    <div id="top-products-list" class="top-products-list">
                        <!-- Сюда вставим список -->
                    </div>
                </div>
            </div>
        </div>
    `;

    // ─── Инициализация событий ───────────────────────────────────────────

    // Периоды
    container.querySelectorAll('.period-btn').forEach(btn => {
        btn.onclick = () => {
            container.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.period = btn.dataset.period;
            fetchAndRender();
        };
    });

    // Экспорт
    container.querySelector('.export-report-btn').onclick = () => openExportModal();

    // Переключатель динамики
    document.getElementById('dynamics-toggle').onclick = (e) => {
        const btn = e.target.closest('.toggle-btn');
        if (!btn) return;
        container.querySelectorAll('#dynamics-toggle .toggle-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.dynamicsType = btn.dataset.val;
        updateDynamicsChart();
    };

    // Переключатель категорий
    document.getElementById('category-toggle').onclick = (e) => {
        const btn = e.target.closest('.toggle-btn');
        if (!btn) return;
        container.querySelectorAll('#category-toggle .toggle-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.categoryType = btn.dataset.val;
        updateCategoryChart();
    };

    // Переключатель топ-товаров
    document.getElementById('top-products-toggle').onclick = (e) => {
        const btn = e.target.closest('.toggle-btn');
        if (!btn) return;
        container.querySelectorAll('#top-products-toggle .toggle-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.topProductsType = btn.dataset.val;
        renderTopProducts();
    };

    // ─── Логика загрузки и рендера ───────────────────────────────────────

    async function fetchAndRender() {
        const token = localStorage.getItem('adminToken');
        try {
            const res = await fetch(`${window.__API_URL__}/admin/analytics/stats-full?period=${state.period}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) throw new Error('Ошибка загрузки аналитики');
            state.data = await res.json();

            renderKPIs();
            updateDynamicsChart();
            updateCategoryChart();
            renderTopProducts();

        } catch (err) {
            console.error(err);
            container.innerHTML = `<div style="padding:40px; text-align:center; color:red;">Ошибка: ${err.message}</div>`;
        }
    }

    function renderKPIs() {
        const kpi = state.data.kpi;
        const containerKPI = document.getElementById('kpi-container');

        const formatGrowth = (val) => {
            const isUp = val >= 0;
            const icon = isUp ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down';
            const cls = isUp ? 'trend-up' : 'trend-down';
            return `<span class="stat-trend ${cls}"><i class="fa-solid ${icon}"></i> ${isUp ? '+' : ''}${val}%</span>`;
        };

        const formatMoney = (v) => v >= 1000000 ? (v / 1000000).toFixed(1) + ' M ₽' : v.toLocaleString('ru-RU') + ' ₽';

        containerKPI.innerHTML = `
            <div class="stat-card">
                <div class="stat-card-header">
                    <div class="stat-icon revenue"><i class="fa-solid fa-dollar-sign"></i></div>
                    ${formatGrowth(kpi.revenue.growth)}
                </div>
                <div class="stat-value">${formatMoney(kpi.revenue.value)}</div>
                <div class="stat-label">Общая выручка</div>
            </div>

            <div class="stat-card">
                <div class="stat-card-header">
                    <div class="stat-icon orders"><i class="fa-solid fa-cart-shopping"></i></div>
                    ${formatGrowth(kpi.orders.growth)}
                </div>
                <div class="stat-value">${kpi.orders.value.toLocaleString('ru-RU')}</div>
                <div class="stat-label">Всего заказов</div>
            </div>

            <div class="stat-card">
                <div class="stat-card-header">
                    <div class="stat-icon clients"><i class="fa-solid fa-user-group"></i></div>
                    ${formatGrowth(kpi.clients.growth)}
                </div>
                <div class="stat-value">${kpi.clients.value.toLocaleString('ru-RU')}</div>
                <div class="stat-label">Активных клиентов</div>
            </div>

            <div class="stat-card">
                <div class="stat-card-header">
                    <div class="stat-icon avg"><i class="fa-solid fa-receipt"></i></div>
                    ${formatGrowth(kpi.avgCheck.growth)}
                </div>
                <div class="stat-value">${kpi.avgCheck.value.toLocaleString('ru-RU')} ₽</div>
                <div class="stat-label">Средний чек</div>
            </div>
        `;
    }

    function updateDynamicsChart() {
        if (dynamicsChart) dynamicsChart.destroy();
        const ctx = document.getElementById('chart-dynamics').getContext('2d');
        const points = state.data.dynamics;
        
        const isRevenue = state.dynamicsType === 'revenue';
        const label = isRevenue ? 'Выручка (₽)' : 'Кол-во заказов';
        const data = points.map(p => isRevenue ? p.revenue : p.orders);

        dynamicsChart = new Chart(ctx, {
            type: isRevenue ? 'line' : 'bar',
            data: {
                labels: points.map(p => p.label),
                datasets: [{
                    label: label,
                    data: data,
                    borderColor: '#6366f1',
                    backgroundColor: isRevenue ? 'rgba(99, 102, 241, 0.05)' : '#818cf8',
                    fill: isRevenue,
                    tension: 0.4,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true },
                    x: { grid: { display: false } }
                }
            }
        });
    }

    function updateCategoryChart() {
        if (categoryChart) categoryChart.destroy();
        const ctx = document.getElementById('chart-categories').getContext('2d');
        const cats = state.data.categories;

        const isRevenue = state.categoryType === 'revenue';
        const data = cats.map(c => isRevenue ? c.revenue : c.count);
        const labels = cats.map(c => c.name);

        categoryChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{
                    data,
                    backgroundColor: ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899'],
                    borderWidth: 0,
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } } }
                },
                cutout: '70%'
            }
        });
    }

    function renderTopProducts() {
        const listEl = document.getElementById('top-products-list');
        const isRevenue = state.topProductsType === 'revenue';
        
        const sorted = isRevenue 
            ? state.data.topProducts.byRevenue 
            : state.data.topProducts.byCount;

        listEl.innerHTML = sorted.map((p, idx) => `
            <div class="top-product-item">
                <div class="rank-circle">${idx + 1}</div>
                <div class="product-info-mini">
                    <div class="prod-name-mini">${p.name}</div>
                    <div class="prod-sales-mini">${p.count} продаж</div>
                </div>
                <div class="prod-revenue-mini">${p.revenue.toLocaleString('ru-RU')} ₽</div>
            </div>
        `).join('');
    }

    // ─── Модалка экспорта ───────────────────────────────────────────────────

    function openExportModal() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

        modal.innerHTML = `
            <div class="modal-box report-export-modal" style="max-width: 500px;">
                <div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px;">
                    <h3 style="margin:0;">Экспорт аналитического отчёта</h3>
                    <button class="modal-close-btn">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="modal-field">
                        <label>Период выгрузки</label>
                        <select id="export-period">
                            <option value="week" ${state.period === 'week' ? 'selected' : ''}>Неделя</option>
                            <option value="month" ${state.period === 'month' ? 'selected' : ''}>Месяц</option>
                            <option value="quarter" ${state.period === 'quarter' ? 'selected' : ''}>Квартал</option>
                            <option value="year" ${state.period === 'year' ? 'selected' : ''}>За год</option>
                            <option value="custom">Указать даты...</option>
                        </select>
                        <div id="custom-dates" class="range-inputs" style="display:none; margin-top:12px; gap:10px;">
                            <input type="date" id="export-start">
                            <input type="date" id="export-end">
                        </div>
                    </div>

                    <div style="margin-top:24px;">
                        <label style="display:block; font-size:14px; font-weight:500; margin-bottom:12px; color:var(--text-secondary);">Состав отчёта</label>
                        <div class="checkbox-grid" style="display:grid; grid-template-columns: 1fr 1fr; gap:15px;">
                            <label class="cb-label" style="display:flex; align-items:center; gap:10px; cursor:pointer; font-size:14px;">
                                <input type="checkbox" id="cb-summary" checked> Сводные KPI
                            </label>
                            <label class="cb-label" style="display:flex; align-items:center; gap:10px; cursor:pointer; font-size:14px;">
                                <input type="checkbox" id="cb-products" checked> Топ-5 товаров
                            </label>
                            <label class="cb-label" style="display:flex; align-items:center; gap:10px; cursor:pointer; font-size:14px;">
                                <input type="checkbox" id="cb-categories" checked> По категориям
                            </label>
                            <label class="cb-label" style="display:flex; align-items:center; gap:10px; cursor:pointer; font-size:14px;">
                                <input type="checkbox" id="cb-dynamics" checked> Динамика
                            </label>
                            <label class="cb-label" style="display:flex; align-items:center; gap:10px; cursor:pointer; font-size:14px;">
                                <input type="checkbox" id="cb-forecast" checked> Прогноз спроса
                            </label>
                        </div>
                    </div>
                </div>
                <div class="modal-footer" style="display:flex; justify-content:flex-end; gap:12px; margin-top:32px;">
                    <button class="btn-secondary cancel-btn">Отмена</button>
                    <button class="btn-primary download-btn"><i class="fa-solid fa-download"></i> Сгенерировать</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const periodSelect = modal.querySelector('#export-period');
        const customDates = modal.querySelector('#custom-dates');
        periodSelect.onchange = () => {
            customDates.style.display = periodSelect.value === 'custom' ? 'flex' : 'none';
        };

        modal.querySelector('.modal-close-btn').onclick = () => modal.remove();
        modal.querySelector('.cancel-btn').onclick = () => modal.remove();

        modal.querySelector('.download-btn').onclick = async (e) => {
            const btn = e.target.closest('.download-btn');
            const originalText = btn.innerHTML;
            const token = localStorage.getItem('adminToken');
            const params = new URLSearchParams();
            
            if (periodSelect.value === 'custom') {
                const s = modal.querySelector('#export-start').value;
                const e = modal.querySelector('#export-end').value;
                if (!s || !e) return alert('Укажите обе даты');
                params.set('startDate', s);
                params.set('endDate', e);
            } else {
                params.set('period', periodSelect.value);
            }

            params.set('includeSummary', modal.querySelector('#cb-summary').checked);
            params.set('includeTopProducts', modal.querySelector('#cb-products').checked);
            params.set('includeCategories', modal.querySelector('#cb-categories').checked);
            params.set('includeDynamics', modal.querySelector('#cb-dynamics').checked);
            params.set('includeForecast', modal.querySelector('#cb-forecast').checked);

            try {
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Генерация...';

                const response = await fetch(`${window.__API_URL__}/admin/analytics/export?${params.toString()}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });

                if (!response.ok) throw new Error('Ошибка при генерации отчёта');

                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `report_${new Date().toISOString().slice(0, 10)}.pdf`;
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                a.remove();
                
                modal.remove();
            } catch (err) {
                console.error(err);
                alert('Не удалось скачать отчёт: ' + err.message);
                btn.disabled = false;
                btn.innerHTML = originalText;
            }
        };
    }

    fetchAndRender();
}
