// ─── Вкладка: Склад ──────────────────────────────────────────────────────────

async function renderWarehouseTab(container) {
    container.innerHTML = `<div style="padding: 40px; text-align: center; color: #666;">Загрузка данных склада...</div>`;

    updateHeader('Управление складом', 'Отслеживание остатков и закупочных цен',
        `
        <div style="display: flex; gap: 12px; align-items: center;">
            <button class="btn-primary" id="btn-wh-export" style="background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color);"><i class="fa-solid fa-download"></i> Экспорт CSV</button>
            <button class="btn-primary" id="btn-wh-import" style="background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color);"><i class="fa-solid fa-upload"></i> Импорт CSV</button>
            <input type="file" id="wh-import-file" accept=".csv" style="display: none;">
            <button class="btn-primary" id="btn-wh-add"><i class="fa-solid fa-plus"></i> Добавить товар</button>
        </div>
        `
    );

    try {
        const token = localStorage.getItem('adminToken');
        const response = await fetch(window.__API_URL__ + '/admin/inventory', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) throw new Error('Ошибка загрузки склада');

        let products = await response.json();

        let sortBy = localStorage.getItem('whSortBy') || 'name';
        let sortOrder = localStorage.getItem('whSortOrder') || 'asc';

        const saveSort = () => {
            localStorage.setItem('whSortBy', sortBy);
            localStorage.setItem('whSortOrder', sortOrder);
        };

        const lowStock = products.filter(p => p.stockQuantity <= 10).sort((a, b) => a.stockQuantity - b.stockQuantity);

        let lowStockHtml = '';
        if (lowStock.length > 0) {
            lowStockHtml = `
            <div class="low-stock-alert">
                <div class="low-stock-alert-header">
                    <i class="fa-solid fa-circle-exclamation"></i>
                    Низкие остатки (${lowStock.length})
                </div>
                <div class="low-stock-list">
                    ${lowStock.map(p => {
                const skuText = p.sku ? ' (' + p.sku + ')' : '';
                return '<div class="low-stock-item">' +
                    '<span class="low-stock-title">' + p.name + skuText + '</span>' +
                    '<span class="low-stock-badge">Осталось: ' + p.stockQuantity + ' шт.</span>' +
                    '</div>';
            }).join('')}
                </div>
            </div>
            `;
        }

        const formatMoney = (val) => val != null ? Number(val).toLocaleString('ru-RU') + ' ₽' : '—';

        const renderTable = (list) => `
        <div class="warehouse-content">
            ${lowStockHtml}

            <div class="orders-toolbar" style="margin-bottom:0; flex-wrap: wrap; gap: 12px;">
                <div class="search-box" style="flex: 1; min-width: 250px;">
                    <i class="fa-solid fa-magnifying-glass"></i>
                    <input type="text" id="wh-search" placeholder="Поиск по названию или артикулу...">
                </div>
                <div class="filter-box">
                    <button class="btn-icon-sm" id="wh-sort-dir" title="Изменить направление сортировки">
                        <i class="fa-solid ${sortOrder === 'asc' ? 'fa-arrow-up-wide-short' : 'fa-arrow-down-wide-short'}"></i>
                    </button>
                    <select class="filter-select" id="wh-sort-select">
                        <option value="name" ${sortBy === 'name' ? 'selected' : ''}>По названию</option>
                        <option value="sku" ${sortBy === 'sku' ? 'selected' : ''}>По артикулу</option>
                        <option value="stock" ${sortBy === 'stock' ? 'selected' : ''}>По остатку</option>
                        <option value="cost" ${sortBy === 'cost' ? 'selected' : ''}>По цене закупки</option>
                    </select>
                </div>
            </div>

            <div class="inventory-table-container">
                <table class="inventory-table">
                    <thead>
                        <tr>
                            <th>Артикул</th>
                            <th>Название</th>
                            <th>Категория</th>
                            <th>Остаток</th>
                            <th>Закупочная цена</th>
                            <th>Поставщик</th>
                            <th>Действия</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${list.map(p => {
            return `
                            <tr>
                                <td>${p.sku || '-'}</td>
                                <td><b style="color:var(--text-primary);">${p.name}</b></td>
                                <td>${p.category?.name || 'Без категории'}</td>
                                <td><span style="background:${p.stockQuantity < 10 ? 'rgba(217, 119, 6, 0.15)' : 'rgba(16, 185, 129, 0.15)'}; color:${p.stockQuantity < 10 ? '#d97706' : '#10b981'}; padding:4px 12px; border-radius:12px; font-size:12px; font-weight:700; white-space:nowrap;">${p.stockQuantity} шт.</span></td>
                                <td><b style="color:var(--text-primary);">${formatMoney(p.costPrice)}</b></td>
                                <td>${p.supplier || '-'}</td>
                                <td>
                                    <div style="display:flex; gap:8px; justify-content:flex-end; align-items:center;">
                                        <button class="btn-icon-sm" onclick="whEditProduct(${p.id})" title="Изменить"><i class="fa-solid fa-pen-to-square"></i></button>
                                        <button class="btn-icon-sm btn-danger" onclick="whDeleteProduct(${p.id})" title="Удалить"><i class="fa-regular fa-trash-can"></i></button>
                                    </div>
                                </td>
                            </tr>`;
        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>`;

        const applySortAndRender = () => {
            const list = [...products].sort((a, b) => {
                let res = 0;
                if (sortBy === 'name') res = a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
                else if (sortBy === 'sku') res = (a.sku || '').localeCompare(b.sku || '', 'en', { sensitivity: 'base' });
                else if (sortBy === 'stock') res = a.stockQuantity - b.stockQuantity;
                else if (sortBy === 'cost') res = (a.costPrice || 0) - (b.costPrice || 0);
                return sortOrder === 'asc' ? res : -res;
            });
            container.innerHTML = renderTable(list);
            attachEvents();
        };

        const attachEvents = () => {
            // Поиск
            document.getElementById('wh-search')?.addEventListener('input', (e) => {
                const q = e.target.value.toLowerCase();
                const rows = container.querySelectorAll('.inventory-table tbody tr');
                rows.forEach(row => {
                    const sku = row.cells[0].textContent.toLowerCase();
                    const name = row.cells[1].textContent.toLowerCase();
                    row.style.display = (sku.includes(q) || name.includes(q)) ? '' : 'none';
                });
            });

            // Сортировка
            document.getElementById('wh-sort-select')?.addEventListener('change', (e) => {
                sortBy = e.target.value;
                saveSort();
                applySortAndRender();
            });
            document.getElementById('wh-sort-dir')?.addEventListener('click', () => {
                sortOrder = sortOrder === 'asc' ? 'desc' : 'asc';
                saveSort();
                applySortAndRender();
            });

            // Добавить товар
            document.getElementById('btn-wh-add')?.addEventListener('click', () => {
                showWarehouseProductModal(null, products, () => renderWarehouseTab(container));
            });

            // Экспорт
            document.getElementById('btn-wh-export')?.addEventListener('click', async () => {
                try {
                    const res = await fetch(window.__API_URL__ + '/products/admin/products/export', {
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                    if (!res.ok) throw new Error('Ошибка при экспорте');
                    const blob = await res.blob();
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'products.csv';
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                } catch (e) {
                    alert(e.message);
                }
            });

            // Импорт
            const importInput = document.getElementById('wh-import-file');
            document.getElementById('btn-wh-import')?.addEventListener('click', () => {
                importInput.click();
            });
            importInput?.addEventListener('change', async (e) => {
                const file = e.target.files[0];
                if (!file) return;
                const formData = new FormData();
                formData.append('file', file);

                const btn = document.getElementById('btn-wh-import');
                const originalText = btn.innerHTML;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Загрузка...';
                btn.disabled = true;

                try {
                    const res = await fetch(window.__API_URL__ + '/products/admin/products/import', {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${token}` },
                        body: formData
                    });
                    if (!res.ok) throw new Error('Ошибка при импорте');

                    showToast('Импорт успешно завершен', 'success');
                    renderWarehouseTab(container);
                } catch (err) {
                    alert(err.message);
                } finally {
                    btn.innerHTML = originalText;
                    btn.disabled = false;
                    e.target.value = '';
                }
            });
        };

        applySortAndRender();

        // Редактировать
        window.whEditProduct = (id) => {
            const product = products.find(p => p.id === id);
            if (product) showWarehouseProductModal(product, products, () => renderWarehouseTab(container));
        };

        // Удалить
        window.whDeleteProduct = (id) => {
            showConfirm('Удаление товара', 'Вы уверены, что хотите удалить этот товар со склада? Это действие нельзя отменить.', async () => {
                try {
                    const res = await fetch(`${window.__API_URL__}/admin/inventory/${id}`, {
                        method: 'DELETE',
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                    if (!res.ok) throw new Error('Ошибка при удалении');
                    renderWarehouseTab(container);
                } catch (err) {
                    alert(err.message);
                }
            }, 'Да, удалить', 'btn-danger-solid');
        };

    } catch (error) {
        console.error(error);
        container.innerHTML = `<div style="padding: 40px; text-align: center; color: #e53e3e;">Не удалось загрузить данные склада</div>`;
    }
}

// ─── Модальное окно склада (создание / редактирование) ────────────────────────

async function showWarehouseProductModal(existingProduct, allProducts, onSaved) {
    const old = document.querySelector('.modal-overlay');
    if (old) old.remove();

    const isEdit = !!existingProduct;
    const token = localStorage.getItem('adminToken');

    // Загрузка категорий с бэкенда
    let categoriesList = [];
    try {
        const catRes = await fetch(window.__API_URL__ + '/categories');
        if (catRes.ok) categoriesList = await catRes.json();
    } catch (e) { console.error('Ошибка загрузки категорий', e); }

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';

    overlay.innerHTML = `
        <div class="modal-box modal-box-scroll" style="width:520px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
                <h3 style="margin:0;">${isEdit ? 'Изменить позицию склада' : 'Добавить позицию'}</h3>
                <button id="wh-modal-close" class="modal-close-btn"><i class="fa-solid fa-xmark"></i></button>
            </div>

            <div class="modal-field">
                <label>Название товара</label>
                <input type="text" id="wh-prod-name" value="${existingProduct?.name || ''}" placeholder="Введите название..." autocomplete="off">
            </div>

            <div class="modal-row">
                <div class="modal-field">
                    <label>Артикул (SKU)</label>
                    <input type="text" id="wh-prod-sku" value="${existingProduct?.sku || ''}" placeholder="SKU" autocomplete="off">
                </div>
                <div class="modal-field">
                    <label>Категория</label>
                    <div id="cat-select-wrapper">
                        <select id="wh-prod-cat" required>
                            <option value="create_new" style="color: #a855f7; font-weight: bold;">+ Создать категорию</option>
                            <option value="" disabled hidden ${!existingProduct ? 'selected' : ''}>Выберите категорию...</option>
                            ${categoriesList.map(c => `<option value="${c.id}" ${existingProduct?.category?.id === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
                        </select>
                    </div>
                    <div id="cat-create-wrapper" style="display:none; position:relative;">
                        <input type="text" id="wh-new-cat-name" placeholder="Новая категория..." style="border: 2px solid #a855f7; color: #a855f7; font-weight: 500; outline: none; padding-right: 60px;">
                        <button id="btn-cancel-cat" type="button" style="position:absolute; right:32px; top:50%; transform:translateY(-50%); background:none; border:none; color:var(--text-muted); cursor:pointer; font-size:14px;"><i class="fa-solid fa-xmark"></i></button>
                        <button id="btn-save-cat" type="button" style="position:absolute; right:8px; top:50%; transform:translateY(-50%); background:none; border:none; color:#a855f7; cursor:pointer; font-size:14px;"><i class="fa-solid fa-check"></i></button>
                    </div>
                </div>
            </div>

            <div class="modal-row">
                <div class="modal-field">
                    <label>Количество на складе</label>
                    <input type="number" id="wh-prod-stock" value="${existingProduct?.stockQuantity ?? ''}" min="0" placeholder="0">
                </div>
                <div class="modal-field">
                    <label>Закупочная цена (₽)</label>
                    <input type="number" id="wh-prod-cost" value="${existingProduct?.costPrice != null ? Number(existingProduct.costPrice) : ''}" min="0" step="0.01" placeholder="0.00">
                </div>
            </div>

            <div class="modal-field">
                <label>Поставщик</label>
                <input type="text" id="wh-prod-supplier" value="${existingProduct?.supplier || ''}" placeholder="Название поставщика">
            </div>

            <div id="wh-error" style="color:#dc2626; font-size:13px; margin-top:8px; display:none;"></div>

            <button class="btn-primary" id="wh-save" style="width:100%; justify-content:center; margin-top:20px; padding:12px;">
                ${isEdit ? 'Сохранить изменения' : 'Добавить позицию'}
            </button>
        </div>
    `;

    document.body.appendChild(overlay);
    document.getElementById('wh-modal-close').onclick = () => overlay.remove();

    // ── Ссылки на поля ─────────────────────────────────────────────────────────
    const nameInput = document.getElementById('wh-prod-name');
    const skuInput = document.getElementById('wh-prod-sku');
    const stockInput = document.getElementById('wh-prod-stock');
    const costInput = document.getElementById('wh-prod-cost');
    const catSelect = document.getElementById('wh-prod-cat');
    const errEl = document.getElementById('wh-error');

    // Обработчик создания категории
    const catSelectWrapper = document.getElementById('cat-select-wrapper');
    const catCreateWrapper = document.getElementById('cat-create-wrapper');
    const newCatInput = document.getElementById('wh-new-cat-name');
    const btnCancelCat = document.getElementById('btn-cancel-cat');
    const btnSaveCat = document.getElementById('btn-save-cat');

    catSelect.addEventListener('change', (e) => {
        if (e.target.value === 'create_new') {
            catSelectWrapper.style.display = 'none';
            catCreateWrapper.style.display = 'block';
            newCatInput.value = '';
            newCatInput.focus();
        }
    });

    btnCancelCat.onclick = (e) => {
        e.preventDefault();
        catCreateWrapper.style.display = 'none';
        catSelectWrapper.style.display = 'block';
        catSelect.value = '';
    };

    newCatInput.onkeydown = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); btnSaveCat.click(); }
        if (e.key === 'Escape') { e.preventDefault(); btnCancelCat.click(); }
    };

    btnSaveCat.onclick = async (e) => {
        e.preventDefault();
        const catName = newCatInput.value.trim();
        if (!catName) { newCatInput.focus(); return; }

        const slug = catName.toLowerCase().replace(/[^a-z0-9а-яё]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
        try {
            btnSaveCat.disabled = true;
            btnSaveCat.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
            const res = await fetch(window.__API_URL__ + '/categories', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: catName, slug: slug || 'cat-' + Date.now(), imageUrl: 'https://placehold.co/400x400' })
            });
            if (res.ok) {
                const newCat = await res.json();
                const opt = document.createElement('option');
                opt.value = newCat.id;
                opt.textContent = newCat.name;
                opt.selected = true;
                catSelect.appendChild(opt);

                catCreateWrapper.style.display = 'none';
                catSelectWrapper.style.display = 'block';
                showToast('Категория создана', 'success');
            } else {
                const err = await res.json();
                alert('Ошибка создания категории: ' + (err.message || ''));
            }
        } catch (err) {
            alert('Ошибка сети при создании категории');
        } finally {
            btnSaveCat.disabled = false;
            btnSaveCat.innerHTML = '<i class="fa-solid fa-check"></i>';
        }
    };

    // ── Сохранение ─────────────────────────────────────────────────────────────
    document.getElementById('wh-save').onclick = async () => {
        const cost = parseFloat(costInput.value) || null;
        const body = {
            name: nameInput.value.trim(),
            sku: skuInput.value.trim(),
            categoryId: parseInt(catSelect.value) || null,
            stockQuantity: parseInt(stockInput.value) || 0,
            costPrice: cost,
            supplier: document.getElementById('wh-prod-supplier').value.trim() || undefined,
        };

        if (!body.name) {
            errEl.textContent = 'Укажите название товара';
            errEl.style.display = 'block';
            return;
        }

        if (!body.categoryId) {
            errEl.textContent = 'Необходимо выбрать категорию';
            errEl.style.display = 'block';
            return;
        }

        if (body.costPrice === null || body.costPrice <= 0) {
            errEl.textContent = 'Укажите корректную закупочную цену';
            errEl.style.display = 'block';
            return;
        }

        try {
            const method = isEdit ? 'PATCH' : 'POST';
            const url = isEdit
                ? `${window.__API_URL__}/admin/inventory/${existingProduct.id}/edit`
                : window.__API_URL__ + '/admin/inventory';

            const res = await fetch(url, {
                method,
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });

            if (!res.ok) { const e = await res.json(); throw new Error(e.message || 'Ошибка'); }

            overlay.remove();
            if (onSaved) onSaved();
        } catch (err) {
            errEl.textContent = err.message;
            errEl.style.display = 'block';
        }
    };
}
