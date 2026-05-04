// ─── Вкладка: Поддержка (Support Tickets) ──────────────────────────────────────

async function renderSupportTab(container) {
    updateHeader('Поддержка', 'Управление обращениями клиентов через систему тикетов', '');

    const token = localStorage.getItem('adminToken');

    container.innerHTML = `
        <div class="orders-toolbar support-toolbar">
            <div class="tab-pills" id="support-pills">
                <button class="pill active" data-view="queue"><i class="fa-solid fa-list-check"></i> Очередь (Новые)</button>
                <button class="pill" data-view="my"><i class="fa-solid fa-user-clock"></i> Мои тикеты</button>
                <button class="pill" data-view="all"><i class="fa-solid fa-archive"></i> Все (Архив)</button>
            </div>
        </div>
        <div id="support-content" class="support-grid">
            <div style="padding: 40px; text-align: center; color: var(--text-muted);">
                <i class="fa-solid fa-circle-notch fa-spin"></i> Загрузка тикетов...
            </div>
        </div>
    `;

    const supportContent = document.getElementById('support-content');
    const pills = document.querySelectorAll('#support-pills .pill');

    let currentView = 'queue';

    const loadTickets = async () => {
        let url = window.__API_URL__ + '/support/staff/queue';
        if (currentView === 'my') url = window.__API_URL__ + '/support/staff/my-tickets';
        if (currentView === 'all') url = window.__API_URL__ + '/support/staff/all';

        try {
            const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
            if (!res.ok) {
                const message = res.status === 403 ? 'Доступ запрещен (Role Error)' : 
                                res.status === 401 ? 'Требуется вход (Auth Error)' : 
                                `Ошибка ${res.status}`;
                throw new Error(message);
            }
            const tickets = await res.json();
            renderTicketsList(tickets);
        } catch (e) {
            supportContent.innerHTML = `<div class="alert-error">
                <i class="fa-solid fa-triangle-exclamation"></i> 
                ${e.message || 'Ошибка при загрузке очереди тикетов'}
            </div>`;
        }
    };

    const renderTicketsList = (tickets) => {
        if (tickets.length === 0) {
            supportContent.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 60px; color: var(--text-muted);">
                <i class="fa-solid fa-inbox" style="font-size: 40px; margin-bottom: 16px; opacity: 0.3;"></i>
                <p>${currentView === 'queue' ? 'Новых обращений нет' : 'Список пуст'}</p>
            </div>`;
            return;
        }

        supportContent.innerHTML = tickets.map(t => `
            <div class="client-card ticket-card">
                <div class="client-header">
                    <div class="client-avatar"><i class="fa-solid fa-headset"></i></div>
                    <div class="client-name-box">
                        <span class="client-name">${t.subject}</span>
                        <span class="badge-${t.status}">${t.status === 'open' ? 'Ожидает' : (t.status === 'claimed' ? 'В работе' : 'Закрыт')}</span>
                    </div>
                </div>
                <div class="client-details">
                    <div style="font-size: 13px; color: var(--text-secondary);">
                        <i class="fa-regular fa-user"></i> Клиент: <b>${t.client?.publicName || t.client?.email || 'Гость'}</b>
                    </div>
                    <div style="font-size: 12px; color: var(--text-muted);">
                        <i class="fa-regular fa-clock"></i> Создан: ${new Date(t.createdAt).toLocaleString()}
                    </div>
                </div>
                <div class="card-actions-row">
                    ${t.status === 'open' ? `
                        <button class="btn-primary-sm" onclick="claimTicket(${t.id})">
                            <i class="fa-solid fa-hand-holding-hand"></i> Принять
                        </button>
                    ` : `
                        <button class="${t.status === 'closed' ? 'btn-view' : 'btn-messages'}" onclick="showTicketChat(${t.id}, '${t.subject.replace(/'/g, "\\'")}', '${t.status}')">
                            <i class="fa-regular fa-message"></i> ${t.status === 'closed' ? 'Просмотр' : 'Ответить'}
                        </button>
                        ${t.status === 'claimed' ? `
                            <button class="btn-danger-sm" onclick="closeTicket(${t.id})">
                                <i class="fa-solid fa-circle-xmark"></i> Закрыть
                            </button>
                        ` : ''}
                    `}
                </div>
            </div>
        `).join('');
    };

    pills.forEach(pill => {
        pill.addEventListener('click', () => {
            pills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            currentView = pill.dataset.view;
            loadTickets();
        });
    });

    // Глобальные функции для работы с тикетами
    window.claimTicket = async (id) => {
        try {
            const res = await fetch(`${window.__API_URL__}/support/staff/tickets/${id}/claim`, {
                method: 'PATCH',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                showToast('Тикет принят в работу');
                loadTickets();
            }
        } catch (e) { showToast('Ошибка при взятии тикета', 'error'); }
    };

    window.closeTicket = (id) => {
        showConfirm('Закрытие обращения', 'Вы уверены, что хотите закрыть это обращение? Оно будет перемещено в архив.', async () => {
            try {
                const res = await fetch(`${window.__API_URL__}/support/staff/tickets/${id}/close`, {
                    method: 'PATCH',
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    showToast('Обращение закрыто');
                    loadTickets();
                }
            } catch (e) { showToast('Ошибка при закрытии', 'error'); }
        });
    };

    window.showTicketChat = (ticketId, subject, status) => {
        const old = document.querySelector('.modal-overlay');
        if (old) old.remove();

        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `
            <div class="modal-box chat-modal-box">
                <div class="chat-header">
                    <div class="chat-title">Обращение #${ticketId}: ${subject}</div>
                    <button class="chat-close" id="chat-close"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <div class="chat-messages" id="ticket-chat-container">
                    <div style="padding: 20px; text-align: center; color: #999;">Загрузка сообщений...</div>
                </div>
                ${status !== 'closed' ? `
                    <div class="chat-input-bar">
                        <input type="text" placeholder="Введите ответ..." id="ticket-chat-input" autocomplete="off">
                        <button id="ticket-chat-send"><i class="fa-solid fa-paper-plane"></i></button>
                    </div>
                ` : `
                    <div style="padding: 16px; text-align: center; color: var(--text-muted); background: var(--bg-main); font-size: 13px; font-style: italic; border-top: 1px solid var(--border-color);">
                        Обращение закрыто. Вы можете только просматривать историю сообщений.
                    </div>
                `}
            </div>
        `;
        document.body.appendChild(overlay);

        const msgsContainer = document.getElementById('ticket-chat-container');
        const input = document.getElementById('ticket-chat-input');
        const sendBtn = document.getElementById('ticket-chat-send');

        const loadMessages = async () => {
            try {
                const res = await fetch(`${window.__API_URL__}/support/tickets/${ticketId}/messages`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    const messages = await res.json();
                    const currentUserId = window.currentUser?.id;
                    const html = messages.map(msg => {
                        const isSent = msg.user?.id === currentUserId;
                        const time = new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                        return `
                            <div class="chat-bubble ${isSent ? 'sent' : 'received'}">
                                <div style="font-size: 11px; opacity: 0.7; margin-bottom: 2px;">${msg.user?.publicName || 'Клиент'}</div>
                                ${msg.text}
                                <span style="display: block; font-size: 10px; opacity: 0.6; margin-top: 4px; text-align: right;">${time}</span>
                            </div>
                        `;
                    }).join('');

                    if (html !== msgsContainer.innerHTML) {
                        const wasAtBottom = msgsContainer.scrollHeight - msgsContainer.scrollTop <= msgsContainer.clientHeight + 50;
                        msgsContainer.innerHTML = html;
                        if (wasAtBottom) msgsContainer.scrollTop = msgsContainer.scrollHeight;
                    }
                }
            } catch (e) {}
        };

        const sendMessage = async () => {
            const text = input.value.trim();
            if (!text) return;
            try {
                const res = await fetch(`${window.__API_URL__}/support/tickets/${ticketId}/messages`, {
                    method: 'POST',
                    headers: { 
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ text })
                });
                if (res.ok) {
                    input.value = '';
                    loadMessages();
                }
            } catch (e) { showToast('Ошибка отправки', 'error'); }
        };

        loadMessages();
        const interval = setInterval(loadMessages, 4000);

        document.getElementById('chat-close').onclick = () => {
            clearInterval(interval);
            overlay.remove();
        };

        if (status !== 'closed') {
            sendBtn.onclick = sendMessage;
            input.onkeydown = (e) => { if (e.key === 'Enter') sendMessage(); };
        }
    };

    loadTickets();
}
