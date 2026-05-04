// ─── Вкладка: Кассовый узел (POS) ──────────────────────────────────────────────

async function renderPosTab(container) {
    container.innerHTML = `
        <div class="pos-container" style="padding: 20px; max-width: 800px; margin: 0 auto;">
            <div class="pos-search-card" style="background: var(--bg-card); padding: 30px; border-radius: 12px; border: 1px solid var(--border-color); box-shadow: var(--shadow-sm); text-align: center; margin-bottom: 24px;">
                <h3 style="margin-bottom: 20px; font-size: 20px;">Поиск заказа по коду</h3>
                <div style="display: flex; gap: 12px; justify-content: center; max-width: 500px; margin: 0 auto;">
                    <div class="search-box" style="flex: 1; height: 46px;">
                        <i class="fa-solid fa-key"></i>
                        <input type="text" id="pos-pickup-code" placeholder="Введите 10-значный код..." maxlength="10" style="font-size: 18px; font-weight: 600; letter-spacing: 2px;">
                    </div>
                    <button class="btn-primary" id="btn-pos-lookup" style="padding: 0 30px; height: 46px; justify-content: center;">
                        <i class="fa-solid fa-magnifying-glass"></i> Найти
                    </button>
                </div>
                <div id="pos-search-error" style="color: #ef4444; margin-top: 12px; font-size: 14px; display: none;"></div>
            </div>

            <div id="pos-order-details" style="display: none;">
                <!-- Сюда будет рендериться информация о заказе -->
            </div>
        </div>
    `;

    const pickupInput = document.getElementById('pos-pickup-code');
    const lookupBtn = document.getElementById('btn-pos-lookup');
    const errorDiv = document.getElementById('pos-search-error');
    const detailsDiv = document.getElementById('pos-order-details');

    const token = localStorage.getItem('adminToken');

    const handleLookup = async () => {
        const code = pickupInput.value.trim();
        if (code.length < 1) {
            errorDiv.textContent = 'Введите код получения';
            errorDiv.style.display = 'block';
            return;
        }

        errorDiv.style.display = 'none';
        lookupBtn.disabled = true;
        lookupBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Поиск...';

        try {
            const response = await fetch(`${window.__API_URL__}/admin/pos/lookup?code=${code}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || 'Заказ не найден');
            }

            const order = await response.json();
            renderOrderDetails(order, code);
        } catch (err) {
            errorDiv.textContent = err.message;
            errorDiv.style.display = 'block';
            detailsDiv.style.display = 'none';
        } finally {
            lookupBtn.disabled = false;
            lookupBtn.innerHTML = '<i class="fa-solid fa-magnifying-glass"></i> Найти';
        }
    };

    lookupBtn.addEventListener('click', handleLookup);
    pickupInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleLookup();
    });

    function renderOrderDetails(order, code) {
        detailsDiv.style.display = 'block';
        
        // Используем расчет из бэкенда
        const isPaid = order.isPaidOnline;
        const totalPrice = Number(order.pricing?.total || 0);

        let paymentStatusHTML = '';
        if (isPaid) {
            paymentStatusHTML = `
                <div style="background: rgba(16, 185, 129, 0.1); color: #10b981; padding: 16px; border-radius: 8px; border: 1px solid #10b981; margin-bottom: 20px; display: flex; align-items: center; gap: 12px; font-weight: 600;">
                    <i class="fa-solid fa-circle-check" style="font-size: 24px;"></i>
                    ЗАКАЗ ОПЛАЧЕН ОНЛАЙН
                </div>
            `;
        } else {
            paymentStatusHTML = `
                <div style="background: rgba(245, 158, 11, 0.1); color: #f59e0b; padding: 16px; border-radius: 8px; border: 1px solid #f59e0b; margin-bottom: 20px;">
                    <div style="display: flex; align-items: center; gap: 12px; font-weight: 700; font-size: 18px; margin-bottom: 12px;">
                        <i class="fa-solid fa-wallet"></i>
                        К ОПЛАТЕ: ${totalPrice.toLocaleString('ru-RU')} ₽
                    </div>
                    <div class="payment-method-selector" style="display: flex; gap: 16px;">
                        <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; background: var(--bg-main); padding: 10px 16px; border-radius: 8px; border: 1px solid var(--border-color); flex: 1;">
                            <input type="radio" name="pos-payment-method" value="cash" checked>
                            <i class="fa-solid fa-money-bill-1-wave"></i> Наличные
                        </label>
                        <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; background: var(--bg-main); padding: 10px 16px; border-radius: 8px; border: 1px solid var(--border-color); flex: 1;">
                            <input type="radio" name="pos-payment-method" value="card">
                            <i class="fa-solid fa-credit-card"></i> Карта
                        </label>
                    </div>
                </div>
            `;
        }

        detailsDiv.innerHTML = `
            <div class="pos-order-card" style="background: var(--bg-card); padding: 30px; border-radius: 12px; border: 1px solid var(--border-color); box-shadow: var(--shadow-md);">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px;">
                    <div>
                        <h4 style="margin: 0 0 4px 0; font-size: 18px;">Заказ #${order.id}</h4>
                        <div style="color: var(--text-muted); font-size: 13px;">Статус: <b>${order.status}</b></div>
                    </div>
                    <div class="badge" style="background: var(--accent-color); border-radius: 6px;">Клиент: ${order.customer?.firstName || '—'}</div>
                </div>

                ${paymentStatusHTML}

                <div class="pos-items-list" style="margin-bottom: 24px;">
                    <div style="font-weight: 600; margin-bottom: 12px; border-bottom: 1px solid var(--border-color); padding-bottom: 8px;">Состав заказа:</div>
                    ${order.items.map(item => `
                        <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px dotted var(--border-color);">
                            <span>${item.name} x ${item.quantity}</span>
                            <span style="font-weight: 600;">${item.lineTotal.toLocaleString('ru-RU')} ₽</span>
                        </div>
                    `).join('')}
                    <div style="display: flex; justify-content: space-between; padding-top: 12px; font-weight: 700; font-size: 20px; color: var(--text-primary);">
                        <span>ИТОГО:</span>
                        <span>${totalPrice.toLocaleString('ru-RU')} ₽</span>
                    </div>
                    <div style="text-align: right; color: var(--text-muted); font-size: 11px; margin-top: 4px;">В т.ч. НДС (20%): ${order.pricing?.vat20.toLocaleString('ru-RU')} ₽</div>
                </div>

                <button class="btn-primary" id="btn-pos-complete" style="width: 100%; height: 56px; font-size: 18px; font-weight: 700; justify-content: center;">
                    <i class="fa-solid fa-box-open"></i> ВЫДАТЬ ЗАКАЗ
                </button>
                <div id="pos-complete-error" style="color: #ef4444; margin-top: 12px; font-size: 14px; text-align: center; display: none;"></div>
            </div>
        `;

        document.getElementById('btn-pos-complete').addEventListener('click', async () => {
            const completeBtn = document.getElementById('btn-pos-complete');
            const compErrorDiv = document.getElementById('pos-complete-error');
            
            compErrorDiv.style.display = 'none';
            completeBtn.disabled = true;
            completeBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Обработка...';

            const payload = { pickupCode: code };
            
            if (!isPaid) {
                const method = document.querySelector('input[name="pos-payment-method"]:checked')?.value;
                if (!method) {
                    compErrorDiv.textContent = 'Выберите способ оплаты';
                    compErrorDiv.style.display = 'block';
                    completeBtn.disabled = false;
                    completeBtn.innerHTML = '<i class="fa-solid fa-box-open"></i> ВЫДАТЬ ЗАКАЗ';
                    return;
                }
                payload.paymentMethod = method;
            }

            try {
                const res = await fetch(window.__API_URL__ + '/admin/pos/complete', {
                    method: 'POST',
                    headers: { 
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(payload)
                });

                const data = await res.json().catch(() => ({}));

                if (!res.ok) {
                    throw new Error(data.message || 'Ошибка при завершении заказа');
                }

                // Успех!
                detailsDiv.innerHTML = `
                    <div style="text-align: center; padding: 60px 20px; background: var(--bg-card); border-radius: 12px; border: 2px solid #10b981; animation: modalAppear 0.3s ease;">
                        <div style="font-size: 80px; color: #10b981; margin-bottom: 24px;">
                            <i class="fa-solid fa-circle-check"></i>
                        </div>
                        <h2 style="margin-bottom: 12px;">Заказ успешно выдан!</h2>
                        <p style="color: var(--text-muted); margin-bottom: 30px;">Статус заказа: Доставлен. Оплата зафиксирована.</p>
                        <button class="btn-primary" onclick="renderPosTab(document.getElementById('content-area'))" style="padding: 12px 32px; height: auto;">Оформить следующий заказ</button>
                    </div>
                `;
                showToast('Заказ успешно выдан', 'success');
                pickupInput.value = '';
                
            } catch (err) {
                compErrorDiv.textContent = err.message;
                compErrorDiv.style.display = 'block';
                showToast(err.message, 'error');
            } finally {
                completeBtn.disabled = false;
                completeBtn.innerHTML = '<i class="fa-solid fa-box-open"></i> ВЫДАТЬ ЗАКАЗ';
            }
        });
    }
}
