// ─── Вкладка: Заказы ─────────────────────────────────────────────────────────

// 'ready_for_pickup' — отдельный статус для самовывоза. Бэкенд запрещает его
// для заказов с deliveryType !== 'pickup' (см. OrdersService.updateStatus).
// CSS-класса .badge-ready может не быть в desktop-стилях, поэтому даём inline
// фолбэк-стиль (фиолетовый), который применяется поверх класса.
const statusMap = {
    'new':              { label: 'Новый',          class: 'badge-new' },
    'processing':       { label: 'В обработке',    class: 'badge-processing' },
    'shipped':          { label: 'В пути',         class: 'badge-shipped' },
    'ready_for_pickup': { label: 'Готов к выдаче', class: 'badge-ready', style: 'background:#7c3aed;color:#fff;' },
    'delivered':        { label: 'Доставлен',      class: 'badge-delivered' },
    'cancelled':        { label: 'Отменен',        class: 'badge-cancelled' }
};

function getStatusInfo(status) {
    return statusMap[status] || { label: status, class: 'badge-processing' };
}

// Опции для <select> смены статуса. 'ready_for_pickup' добавляется ТОЛЬКО для
// пикап-заказов — для COURIER/POST доставки этой опции в списке нет.
function renderStatusOptions(order) {
    const isPickup = order.deliveryType === 'pickup';
    const options = [
        { value: 'new',              label: 'Новый' },
        { value: 'processing',       label: 'В обработке' },
        { value: 'shipped',          label: 'В пути' },
        ...(isPickup ? [{ value: 'ready_for_pickup', label: 'Готов к выдаче' }] : []),
        { value: 'delivered',        label: 'Доставлен' },
        { value: 'cancelled',        label: 'Отменен' },
    ];
    return options
        .map(s => `<option value="${s.value}" ${order.status === s.value ? 'selected' : ''}>${s.label}</option>`)
        .join('');
}

