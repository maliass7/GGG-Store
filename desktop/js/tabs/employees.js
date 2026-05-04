// ─── Вкладка: Сотрудники ─────────────────────────────────────────────────────

async function renderEmployeesTab(container) {
    container.innerHTML = '<div style="padding: 40px; text-align: center; color: #666;">Загрузка списка сотрудников...</div>';

    const isCurrentAdmin = window.currentUser && (window.currentUser.roleId === 1 || (window.currentUser.role && window.currentUser.role.name === 'admin'));
    const hasEmployeePermission = isCurrentAdmin || (window.currentUser && window.currentUser.permissions && window.currentUser.permissions.includes('employees'));
    
    updateHeader('Управление сотрудниками', 'Добавление сотрудников и настройка прав доступа',
        hasEmployeePermission ? `<button class="btn-primary" id="btn-add-employee"><i class="fa-solid fa-plus"></i> Добавить сотрудника</button>` : ''
    );

    const token = localStorage.getItem('adminToken');

    try {
        const response = await fetch(window.__API_URL__ + '/admin/employees', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) throw new Error('Ошибка загрузки сотрудников');

        let allEmployees = await response.json();

        const renderCards = (employees) => {
            if (employees.length === 0) {
                return '<div style="padding: 40px; text-align: center; color: var(--text-muted);">Сотрудники не найдены</div>';
            }

            return employees.map(emp => {
                const isAdmin = emp.role?.name === 'admin';
                const isEmployee = emp.role?.name === 'employee';
                
                let avatarHtml = '<i class="fa-solid fa-user"></i>';
                if (isAdmin) avatarHtml = '<i class="fa-solid fa-user-shield"></i>';
                else if (isEmployee) avatarHtml = '<i class="fa-solid fa-user-tie"></i>';

                const statusClass = emp.status === 'active' ? 'badge-status-active' : 'badge-status-inactive';
                const statusLabel = emp.status === 'active' ? 'Активен' : 'Неактивен';
                const roleLabel = isAdmin ? 'Администратор' : 'Сотрудник';
                const roleClass = isAdmin ? 'badge-role-admin' : 'badge-role-employee';

                let responsibilitiesHtml = '';
                if (!isAdmin) {
                    const resps = (emp.responsibilities || []).map(r => r.responsibility?.name).filter(Boolean);
                    if (resps.length > 0) {
                        responsibilitiesHtml = `
                            <div class="employee-responsibilities-section">
                                <div class="responsibility-title">Полномочия:</div>
                                <div class="responsibility-tags">
                                    ${resps.map(r => `<span class="resp-tag">${r}</span>`).join('')}
                                </div>
                            </div>
                        `;
                    }
                }

                return `
                    <div class="employee-card">
                        <div class="employee-main">
                            <div class="employee-info-box">
                                <div class="employee-avatar-large">${avatarHtml}</div>
                                <div class="employee-details">
                                    <div class="employee-name-row">
                                        <span class="employee-name">${emp.firstName} ${emp.lastName || ''}</span>
                                        <div class="employee-badges">
                                            <span class="badge-role ${roleClass}">${roleLabel}</span>
                                            <span class="badge-status ${statusClass}">${statusLabel}</span>
                                        </div>
                                    </div>
                                    <div class="employee-user-meta">${emp.email}</div>
                                    <div class="employee-user-meta">${emp.phone || '—'}</div>
                                </div>
                            </div>
                            <div class="employee-actions-right">
                                <div style="display:flex; gap:8px;">
                                    <button class="btn-icon-sm btn-messages-employee" onclick="showEmployeeChat(${emp.id}, '${emp.firstName} ${emp.lastName || ''}')" title="Сообщения">
                                        <i class="fa-regular fa-message"></i>
                                    </button>
                                    ${hasEmployeePermission && !isAdmin ? `
                                        <button class="btn-icon-sm" onclick="showEmployeeModal(${emp.id})" title="Изменить">
                                            <i class="fa-solid fa-pen-to-square"></i>
                                        </button>
                                        <button class="btn-icon-sm btn-danger" onclick="deleteEmployee(${emp.id})" title="Удалить">
                                            <i class="fa-regular fa-trash-can"></i>
                                        </button>
                                    ` : ''}
                                </div>
                            </div>
                        </div>
                        ${responsibilitiesHtml}
                    </div>
                `;
            }).join('');
        };

        const html = `
            <div class="orders-toolbar" style="margin-bottom: 24px;">
                <div class="search-box">
                    <i class="fa-solid fa-magnifying-glass"></i>
                    <input type="text" id="emp-search" placeholder="Поиск по логину, имени или телефону...">
                </div>
            </div>
            <div class="employees-grid" id="emp-grid-container">
                ${renderCards(allEmployees)}
            </div>
        `;

        container.innerHTML = html;

        const searchInput = document.getElementById('emp-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                const query = e.target.value.toLowerCase();
                const filtered = allEmployees.filter(emp => {
                    const fullName = `${emp.firstName || ''} ${emp.lastName || ''}`.toLowerCase();
                    return fullName.includes(query) ||
                           (emp.email || '').toLowerCase().includes(query) ||
                           (emp.phone || '').includes(query) ||
                           (emp.username || '').toLowerCase().includes(query);
                });
                const grid = document.getElementById('emp-grid-container');
                if (grid) grid.innerHTML = renderCards(filtered);
            });
        }

        const addBtn = document.getElementById('btn-add-employee');
        if (addBtn) {
            addBtn.addEventListener('click', () => showEmployeeModal());
        }

        window.deleteEmployee = (id) => {
            showConfirm('Удаление сотрудника', 'Вы уверены, что хотите удалить этого сотрудника? Это действие нельзя отменить.', async () => {
                try {
                    const res = await fetch(`${window.__API_URL__}/admin/employees/${id}`, {
                        method: 'DELETE',
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                    if (!res.ok) throw new Error();
                    showToast('Сотрудник успешно удален', 'success');
                    renderEmployeesTab(container);
                } catch {
                    showToast('Не удалось удалить сотрудника', 'error');
                }
            }, 'Да, удалить', 'btn-danger-solid');
        };

        window.showEmployeeModal = (editId = null) => {
            const emp = editId ? allEmployees.find(e => e.id === editId) : null;
            renderEmployeeModal(container, emp);
        };

        window.showEmployeeChat = (partnerId, partnerName) => {
            const old = document.querySelector('.modal-overlay');
            if (old) old.remove();

            const overlay = document.createElement('div');
            overlay.className = 'modal-overlay';
            overlay.innerHTML = `
                <div class="modal-box chat-modal-box">
                    <div class="chat-header">
                        <div class="chat-title">Чат с: ${partnerName}</div>
                        <button class="chat-close" id="chat-close"><i class="fa-solid fa-xmark"></i></button>
                    </div>
                    <div class="chat-messages" id="chat-messages-container">
                        <div style="padding: 20px; text-align: center; color: #999;">Загрузка сообщений...</div>
                    </div>
                    <div class="chat-input-bar">
                        <input type="text" placeholder="Введите сообщение..." id="chat-input" autocomplete="off">
                        <button id="chat-send"><i class="fa-solid fa-paper-plane"></i></button>
                    </div>
                </div>
            `;
            document.body.appendChild(overlay);

            const msgsContainer = document.getElementById('chat-messages-container');
            const input = document.getElementById('chat-input');
            const sendBtn = document.getElementById('chat-send');
            const closeBtn = document.getElementById('chat-close');

            let lastHistory = [];

            const renderHistory = (history) => {
                const currentUserId = window.currentUser?.id;
                const html = history.map(msg => {
                    const isSent = msg.userId === currentUserId;
                    const time = new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    return `
                        <div class="chat-bubble ${isSent ? 'sent' : 'received'}">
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
            };

            const loadHistory = async () => {
                try {
                    const res = await fetch(`${window.__API_URL__}/messages/history/${partnerId}`, {
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                    if (res.ok) {
                        const history = await res.json();
                        renderHistory(history);
                        if (history.length > 0) {
                            // Помечаем как прочитанные
                            await fetch(`${window.__API_URL__}/messages/read/${partnerId}`, {
                                method: 'PATCH',
                                headers: { 'Authorization': `Bearer ${token}` }
                            });
                        }
                    }
                } catch (e) { console.error('Ошибка загрузки сообщений:', e); }
            };

            const sendMessage = async () => {
                const text = input.value.trim();
                if (!text) return;

                input.disabled = true;
                try {
                    const res = await fetch(window.__API_URL__ + '/messages/send', {
                        method: 'POST',
                        headers: { 
                            'Authorization': `Bearer ${token}`,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({ receiverId: partnerId, text })
                    });
                    if (res.ok) {
                        input.value = '';
                        await loadHistory();
                    }
                } catch (e) { showToast('Ошибка при отправке', 'error'); }
                finally { input.disabled = false; input.focus(); }
            };

            loadHistory();
            const pollInterval = setInterval(loadHistory, 4000);

            closeBtn.onclick = () => {
                clearInterval(pollInterval);
                overlay.remove();
            };

            sendBtn.onclick = sendMessage;
            input.onkeydown = (e) => { if (e.key === 'Enter') sendMessage(); };
        };

    } catch (e) {
        console.error(e);
        container.innerHTML = '<div style="padding: 40px; text-align: center; color: #e53e3e;">Ошибка при загрузке сотрудников</div>';
    }
}

async function renderEmployeeModal(container, existing = null) {
    const isEdit = !!existing;
    const token = localStorage.getItem('adminToken');

    let allResp = [];
    try {
        const r = await fetch(window.__API_URL__ + '/admin/responsibilities', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        allResp = await r.json();
    } catch (e) { console.error('Ошибка загрузки полномочий:', e); }

    const old = document.querySelector('.modal-overlay');
    if (old) old.remove();

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';

    const selectedResps = existing ? (existing.responsibilities || []).map(r => r.responsibility?.id) : [];

    overlay.innerHTML = `
        <div class="modal-box modal-box-scroll" style="width: 500px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
                <h3 style="margin:0;">${isEdit ? 'Редактировать сотрудника' : 'Добавить сотрудника'}</h3>
                <button id="modal-close" class="modal-close-btn"><i class="fa-solid fa-xmark"></i></button>
            </div>

            <div style="display:flex; gap:12px; margin-bottom:12px;">
                <div class="modal-field" style="flex:1;">
                    <label>Имя</label>
                    <input type="text" id="m-emp-fname" value="${existing?.firstName || ''}" placeholder="Имя">
                </div>
                <div class="modal-field" style="flex:1;">
                    <label>Фамилия</label>
                    <input type="text" id="m-emp-lname" value="${existing?.lastName || ''}" placeholder="Фамилия">
                </div>
            </div>

            <div class="modal-field">
                <label>Email</label>
                <input type="email" id="m-emp-email" value="${existing?.email || ''}" placeholder="example@mail.com">
            </div>

            <div class="modal-field">
                <label>Логин (для входа)</label>
                <input type="text" id="m-emp-username" value="${existing?.username || ''}" placeholder="admin / emp / ivan">
            </div>

            <div class="modal-field">
                <label>Телефон</label>
                <input type="text" id="m-emp-phone" value="${existing?.phone || ''}" placeholder="+7 (___) ___-__-__">
            </div>

            <div class="modal-field">
                <label>${isEdit ? 'Новый пароль (оставьте пустым, чтобы не менять)' : 'Пароль'}</label>
                <input type="password" id="m-emp-pass" placeholder="••••••••">
            </div>

            <div id="resp-section">
                <div class="responsibility-title" style="margin-top:16px;">Полномочия:</div>
                <div class="resp-grid-selection">
                    ${allResp.map(r => `
                        <label class="resp-checkbox-item">
                            <input type="checkbox" name="resp" value="${r.id}" ${selectedResps.includes(r.id) ? 'checked' : ''}>
                            ${r.name}
                        </label>
                    `).join('')}
                </div>
            </div>

            <div id="m-error" style="color:#dc2626; font-size:13px; margin-top:12px; display:none;"></div>

            <button class="btn-primary" id="m-save" style="width:100%; justify-content:center; margin-top:24px; padding:12px;">
                ${isEdit ? 'Сохранить изменения' : 'Создать аккаунт'}
            </button>
            ${isEdit ? `
            <button id="m-promote" style="width:100%; margin-top:8px; padding:12px; background:rgba(239, 68, 68, 0.1); color:#ef4444; border:1px solid rgba(239, 68, 68, 0.2); border-radius:8px; cursor:pointer; font-weight:700; font-size:14px; transition: all 0.2s;">
                <i class="fa-solid fa-crown"></i> Назначить администратором
            </button>` : ''}
        </div>
    `;

    document.body.appendChild(overlay);

    const closeModal = () => overlay.remove();
    const closeBtn = document.getElementById('modal-close');
    if (closeBtn) closeBtn.onclick = closeModal;


    const promoteBtn = document.getElementById('m-promote');
    if (promoteBtn && existing) {
        promoteBtn.onclick = () => {
            showConfirm(
                'Назначение администратора',
                `Вы уверены? После этого учётная запись "${existing.firstName} ${existing.lastName || ''}" получит полные права администратора. Вы больше не сможете редактировать эту запись через данный интерфейс.`,
                async () => {
                    try {
                        const res = await fetch(`${window.__API_URL__}/admin/employees/${existing.id}/promote-to-admin`, {
                            method: 'PATCH',
                            headers: { 'Authorization': `Bearer ${token}` }
                        });
                        if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
                        closeModal();
                        renderEmployeesTab(container);
                    } catch (err) {
                        alert(`Ошибка: ${err.message}`);
                    }
                },
                'Да, назначить',
                'btn-danger-solid'
            );
        };
    }

    const saveBtn = document.getElementById('m-save');
    if (saveBtn) {
        saveBtn.onclick = async () => {
            const errorEl = document.getElementById('m-error');
            if (errorEl) errorEl.style.display = 'none';

            const data = {
                firstName: document.getElementById('m-emp-fname').value.trim(),
                lastName: document.getElementById('m-emp-lname').value.trim(),
                email: document.getElementById('m-emp-email').value.trim(),
                phone: document.getElementById('m-emp-phone').value.trim(),
            };

            if (!isEdit) {
                data.username = document.getElementById('m-emp-username').value.trim();
                data.roleId = 2;
            } else {
                data.username = document.getElementById('m-emp-username').value.trim();
            }

            const passVal = document.getElementById('m-emp-pass').value;
            if (passVal) data.password = passVal;

            data.responsibilityIds = Array.from(overlay.querySelectorAll('input[name="resp"]:checked')).map(cb => parseInt(cb.value));

            if (!data.firstName || !data.email || (!isEdit && !data.password)) {
                if (errorEl) { errorEl.textContent = 'Заполните обязательные поля'; errorEl.style.display = 'block'; }
                return;
            }

            try {
                const method = isEdit ? 'PATCH' : 'POST';
                const url = isEdit ? `${window.__API_URL__}/admin/employees/${existing.id}` : window.__API_URL__ + '/admin/employees';
                const res = await fetch(url, {
                    method,
                    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });

                if (!res.ok) { const err = await res.json(); throw new Error(err.message || 'Ошибка'); }
                closeModal();
                renderEmployeesTab(container);
            } catch (err) {
                if (errorEl) { errorEl.textContent = err.message; errorEl.style.display = 'block'; }
            }
        };
    }
}
