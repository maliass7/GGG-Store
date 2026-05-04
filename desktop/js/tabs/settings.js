// ─── Вкладка: Настройки ───────────────────────────────────────────────────────

let currentSettingsTab = 'application'; // Вкладка по умолчанию
let systemSettings = {}; // Хранилище всех настроек из БД

async function renderSettingsTab(container) {
    const isAdmin = window.currentUser && (window.currentUser.roleId === 1 || (window.currentUser.role && window.currentUser.role.name === 'admin'));
    
    updateHeader('Настройки системы', 'Настройка параметров приложения и профиля');
    
    // Определяем список доступных вкладок
    const allTabs = [
        { id: 'payments', icon: 'fa-credit-card', title: 'Платёжные системы', adminOnly: true },
        { id: 'delivery', icon: 'fa-truck', title: 'Доставка', adminOnly: true },
        { id: 'integrations', icon: 'fa-layer-group', title: 'Интеграции', adminOnly: true },
        { id: 'application', icon: 'fa-laptop-code', title: 'Приложение', adminOnly: false },
        { id: 'account', icon: 'fa-user-gear', title: 'Аккаунт', adminOnly: false }
    ];

    const availableTabs = allTabs.filter(tab => !tab.adminOnly || isAdmin);

    // 1. Инициализация структуры
    container.innerHTML = `
        <div class="settings-container">
            <div class="settings-tabs-nav">
                ${availableTabs.map(tab => `
                    <button class="s-tab-btn ${currentSettingsTab === tab.id ? 'active' : ''}" data-tab="${tab.id}">
                        <i class="fa-solid ${tab.icon}"></i> ${tab.title}
                    </button>
                `).join('')}
            </div>
            <div id="settings-content-pane" class="settings-content-pane">
                <div class="loading-spinner">Загрузка...</div>
            </div>
        </div>
    `;

    // Если текущая вкладка недоступна (например, переключились с админа на сотрудника), сбрасываем на 'application'
    if (!availableTabs.find(t => t.id === currentSettingsTab)) {
        currentSettingsTab = 'application';
        const firstBtn = container.querySelector('.s-tab-btn');
        if (firstBtn) firstBtn.classList.add('active');
    }

    // 2. Навешиваем события на табы
    const tabs = container.querySelectorAll('.s-tab-btn');
    tabs.forEach(btn => {
        btn.addEventListener('click', () => {
            tabs.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentSettingsTab = btn.dataset.tab;
            renderSelectedSettingsTab();
        });
    });

    // 3. Загружаем данные (только для админа, т.к. сотруднику эти API недоступны)
    if (isAdmin) {
        await loadAllSettings();
    }
    renderSelectedSettingsTab();
}

async function loadAllSettings() {
    const token = localStorage.getItem('adminToken');
    try {
        const res = await fetch(window.__API_URL__ + '/admin/settings', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            systemSettings = await res.json();
        }
    } catch (e) {
        console.error('Ошибка загрузки настроек:', e);
    }
}

function renderSelectedSettingsTab() {
    const pane = document.getElementById('settings-content-pane');
    if (!pane) return;

    switch (currentSettingsTab) {
        case 'payments':     renderPaymentsSettings(pane);   break;
        case 'delivery':     renderDeliverySettings(pane);   break;
        case 'integrations': renderIntegrationsSettings(pane); break;
        case 'application':  renderApplicationSettings(pane); break;
        case 'account':      renderAccountSettings(pane);     break;
    }
}

// ─── Под-вкладки ─────────────────────────────────────────────────────────────

function renderPaymentsSettings(pane) {
    const s = systemSettings.payments || {};
    pane.innerHTML = `
        <div class="settings-section">
            <div class="settings-card">
                <div class="s-card-header">
                    <div class="s-card-title">Stripe</div>
                    <div class="s-card-status ${s.stripeEnabled === 'true' ? 'active' : ''}">
                        ${s.stripeEnabled === 'true' ? 'Подключено' : 'Отключено'}
                    </div>
                    <label class="switch">
                        <input type="checkbox" id="set-stripe-toggle" ${s.stripeEnabled === 'true' ? 'checked' : ''}>
                        <span class="slider round"></span>
                    </label>
                </div>
                <p class="s-card-desc">Приём платежей картами онлайн</p>
                <div class="modal-field mt-16">
                    <label>API Key</label>
                    <input type="password" id="set-stripe-key" value="${s.stripeApiKey || ''}" placeholder="••••••••••••••••">
                </div>
            </div>

            <div class="settings-card">
                <div class="s-card-header">
                    <div class="s-card-title">PayPal</div>
                    <div class="s-card-status ${s.paypalEnabled === 'true' ? 'active' : ''}">
                        ${s.paypalEnabled === 'true' ? 'Подключено' : 'Отключено'}
                    </div>
                    <label class="switch">
                        <input type="checkbox" id="set-paypal-toggle" ${s.paypalEnabled === 'true' ? 'checked' : ''}>
                        <span class="slider round"></span>
                    </label>
                </div>
                <p class="s-card-desc">Приём платежей через PayPal</p>
                <div class="modal-field mt-16">
                    <label>Client ID</label>
                    <input type="text" id="set-paypal-id" value="${s.paypalClientId || ''}" placeholder="Введите Client ID">
                </div>
            </div>

            <button class="btn-primary w-100 mt-24" onclick="saveSettingsCategory('payments')">Сохранить настройки платежей</button>
        </div>
    `;
}

