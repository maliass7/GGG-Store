// ─── Вкладка: Клиенты ────────────────────────────────────────────────────────

async function renderClientsTab(container) {
    updateHeader('Клиенты', 'Управление клиентской базой и история заказов', '');

    const token = localStorage.getItem('adminToken');
    let allClients = [];
    
    let currentSort = localStorage.getItem('clientSortBy') || 'name';
    let currentOrder = localStorage.getItem('clientSortOrder') || 'asc';

    const saveSort = () => {
        localStorage.setItem('clientSortBy', currentSort);
        localStorage.setItem('clientSortOrder', currentOrder);
    };

    container.innerHTML = `
        <div class="orders-toolbar">
            <div class="search-box">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input type="text" id="clients-search" placeholder="Поиск по имени, почте или телефону...">
            </div>
            <div class="filter-box">
                <button class="btn-icon-sm" id="clients-sort-dir" title="Изменить направление сортировки">
                    <i class="fa-solid ${currentOrder === 'asc' ? 'fa-arrow-up-wide-short' : 'fa-arrow-down-wide-short'}"></i>
                </button>
                <select id="clients-sort" class="filter-select">
                    <option value="name" ${currentSort === 'name' ? 'selected' : ''}>По алфавиту</option>
                    <option value="activity" ${currentSort === 'activity' ? 'selected' : ''}>По активности</option>
                    <option value="total" ${currentSort === 'total' ? 'selected' : ''}>По сумме заказов</option>
                    <option value="count" ${currentSort === 'count' ? 'selected' : ''}>По количеству заказов</option>
                </select>
            </div>
        </div>

        <div class="clients-grid" id="clients-grid">
            <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-muted);">
                <i class="fa-solid fa-circle-notch fa-spin"></i> Загрузка данных...
            </div>
        </div>
    `;

    const grid = document.getElementById('clients-grid');
    const searchInput = document.getElementById('clients-search');
    const sortSelect = document.getElementById('clients-sort');

    const fetchClients = async (search = '') => {
        try {
            const url = `${window.__API_URL__}/users/admin/clients-stats${search ? '?search=' + encodeURIComponent(search) : ''}`;
            const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
            if (!res.ok) throw new Error();
            allClients = await res.json();
            applySortAndRender();
        } catch (e) {
            grid.innerHTML = '<div class="alert-error">Ошибка загрузки данных клиентов</div>';
        }
    };

    const applySortAndRender = () => {
        const sorted = [...allClients].sort((a, b) => {
            let res = 0;
            if (currentSort === 'name') {
                res = (a.firstName + a.lastName).localeCompare(b.firstName + b.lastName, 'en', { sensitivity: 'base' });
            } else if (currentSort === 'total') {
                res = a.totalSpent - b.totalSpent;
            } else if (currentSort === 'count') {
                res = a.ordersCount - b.ordersCount;
            } else if (currentSort === 'activity') {
                const dateA = a.lastOrderDate ? new Date(a.lastOrderDate) : new Date(0);
                const dateB = b.lastOrderDate ? new Date(b.lastOrderDate) : new Date(0);
                res = dateA - dateB;
            }
            return currentOrder === 'asc' ? res : -res;
        });

        grid.innerHTML = sorted.map(c => `
            <div class="client-card">
                <div class="client-header">
                    <div class="client-avatar"><i class="fa-regular fa-user"></i></div>
                    <div class="client-name-box">
                        <span class="client-name">${c.firstName} ${c.lastName || ''}</span>
                        <span class="badge-${c.status === 'active' ? 'active' : 'inactive'}">${c.status === 'active' ? 'Активен' : 'Отключен'}</span>
                    </div>
                </div>
                <div class="client-details">
                    <div style="display:flex; align-items:center; gap:8px; color:var(--text-secondary); margin-bottom: 4px;">
                        <i class="fa-regular fa-envelope"></i> ${c.email}
                    </div>
                    <div style="display:flex; align-items:center; gap:8px; color:var(--text-secondary); margin-bottom: 8px;">
                        <i class="fa-solid fa-phone"></i> ${c.phone || '—'}
                    </div>
                    <div style="display:flex; align-items:center; gap:8px; color:var(--text-muted); font-size:13px;">
                        <i class="fa-solid fa-bag-shopping"></i> ${c.ordersCount} заказов на <b style="color:var(--text-primary); margin-left:4px;">${c.totalSpent.toLocaleString('ru-RU')} ₽</b>
                    </div>
                </div>
                <div class="client-stats">
                    <span style="color:var(--text-muted); font-size:12px;">Активность: ${c.lastOrderDate ? new Date(c.lastOrderDate).toLocaleDateString() : 'Нет заказов'}</span>
                </div>
                <button class="btn-client-history" onclick="showClientOrdersModal(${c.id})">
                    <i class="fa-solid fa-list-ul"></i> История заказов
                </button>
            </div>
            </div>
        `).join('');
    };

    // Поиск с задержкой (debounce)
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => fetchClients(e.target.value), 400);
    });

    const sortDirBtn = document.getElementById('clients-sort-dir');
    sortSelect.addEventListener('change', (e) => {
        currentSort = e.target.value;
        saveSort();
        applySortAndRender();
    });

    sortDirBtn.addEventListener('click', () => {
        currentOrder = currentOrder === 'asc' ? 'desc' : 'asc';
        saveSort();
        const icon = sortDirBtn.querySelector('i');
        icon.className = `fa-solid ${currentOrder === 'asc' ? 'fa-arrow-up-wide-short' : 'fa-arrow-down-wide-short'}`;
        applySortAndRender();
    });

    window.showClientOrdersModal = (clientId) => {
        const client = allClients.find(c => c.id === clientId);
        if (!client) return;

        const statusLabels = {
            'new': 'Новый',
            'processing': 'В работе',
            'shipped': 'В пути',
            'delivered': 'Доставлен',
            'cancelled': 'Отменен',
            'cart': 'В корзине'
        };

        const old = document.querySelector('.modal-overlay');
        if (old) old.remove();

        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `
            <div class="modal-box" style="max-width: 600px; width: 90%;">
                <div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
                    <h3 style="margin:0;">История заказов: ${client.firstName} ${client.lastName || ''}</h3>
                    <button class="modal-close-btn" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div style="margin-bottom: 20px; font-size: 14px; color: var(--text-secondary); background: var(--bg-main); padding: 12px; border-radius: 8px;">
                        <div style="margin-bottom: 4px;"><i class="fa-regular fa-envelope" style="width:20px;"></i> ${client.email}</div>
                        <div><i class="fa-solid fa-phone" style="width:20px;"></i> ${client.phone || '—'}</div>
                    </div>
                    <div class="orders-list-table" style="max-height: 400px; overflow-y: auto;">
                        <table style="width: 100%; border-collapse: collapse;">
                            <thead>
                                <tr style="text-align: left; border-bottom: 2px solid var(--border-color); font-size: 13px; color: var(--text-muted);">
                                    <th style="padding: 12px 8px;">№</th>
                                    <th style="padding: 12px 8px;">Дата</th>
                                    <th style="padding: 12px 8px;">Сумма</th>
                                    <th style="padding: 12px 8px;">Статус</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${client.ordersList && client.ordersList.length > 0 ? client.ordersList.map(o => `
                                    <tr style="border-bottom: 1px solid var(--border-color); font-size: 14px;">
                                        <td style="padding: 12px 8px;"><b>#${o.id}</b></td>
                                        <td style="padding: 12px 8px;">${new Date(o.createdAt).toLocaleDateString()}</td>
                                        <td style="padding: 12px 8px;">${Number(o.totalAmount).toLocaleString('ru-RU')} ₽</td>
                                        <td style="padding: 12px 8px;">
                                            <span class="badge badge-${o.status}" style="font-size: 11px;">${statusLabels[o.status] || o.status}</span>
                                        </td>
                                    </tr>
                                `).join('') : '<tr><td colspan="4" style="padding: 40px; text-align: center; color: var(--text-muted);">Нет завершенных заказов</td></tr>'}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
    };

    fetchClients();
}