function formatDate(dateStr) {
    if (!dateStr) return 'Неизвестно';
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${day}.${month}.${year} ${hours}:${minutes}`;
}

async function renderOrdersTab(container, filterStatus = 'Все заказы', sortBy, sortOrder) {
    if (!sortBy) sortBy = localStorage.getItem('orderSortBy') || 'createdAt';
    if (!sortOrder) sortOrder = localStorage.getItem('orderSortOrder') || 'desc';

    // Сохраняем для навигации
    localStorage.setItem('orderSortBy', sortBy);
    localStorage.setItem('orderSortOrder', sortOrder);

    container.innerHTML = `<div style="padding: 40px; text-align: center; color: #666;">Загрузка заказов...</div>`;

    const token = localStorage.getItem('adminToken');
    try {
        const url = new URL(window.__API_URL__ + '/orders/admin/all');
        if (filterStatus && filterStatus !== 'Все заказы') url.searchParams.append('status', filterStatus);
        url.searchParams.append('sortBy', sortBy);
        url.searchParams.append('sortOrder', sortOrder);

        const response = await fetch(url.toString(), {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) throw new Error('Ошибка загрузки заказов');

        const data = await response.json();
        const orders = Array.isArray(data) ? data : (data.items || data.data || []);

        const ordersHTML = `
            <div class="orders-toolbar">
                <div class="search-box">
                    <i class="fa-solid fa-magnifying-glass"></i>
                    <input type="text" id="order-search" placeholder="Поиск по номеру заказа или клиенту...">
                </div>
                <div style="display: flex; gap: 12px;">
                    <div class="filter-box">
                        <button class="btn-icon-sm" id="order-sort-dir" title="Изменить направление сортировки">
                            <i class="fa-solid ${sortOrder === 'asc' ? 'fa-arrow-up-wide-short' : 'fa-arrow-down-wide-short'}"></i>
                        </button>
                        <select class="filter-select" id="order-sort-select">
                            <option value="id" ${sortBy === 'id' ? 'selected' : ''}>По номеру</option>
                            <option value="createdAt" ${sortBy === 'createdAt' ? 'selected' : ''}>По дате</option>
                            <option value="totalAmount" ${sortBy === 'totalAmount' ? 'selected' : ''}>По сумме</option>
                            <option value="customerName" ${sortBy === 'customerName' ? 'selected' : ''}>По алфавиту</option>
                        </select>
                    </div>
                    <div class="filter-box">
                        <i class="fa-solid fa-filter"></i>
                        <select class="filter-select" id="order-status-filter">
                            <option value="Все заказы" ${filterStatus === 'Все заказы' ? 'selected' : ''}>Все статусы</option>
                            <option value="new" ${filterStatus === 'new' ? 'selected' : ''}>Новый</option>
                            <option value="processing" ${filterStatus === 'processing' ? 'selected' : ''}>В обработке</option>
                            <option value="shipped" ${filterStatus === 'shipped' ? 'selected' : ''}>В пути</option>
                            <option value="ready_for_pickup" ${filterStatus === 'ready_for_pickup' ? 'selected' : ''}>Готов к выдаче</option>
                            <option value="delivered" ${filterStatus === 'delivered' ? 'selected' : ''}>Доставлен</option>
                            <option value="cancelled" ${filterStatus === 'cancelled' ? 'selected' : ''}>Отменен</option>
                        </select>
                    </div>
                </div>
            </div>

            <div class="orders-list">
                ${orders.length > 0 ? orders.map(order => {
                    const statusInfo = getStatusInfo(order.status);
                    let clientName = 'Неизвестный клиент';
                    if (order.user) {
                        const fname = order.user.firstName || '';
                        const lname = order.user.lastName || '';
                        clientName = `${fname} ${lname}`.trim() || clientName;
                    } else if (order.userId) {
                        clientName = `ID пользователя: ${order.userId}`;
                    }

                    let paymentType = 'Онлайн';
                    if (order.paymentOnDelivery === 'cash') paymentType = 'Наличные';
                    else if (order.paymentOnDelivery === 'card') paymentType = 'Карта курьеру';
                    else if (order.paymentOnDelivery === 'sbp') paymentType = 'СБП';

                    const amount = Number(order.totalAmount || 0).toLocaleString('ru-RU');

                    return `
                        <div class="order-card">
                            <div class="order-main-info">
                                <div class="order-header">
                                    <span class="order-number">#${order.id}</span>
                                    <span class="badge ${statusInfo.class}" style="${statusInfo.style || ''}">${statusInfo.label}</span>
                                </div>
                                <div class="order-client">Клиент: ${clientName}</div>
                                <div class="order-date">Дата: ${formatDate(order.createdAt)}</div>
                            </div>
                            <div class="order-amount-info">
                                <div class="order-sum">Сумма: ${amount} ₽</div>
                                <div class="order-payment">Оплата: ${paymentType}</div>
                            </div>
                            <div class="order-actions">
                                <div class="status-dropdown">
                                    <select class="status-select" data-order-id="${order.id}">
                                        ${renderStatusOptions(order)}
                                    </select>
                                </div>
                                <button class="btn-icon" onclick="showOrderItemsModal(${order.id})"><i class="fa-regular fa-eye"></i></button>
                            </div>
                        </div>
                    `;
                }).join('') : '<div style="padding: 20px; text-align: center; color: #666;">Заказов пока нет</div>'}
            </div>
        `;

        container.innerHTML = ordersHTML;

        const statusFilter = container.querySelector('#order-status-filter');
        const sortSelect = container.querySelector('#order-sort-select');
        const sortDirBtn = container.querySelector('#order-sort-dir');

        const updateList = () => {
            renderOrdersTab(container, statusFilter.value, sortSelect.value, sortOrder);
        };

        statusFilter.addEventListener('change', updateList);
        sortSelect.addEventListener('change', updateList);
        sortDirBtn.addEventListener('click', () => {
            const newOrder = sortOrder === 'asc' ? 'desc' : 'asc';
            renderOrdersTab(container, statusFilter.value, sortSelect.value, newOrder);
        });

        const searchInput = container.querySelector('#order-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                const query = e.target.value.toLowerCase();
                const cards = container.querySelectorAll('.order-card');
                cards.forEach(card => {
                    const number = card.querySelector('.order-number')?.textContent.toLowerCase() || '';
                    const client = card.querySelector('.order-client')?.textContent.toLowerCase() || '';
                    card.style.display = (number.includes(query) || client.includes(query)) ? '' : 'none';
                });
            });
        }

        const selects = container.querySelectorAll('.status-select');
        selects.forEach(select => {
            select.addEventListener('change', async (e) => {
                const orderId = e.target.getAttribute('data-order-id');
                const newStatus = e.target.value;
                const prevValue = e.target.getAttribute('data-prev-value') || [...e.target.options].find(o => o.defaultSelected)?.value;

                try {
                    const token = localStorage.getItem('adminToken');
                    const res = await fetch(`${window.__API_URL__}/orders/${orderId}/status`, {
                        method: 'PATCH',
                        headers: {
                            'Authorization': `Bearer ${token}`,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({ status: newStatus })
                    });

                    if (!res.ok) {
                        const errData = await res.json().catch(() => ({}));
                        throw new Error(errData.message || 'Ошибка обновления статуса');
                    }

                    container.innerHTML = `<div style="padding: 40px; text-align: center; color: #666;">Обновление списка...</div>`;
                    renderOrdersTab(container, statusFilter.value, sortSelect.value, sortOrder);
                    showToast(`Статус заказа #${orderId} изменен`, 'success');

                } catch (err) {
                    console.error(err);
                    showToast(`Не удалось изменить статус: ${err.message}`, 'error');
                    e.target.value = prevValue;
                }
            });
            select.addEventListener('focus', function () {
                this.setAttribute('data-prev-value', this.value);
            });
        });

    } catch (error) {
        console.error(error);
        container.innerHTML = `<div style="padding: 40px; text-align: center; color: #e53e3e;">Не удалось загрузить таблицу заказов</div>`;
    }
}