function renderDeliverySettings(pane) {
    const s = systemSettings.delivery || {};
    pane.innerHTML = `
        <div class="settings-section">
            <div class="settings-card">
                <div class="s-card-header">
                    <div class="s-card-title">СДЭК</div>
                    <div class="s-card-status ${s.sdekEnabled === 'true' ? 'active' : ''}">
                        ${s.sdekEnabled === 'true' ? 'Подключено' : 'Отключено'}
                    </div>
                    <label class="switch">
                        <input type="checkbox" id="set-sdek-toggle" ${s.sdekEnabled === 'true' ? 'checked' : ''}>
                        <span class="slider round"></span>
                    </label>
                </div>
                <div class="modal-field mt-16">
                    <label>API Token</label>
                    <input type="password" id="set-sdek-token" value="${s.sdekApiToken || ''}" placeholder="••••••••••••••••">
                </div>
            </div>
            
            <div class="settings-card">
                <div class="s-card-header">
                    <div class="s-card-title">Самовывоз</div>
                    <div class="s-card-status ${s.pickupEnabled === 'true' ? 'active' : ''}">
                        ${s.pickupEnabled === 'true' ? 'Подключено' : 'Отключено'}
                    </div>
                    <label class="switch">
                        <input type="checkbox" id="set-pickup-toggle" ${s.pickupEnabled === 'true' ? 'checked' : ''}>
                        <span class="slider round"></span>
                    </label>
                </div>
            </div>

            <button class="btn-primary w-100 mt-24" onclick="saveSettingsCategory('delivery')">Сохранить настройки доставки</button>
        </div>
    `;
}

function renderIntegrationsSettings(pane) {
    const s = systemSettings.integrations || {};
    pane.innerHTML = `
        <div class="settings-section">
            <div class="settings-card">
                <div class="s-card-header">
                    <div class="s-card-title">Bitrix24</div>
                    <label class="switch">
                        <input type="checkbox" id="set-bx-toggle" ${s.bitrix24Enabled === 'true' ? 'checked' : ''}>
                        <span class="slider round"></span>
                    </label>
                </div>
                <div class="modal-field mt-16">
                    <label>Webhook / API Token</label>
                    <input type="password" id="set-bx-token" value="${s.bitrix24ApiToken || ''}">
                </div>
            </div>
            <button class="btn-primary w-100 mt-24" onclick="saveSettingsCategory('integrations')">Сохранить настройки интеграций</button>
        </div>
    `;
}


function renderApplicationSettings(pane) {
    const isDark = document.body.classList.contains('dark-theme');
    pane.innerHTML = `
        <div class="settings-section">
            <div class="settings-card">
                <h3 style="margin-bottom:16px;">Внешний вид</h3>
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <div>
                        <div style="font-weight:600;">Темная тема</div>
                        <div style="font-size:12px; color:var(--text-secondary);">Переключить интерфейс в темный режим</div>
                    </div>
                    <label class="switch">
                        <input type="checkbox" id="theme-toggle" ${isDark ? 'checked' : ''}>
                        <span class="slider round"></span>
                    </label>
                </div>
            </div>
        </div>
    `;

    document.getElementById('theme-toggle').addEventListener('change', (e) => {
        if (e.target.checked) {
            document.body.classList.add('dark-theme');
            localStorage.setItem('theme', 'dark');
        } else {
            document.body.classList.remove('dark-theme');
            localStorage.setItem('theme', 'light');
        }
        if (window.applyChartDefaults) window.applyChartDefaults();
    });
}

