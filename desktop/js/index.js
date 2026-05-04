// ─── Инициализация и маршрутизация ───────────────────────────────────────────

window.showConfirm = (title, message, onConfirm, confirmText = 'Да, подтвердить', confirmClass = 'btn-primary') => {
    const old = document.querySelector('.modal-overlay.confirm-overlay');
    if (old) old.remove();

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay confirm-overlay';
    overlay.style.zIndex = '10000'; // Выше обычных модалок
    
    overlay.innerHTML = `
        <div class="modal-box shadow-lg" style="width: 400px; text-align: center; padding: 32px;">
            <div style="font-size: 48px; color: ${confirmClass.includes('danger') ? '#ef4444' : '#6366f1'}; margin-bottom: 16px;">
                <i class="fa-solid fa-circle-question"></i>
            </div>
            <h3 style="margin-bottom: 12px; font-size: 20px;">${title}</h3>
            <p style="color: var(--text-secondary); margin-bottom: 24px; line-height: 1.5;">${message}</p>
            <div style="display: flex; gap: 12px; justify-content: center;">
                <button id="confirm-cancel" class="btn-outline" style="padding: 10px 24px;">Отмена</button>
                <button id="confirm-yes" class="${confirmClass === 'btn-primary' ? 'btn-primary' : 'btn-primary ' + confirmClass}" style="padding: 10px 24px;">${confirmText}</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const close = () => overlay.remove();
    document.getElementById('confirm-cancel').onclick = close;
    document.getElementById('confirm-yes').onclick = () => {
        close();
        if (onConfirm) onConfirm();
    };
    
    overlay.onclick = (e) => { if (e.target === overlay) close(); };
};

document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('adminToken');

    if (!token) {
        window.location.href = 'login.html';
        return;
    }

    try {
        const response = await fetch(window.__API_URL__ + '/users/me', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) throw new Error('Токен недействителен или истек');

        const user = await response.json();
        const roleId = user.role ? user.role.id : user.roleId;

        applySavedTheme();
        renderUserProfile(user, roleId);
        renderSidebarMenu(user);

    } catch (error) {
        console.error('Ошибка получения профиля:', error);
        localStorage.removeItem('adminToken');
        window.location.href = 'login.html';
    }

    // Кнопка выхода
    document.getElementById('logout-btn').addEventListener('click', async () => {
        const token = localStorage.getItem('adminToken');
        if (token) {
            try {
                await fetch(window.__API_URL__ + '/auth/logout', {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${token}` }
                });
            } catch {}
        }
        localStorage.removeItem('adminToken');
        window.location.href = 'login.html';
    });

    // Сворачивание сайдбара и умное изменение размера окна
    const sidebarToggleBtn = document.getElementById('sidebar-toggle');
    const sidebar = document.querySelector('.sidebar');
    
    const { ipcRenderer } = require('electron');

    let lastWidth = window.innerWidth;
    let manualExpanded = false;

    const handleAutoCollapse = () => {
        const currentWidth = window.innerWidth;
        
        // Авто-сворачивание только при переходе границы сверху вниз
        if (currentWidth < 1100 && lastWidth >= 1100 && !manualExpanded) {
            sidebar.classList.add('collapsed');
        } 
        // Авто-разворачивание при возвращении на широкий экран
        else if (currentWidth >= 1100 && lastWidth < 1100) {
            sidebar.classList.remove('collapsed');
            manualExpanded = false; // сбрасываем флаг ручного разворота
        }
        
        lastWidth = currentWidth;
    };

    if (sidebarToggleBtn) {
        sidebarToggleBtn.addEventListener('click', () => {
            const willBeExpanded = sidebar.classList.contains('collapsed');
            
            if (willBeExpanded && window.innerWidth < 1100) {
                manualExpanded = true;
            } else if (!willBeExpanded) {
                manualExpanded = false;
            }
            
            sidebar.classList.toggle('collapsed');
        });
    }

    window.addEventListener('resize', handleAutoCollapse);
    // Начальное состояние
    if (window.innerWidth < 1100) sidebar.classList.add('collapsed');
});

function applySavedTheme() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-theme');
    } else {
        document.body.classList.remove('dark-theme');
    }
    applyChartDefaults();
}

window.applyChartDefaults = function() {
    if (!window.Chart) return;
    
    const isDark = document.body.classList.contains('dark-theme');
    const textColor = isDark ? '#94a3b8' : '#64748b';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';

    Chart.defaults.color = textColor;
    Chart.defaults.borderColor = gridColor;
    
    Chart.defaults.plugins.legend.labels.color = textColor;
    
    // Scale defaults
    Chart.defaults.scale.grid.color = gridColor;
    Chart.defaults.scale.ticks.color = textColor;
}

// ─── Профиль пользователя ─────────────────────────────────────────────────────

function renderUserProfile(user, roleId) {
    window.currentUser = user;
    const firstName = user.firstName || 'Пользователь';
    const lastName = user.lastName || '';
    const fullName = `${firstName} ${lastName}`.trim();

    document.getElementById('user-name').textContent = fullName;
    
    // Определяем иконку для аватара в зависимости от роли
    let avatarIcon = '<i class="fa-solid fa-user"></i>';
    const roleName = user.role?.name;
    if (roleName === 'admin') avatarIcon = '<i class="fa-solid fa-user-shield"></i>';
    else if (roleName === 'employee') avatarIcon = '<i class="fa-solid fa-user-tie"></i>';
    
    document.getElementById('user-avatar').innerHTML = avatarIcon;

    // Определяем название роли по имени из объекта role, а не по числовому ID
    let displayRole = 'Пользователь';
    if (roleName === 'admin') displayRole = 'Администратор';
    else if (roleName === 'employee') displayRole = 'Сотрудник';

    document.getElementById('user-role-name').textContent = displayRole;
}