async function showOrderItemsModal(orderId) {
    const old = document.querySelector('.modal-overlay');
    if (old) old.remove();

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';

    overlay.innerHTML = `
        <div class="modal-box modal-box-scroll">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
                <h3 style="margin:0;">Заказ #${orderId}</h3>
                <button id="modal-close" class="modal-close-btn"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div id="modal-items-content">Загрузка состава заказа...</div>
        </div>
    `;

    document.body.appendChild(overlay);


    document.getElementById('modal-close').addEventListener('click', () => overlay.remove());

    const token = localStorage.getItem('adminToken');
    try {
        const res = await fetch(`${window.__API_URL__}/orders/admin/${orderId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) throw new Error('Ошибка загрузки данных заказа');

        const orderData = await res.json();
        const items = orderData.items || [];

        if (items.length === 0) {
            document.getElementById('modal-items-content').innerHTML = 'Пусто';
            return;
        }

        const itemsHTML = items.map(item => `
            <div style="display:flex; gap:12px; margin-bottom:16px; border-bottom:1px solid var(--border-color); padding-bottom:12px;">
                <div style="width:60px; height:60px; border-radius:8px; background:var(--bg-main); flex-shrink:0;">
                    ${item.product?.imageUrl ? `<img src="${item.product.imageUrl}" style="width:100%; height:100%; object-fit:contain;" />` : ''}
                </div>
                <div style="flex:1;">
                    <div style="font-weight:600; font-size:14px; color:var(--text-primary);">${item.product?.name || `Товар #${item.productId}`}</div>
                    <div style="font-size:13px; color:var(--text-muted);">Шт: ${item.quantity} × ${Number(item.priceAtMoment).toLocaleString('ru-RU')} ₽</div>
                </div>
                <div style="font-weight:700; color:var(--text-primary);">${(item.quantity * Number(item.priceAtMoment)).toLocaleString('ru-RU')} ₽</div>
            </div>
        `).join('');

        let paymentType = 'Онлайн';
        if (orderData.paymentOnDelivery === 'cash') paymentType = 'Наличные';
        else if (orderData.paymentOnDelivery === 'card') paymentType = 'Карта курьеру';
        else if (orderData.paymentOnDelivery === 'sbp') paymentType = 'СБП';

        const pickupCodeHTML = orderData.pickupCode 
            ? `<div style="margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--border-color);"><b>Код выдачи (POS):</b> <span style="font-family: monospace; font-size: 16px; font-weight: bold; letter-spacing: 1px; color: var(--accent-color);">${orderData.pickupCode}</span></div>` 
            : '';

        document.getElementById('modal-items-content').innerHTML = `
            <div style="margin-bottom: 20px; padding: 16px; background: var(--bg-main); border-radius: 8px; border: 1px solid var(--border-color); font-size: 14px;">
                <div style="margin-bottom: 8px;"><b>Адрес доставки:</b> ${orderData.deliveryAddress || 'Не указан (Самовывоз)'}</div>
                <div><b>Способ оплаты:</b> ${paymentType}</div>
                ${pickupCodeHTML}
            </div>
            ${itemsHTML}
            <div style="margin-top:16px; font-weight:700; text-align:right; font-size: 18px; color: var(--text-primary);">
                Итого к оплате: ${Number(orderData.totalAmount).toLocaleString('ru-RU')} ₽
            </div>
        `;
    } catch (err) {
        document.getElementById('modal-items-content').innerHTML = `<span style="color:#dc2626;">${err.message}</span>`;
    }
}