async function renderAccountSettings(pane) {
    const user = window.currentUser || {};
    const isAdmin = user.role && user.role.name === 'admin';

    pane.innerHTML = `
        <div class="settings-section">
            <div class="settings-card">
                <h3 style="margin-bottom:20px;">Информация профиля</h3>
                <div style="display:flex; gap:16px; margin-bottom:16px;">
                    <div class="modal-field" style="flex:1;">
                        <label>Имя</label>
                        <input type="text" id="acc-fname" value="${user.firstName || ''}">
                    </div>
                    <div class="modal-field" style="flex:1;">
                        <label>Фамилия</label>
                        <input type="text" id="acc-lname" value="${user.lastName || ''}">
                    </div>
                </div>
                <div style="display:flex; gap:16px; margin-bottom:16px;">
                    <div class="modal-field" style="flex:1;">
                        <label>Email</label>
                        <input type="email" id="acc-email" value="${user.email || ''}">
                    </div>
                    <div class="modal-field" style="flex:1;">
                        <label>Логин (Username)</label>
                        <input type="text" id="acc-username" value="${user.username || ''}">
                    </div>
                </div>
                <div class="modal-field mb-16">
                    <label>Телефон</label>
                    <input type="text" id="acc-phone" value="${user.phone || ''}">
                </div>
                <div class="modal-field">
                    <label>Новый пароль (оставьте пустым чтобы сохранить текущий)</label>
                    <input type="password" id="acc-pass" placeholder="••••••••">
                </div>
            </div>
            <div id="acc-error" style="color:#ef4444; font-size:13px; margin-top:12px; display:none;"></div>
            <button class="btn-primary w-100 mt-24" id="btn-save-account">Сохранить изменения аккаунта</button>

            ${isAdmin ? `
            <div class="settings-card" style="margin-top:24px; border:1px solid rgba(234,179,8,0.3); background:rgba(234,179,8,0.05);">
                <div style="display:flex; align-items:center; gap:12px; margin-bottom:12px;">
                    <div style="width:36px;height:36px;border-radius:50%;background:rgba(234,179,8,0.15);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                        <i class="fa-solid fa-user-minus" style="color:#eab308;font-size:14px;"></i>
                    </div>
                    <div>
                        <div style="font-weight:600;font-size:14px;">Отказаться от прав администратора</div>
                        <div style="font-size:12px;color:var(--text-secondary);">Ваши права изменятся на «сотрудник» со всеми доступами</div>
                    </div>
                </div>
                <button class="btn-outline-warning w-100" id="btn-demote-admin" style="border-color:rgba(234,179,8,0.4);color:#eab308;">
                    <i class="fa-solid fa-shield-xmark" style="margin-right:8px;"></i>Отказаться от прав администратора
                </button>
            </div>
            ` : ''}

            <div class="settings-card" style="margin-top:24px; border:1px solid rgba(239,68,68,0.3); background:rgba(239,68,68,0.05);">
                <div style="display:flex; align-items:center; gap:12px; margin-bottom:12px;">
                    <div style="width:36px;height:36px;border-radius:50%;background:rgba(239,68,68,0.15);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                        <i class="fa-solid fa-triangle-exclamation" style="color:#ef4444;font-size:14px;"></i>
                    </div>
                    <div>
                        <div style="font-weight:600;font-size:14px;color:#ef4444;">Опасная зона</div>
                        <div style="font-size:12px;color:var(--text-secondary);">Это действие необратимо и приведёт к потере всех данных</div>
                    </div>
                </div>
                <button class="btn-danger-outline w-100" id="btn-delete-account" style="border:1px solid rgba(239,68,68,0.5);color:#ef4444;background:transparent;padding:10px;border-radius:8px;cursor:pointer;font-weight:600;transition:all 0.2s;">
                    <i class="fa-solid fa-trash" style="margin-right:8px;"></i>Удалить аккаунт
                </button>
            </div>
        </div>

        <!-- Модальное окно: Подтверждение удаления аккаунта -->
        <div id="modal-delete-account" style="display:none;position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.6);backdrop-filter:blur(4px);align-items:center;justify-content:center;">
            <div style="background:var(--bg-card);border-radius:16px;padding:32px;max-width:440px;width:90%;box-shadow:0 20px 60px rgba(0,0,0,0.4);border:1px solid rgba(239,68,68,0.2);animation:modalAppear 0.2s ease;">
                <div style="display:flex;align-items:center;gap:14px;margin-bottom:20px;">
                    <div style="width:48px;height:48px;border-radius:50%;background:rgba(239,68,68,0.15);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                        <i class="fa-solid fa-trash" style="color:#ef4444;font-size:20px;"></i>
                    </div>
                    <div>
                        <div style="font-weight:700;font-size:18px;">Удалить аккаунт?</div>
                        <div style="font-size:13px;color:var(--text-secondary);">Это действие нельзя отменить</div>
                    </div>
                </div>
                <p style="color:var(--text-secondary);font-size:14px;margin-bottom:20px;line-height:1.6;">
                    Будут безвозвратно удалены: ваш профиль, сохранённые адреса, карты и все связанные данные. 
                    Убедитесь, что вы хотите продолжить.
                </p>
                <div style="display:flex;gap:12px;">
                    <button id="btn-cancel-delete" style="flex:1;padding:12px;border-radius:8px;border:1px solid var(--border);background:transparent;cursor:pointer;font-weight:600;color:var(--text-primary);transition:all 0.2s;">
                        Отмена
                    </button>
                    <button id="btn-confirm-delete" style="flex:1;padding:12px;border-radius:8px;border:none;background:#ef4444;color:#fff;cursor:pointer;font-weight:600;transition:all 0.2s;">
                        <i class="fa-solid fa-trash" style="margin-right:6px;"></i>Да, удалить
                    </button>
                </div>
            </div>
        </div>

        <!-- Модальное окно: Подтверждение отказа от прав -->
        ${isAdmin ? `
        <div id="modal-demote-admin" style="display:none;position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.6);backdrop-filter:blur(4px);align-items:center;justify-content:center;">
            <div style="background:var(--bg-card);border-radius:16px;padding:32px;max-width:440px;width:90%;box-shadow:0 20px 60px rgba(0,0,0,0.4);border:1px solid rgba(234,179,8,0.2);animation:modalAppear 0.2s ease;">
                <div style="display:flex;align-items:center;gap:14px;margin-bottom:20px;">
                    <div style="width:48px;height:48px;border-radius:50%;background:rgba(234,179,8,0.15);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                        <i class="fa-solid fa-shield-xmark" style="color:#eab308;font-size:20px;"></i>
                    </div>
                    <div>
                        <div style="font-weight:700;font-size:18px;">Отказаться от прав?</div>
                        <div style="font-size:13px;color:var(--text-secondary);">Вы станете сотрудником со всеми доступами</div>
                    </div>
                </div>
                <p style="color:var(--text-secondary);font-size:14px;margin-bottom:20px;line-height:1.6;">
                    После подтверждения ваша роль изменится на <strong>«Сотрудник»</strong>, но все галочки доступа к разделам останутся активными.
                    Это действие можно будет отменить через управление сотрудниками.
                </p>
                <div style="display:flex;gap:12px;">
                    <button id="btn-cancel-demote" style="flex:1;padding:12px;border-radius:8px;border:1px solid var(--border);background:transparent;cursor:pointer;font-weight:600;color:var(--text-primary);transition:all 0.2s;">
                        Отмена
                    </button>
                    <button id="btn-confirm-demote" style="flex:1;padding:12px;border-radius:8px;border:none;background:#eab308;color:#000;cursor:pointer;font-weight:600;transition:all 0.2s;">
                        <i class="fa-solid fa-shield-xmark" style="margin-right:6px;"></i>Подтвердить
                    </button>
                </div>
            </div>
        </div>
        ` : ''}
    `;

    // ── Сохранение профиля ────────────────────────────────────────────────────
    document.getElementById('btn-save-account').addEventListener('click', async () => {
        const btn = document.getElementById('btn-save-account');
        const err = document.getElementById('acc-error');
        err.style.display = 'none';
        btn.disabled = true;
        btn.textContent = 'Сохранение...';

        const data = {
            firstName: document.getElementById('acc-fname').value,
            lastName: document.getElementById('acc-lname').value,
            email: document.getElementById('acc-email').value,
            username: document.getElementById('acc-username').value,
            phone: document.getElementById('acc-phone').value,
        };

        const pass = document.getElementById('acc-pass').value;
        if (pass) data.password = pass;

        try {
            const token = localStorage.getItem('adminToken');
            const res = await fetch(window.__API_URL__ + '/users/me', {
                method: 'PATCH',
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(data)
            });

            if (!res.ok) {
                const e = await res.json();
                throw new Error(e.message || 'Ошибка обновления');
            }

            const updatedUser = await res.json();
            window.currentUser = { ...window.currentUser, ...updatedUser };
            showToast('Профиль успешно обновлен!', 'success');
            setTimeout(() => location.reload(), 1500); 
        } catch (e) {
            err.textContent = e.message;
            err.style.display = 'block';
        } finally {
            btn.disabled = false;
            btn.textContent = 'Сохранить изменения аккаунта';
        }
    });

    // ── Удаление аккаунта ─────────────────────────────────────────────────────
    const modalDelete = document.getElementById('modal-delete-account');

    document.getElementById('btn-delete-account').addEventListener('click', () => {
        modalDelete.style.display = 'flex';
    });

    document.getElementById('btn-cancel-delete').addEventListener('click', () => {
        modalDelete.style.display = 'none';
    });

    modalDelete.addEventListener('click', (e) => {
        if (e.target === modalDelete) modalDelete.style.display = 'none';
    });

    document.getElementById('btn-confirm-delete').addEventListener('click', async () => {
        const btn = document.getElementById('btn-confirm-delete');
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="margin-right:6px;"></i>Удаление...';

        try {
            const token = localStorage.getItem('adminToken');
            const res = await fetch(window.__API_URL__ + '/users/me', {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!res.ok) {
                const e = await res.json();
                throw new Error(e.message || 'Ошибка удаления');
            }

            showToast('Аккаунт успешно удалён', 'success');
            setTimeout(() => {
                localStorage.removeItem('adminToken');
                window.location.href = 'login.html';
            }, 1500);
        } catch (e) {
            modalDelete.style.display = 'none';
            showToast(e.message, 'error');
            btn.disabled = false;
            btn.innerHTML = '<i class="fa-solid fa-trash" style="margin-right:6px;"></i>Да, удалить';
        }
    });

    // ── Отказ от прав администратора ─────────────────────────────────────────
    if (isAdmin) {
        const modalDemote = document.getElementById('modal-demote-admin');

        document.getElementById('btn-demote-admin').addEventListener('click', () => {
            modalDemote.style.display = 'flex';
        });

        document.getElementById('btn-cancel-demote').addEventListener('click', () => {
            modalDemote.style.display = 'none';
        });

        modalDemote.addEventListener('click', (e) => {
            if (e.target === modalDemote) modalDemote.style.display = 'none';
        });

        document.getElementById('btn-confirm-demote').addEventListener('click', async () => {
            const btn = document.getElementById('btn-confirm-demote');
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="margin-right:6px;"></i>Обработка...';

            try {
                const token = localStorage.getItem('adminToken');
                const res = await fetch(window.__API_URL__ + '/users/me/demote-admin', {
                    method: 'PATCH',
                    headers: { 'Authorization': `Bearer ${token}` }
                });

                if (!res.ok) {
                    const e = await res.json();
                    throw new Error(e.message || 'Ошибка');
                }

                showToast('Права администратора сняты. Перезагрузка...', 'success');
                setTimeout(() => {
                    localStorage.removeItem('adminToken');
                    window.location.href = 'login.html';
                }, 1800);
            } catch (e) {
                modalDemote.style.display = 'none';
                showToast(e.message, 'error');
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-shield-xmark" style="margin-right:6px;"></i>Подтвердить';
            }
        });
    }
}


// ─── Сохранение общих настроек ───────────────────────────────────────────────

window.saveSettingsCategory = async function(category) {
    const data = {};
    const token = localStorage.getItem('adminToken');

    if (category === 'payments') {
        data.stripeEnabled = document.getElementById('set-stripe-toggle').checked ? 'true' : 'false';
        data.stripeApiKey = document.getElementById('set-stripe-key').value;
        data.paypalEnabled = document.getElementById('set-paypal-toggle').checked ? 'true' : 'false';
        data.paypalClientId = document.getElementById('set-paypal-id').value;
    } else if (category === 'delivery') {
        data.sdekEnabled = document.getElementById('set-sdek-toggle').checked ? 'true' : 'false';
        data.sdekApiToken = document.getElementById('set-sdek-token').value;
        data.pickupEnabled = document.getElementById('set-pickup-toggle').checked ? 'true' : 'false';
    } else if (category === 'integrations') {
        data.bitrix24Enabled = document.getElementById('set-bx-toggle').checked ? 'true' : 'false';
        data.bitrix24ApiToken = document.getElementById('set-bx-token').value;

    }

    try {
        const res = await fetch(`${window.__API_URL__}/admin/settings/${category}`, {
            method: 'PATCH',
            headers: { 
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                category: category,
                values: data
            })
        });

        if (res.ok) {
            const updatedCategory = await res.json();
            systemSettings[category] = updatedCategory;
            showToast('Настройки успешно сохранены!', 'success');
            renderSelectedSettingsTab();
        }
    } catch (e) {
        showToast('Ошибка при сохранении настроек', 'error');
    }
}