// ─── Конфигурация вкладок ─────────────────────────────────────────────────────

const ALL_TABS = [
    { id: 'dashboard',  title: 'Панель управления',  icon: 'fa-solid fa-border-all',      subtitle: 'Обзор основной статистики',               roles: ['admin', 'employee'] },
    { id: 'employees',  title: 'Сотрудники',          icon: 'fa-solid fa-users-gear',       subtitle: 'Управление персоналом и правами',         roles: ['admin', 'employee'] },
    { id: 'clients',    title: 'Клиенты',             icon: 'fa-solid fa-users',            subtitle: 'База клиентов и история покупок',         roles: ['admin', 'employee'], code: 'clients' },
    { id: 'support',    title: 'Поддержка',           icon: 'fa-solid fa-headset',          subtitle: 'Обработка обращений клиентов',            roles: ['admin', 'employee'], code: 'clients' },
    { id: 'warehouse',  title: 'Склад',               icon: 'fa-solid fa-box',              subtitle: 'Управление запасами и поступлениями',     roles: ['admin', 'employee'], code: 'warehouse' },
    { id: 'products',   title: 'Управление товарами', icon: 'fa-solid fa-pen-to-square',    subtitle: 'Каталог, цены и характеристики',          roles: ['admin', 'employee'], code: 'products' },
    { id: 'orders',     title: 'Заказы',              icon: 'fa-solid fa-cart-shopping',    subtitle: 'Просмотр и обработка заказов клиентов',   roles: ['admin', 'employee'], code: 'orders' },
    { id: 'pos',        title: 'Касса (POS)',        icon: 'fa-solid fa-cash-register',    subtitle: 'Выдача заказов и прием оплаты',          roles: ['admin', 'employee'], code: 'orders' },
    { id: 'analytics',  title: 'Аналитика',              icon: 'fa-solid fa-chart-pie',        subtitle: 'Детальная аналитика продаж и прогнозирование',         roles: ['admin', 'employee'], code: 'reports' },
    { id: 'settings',   title: 'Настройки',           icon: 'fa-solid fa-gear',             subtitle: 'Глобальные настройки системы',            roles: ['admin', 'employee'] },
];

// ─── Сайдбар ──────────────────────────────────────────────────────────────────

function renderSidebarMenu(user) {
    const menuContainer = document.getElementById('sidebar-menu');
    menuContainer.innerHTML = '';

    const roleName = user.role ? user.role.name : (user.roleId === 1 ? 'admin' : 'employee');
    const userRespCodes = user.permissions || [];

    const availableTabs = ALL_TABS.filter(tab => {
        if (!tab.roles.includes(roleName)) return false;
        if (roleName === 'admin') return true;
        if (roleName === 'employee') {
            if (!tab.code) return true;
            return userRespCodes.includes(tab.code);
        }
        return false;
    });

    if (availableTabs.length === 0) {
        updateHeader('', '');
        document.getElementById('content-area').innerHTML = '';
        return;
    }

    availableTabs.forEach((tab, index) => {
        const item = document.createElement('a');
        item.className = 'menu-item';

        if (index === 0) {
            item.classList.add('active');
            updateHeader(tab.title, tab.subtitle);
            renderTabContent(tab.id);
        }

        item.innerHTML = `<i class="${tab.icon}"></i> <span class="menu-item-text">${tab.title}</span>`;

        item.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelectorAll('.menu-item').forEach(el => el.classList.remove('active'));
            item.classList.add('active');
            updateHeader(tab.title, tab.subtitle);
            renderTabContent(tab.id);
        });

        menuContainer.appendChild(item);
    });
}

// ─── Заголовок страницы ───────────────────────────────────────────────────────

function updateHeader(title, subtitle, actionsHtml = '') {
    document.getElementById('page-title').textContent = title;
    document.getElementById('page-subtitle').textContent = subtitle;
    const actionsContainer = document.getElementById('header-actions');
    if (actionsContainer) actionsContainer.innerHTML = actionsHtml;
}

// ─── Роутинг вкладок ──────────────────────────────────────────────────────────

function renderTabContent(tabId) {
    const contentArea = document.getElementById('content-area');
    contentArea.innerHTML = '';

    switch (tabId) {
        case 'dashboard':  renderDashboardTab(contentArea);  break;
        case 'pos':        renderPosTab(contentArea);        break;
        case 'orders':     renderOrdersTab(contentArea);     break;
        case 'warehouse':  renderWarehouseTab(contentArea);  break;
        case 'employees':  renderEmployeesTab(contentArea);  break;
        case 'products':   renderProductsTab(contentArea);   break;
        case 'clients':    renderClientsTab(contentArea);    break;
        case 'support':    renderSupportTab(contentArea);    break;
        case 'analytics':  renderAnalyticsTab(contentArea);  break;
        case 'settings':   renderSettingsTab(contentArea);   break;
        default:
            contentArea.innerHTML = `<div style="padding: 40px; text-align: center; color: #666;">Контент вкладки "${tabId}" ещё не реализован.</div>`;
    }
}

// Глобальная система уведомлений (Toasts)
window.showToast = function(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    // Иконка в зависимости от типа
    const icon = type === 'success' ? 'fa-check' : 'fa-exclamation';
    
    toast.innerHTML = `
        <div class="toast-icon">
            <i class="fa-solid ${icon}"></i>
        </div>
        <div class="toast-content">
            <span class="toast-message">${message}</span>
        </div>
    `;

    container.appendChild(toast);

    // Автоматическое удаление через 4 секунды
    setTimeout(() => {
        toast.classList.add('fade-out');
        setTimeout(() => {
            if (toast.parentNode) {
                toast.remove();
            }
        }, 300);
    }, 4000);
};
