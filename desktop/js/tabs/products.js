// ─── Вкладка: Управление товарами ────────────────────────────────────────────

async function renderProductsTab(container) {
    container.innerHTML = '<div style="padding: 40px; text-align: center; color: #666;">Загрузка товаров...</div>';

    updateHeader('Управление товарами', 'Добавление, редактирование и удаление товаров',
        `<div style="display:flex; gap:12px;">
            <button class="btn-primary" id="btn-add-product"><i class="fa-solid fa-plus"></i> Добавить товар</button>
        </div>`
    );

    const token = localStorage.getItem('adminToken');
    try {
        const response = await fetch(window.__API_URL__ + '/admin/inventory', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) throw new Error('Ошибка загрузки товаров');

        let products = await response.json();
        window._cachedProducts = products; // кеш для autocomplete в модале

        // Загрузка категорий для модалок
        let categoriesList = [];
        try {
            const catRes = await fetch(window.__API_URL__ + '/categories');
            if (catRes.ok) categoriesList = await catRes.json();
            window._cachedCategories = categoriesList;
        } catch (e) { console.error('Ошибка загрузки категорий', e); }

        const catMap = {};
        products.forEach(p => {
            const catName = p.category?.name || 'Без категории';
            catMap[catName] = true;
        });
        const categories = Object.keys(catMap).sort();

        let viewMode   = localStorage.getItem('productViewMode') || 'grid';
        let currentCat = 'all';
        let sortBy     = localStorage.getItem('prodSortBy') || 'name';
        let sortOrder  = localStorage.getItem('prodSortOrder') || 'asc';
        let searchQuery = '';

        const saveSort = () => {
            localStorage.setItem('prodSortBy', sortBy);
            localStorage.setItem('prodSortOrder', sortOrder);
        };

        const toolbarHTML = `
            <div class="orders-toolbar" style="margin-bottom: 20px; flex-wrap: wrap;">
                <div class="search-box" style="flex: 1; min-width: 250px;">
                    <i class="fa-solid fa-magnifying-glass"></i>
                    <input type="text" id="prod-search" placeholder="Поиск по артикулу или названию...">
                </div>
                <div style="display:flex; gap:12px; align-items:center;">
                    <div class="filter-box">
                        <button class="btn-icon-sm" id="prod-sort-dir" title="Изменить направление сортировки">
                            <i class="fa-solid ${sortOrder === 'asc' ? 'fa-arrow-up-wide-short' : 'fa-arrow-down-wide-short'}"></i>
                        </button>
                        <select class="filter-select" id="prod-sort">
                            <option value="name" ${sortBy === 'name' ? 'selected' : ''}>По названию</option>
                            <option value="sku" ${sortBy === 'sku' ? 'selected' : ''}>По артикулу</option>
                            <option value="price" ${sortBy === 'price' ? 'selected' : ''}>По цене</option>
                            <option value="stock" ${sortBy === 'stock' ? 'selected' : ''}>По остатку</option>
                        </select>
                    </div>
                    <div class="view-toggle" style="display:flex; border:1px solid var(--border-color); border-radius:8px; overflow:hidden;">
                        <button class="view-btn ${viewMode === 'grid' ? 'active' : ''}" data-view="grid" style="padding:8px 12px; border:none; background:${viewMode === 'grid' ? 'var(--accent-color)' : 'var(--input-bg)'}; color:${viewMode === 'grid' ? '#fff' : 'var(--text-secondary)'}; cursor:pointer;" title="Сеткой с фото"><i class="fa-solid fa-grip"></i></button>
                        <button class="view-btn ${viewMode === 'list' ? 'active' : ''}" data-view="list" style="padding:8px 12px; border:none; background:${viewMode === 'list' ? 'var(--accent-color)' : 'var(--input-bg)'}; color:${viewMode === 'list' ? '#fff' : 'var(--text-secondary)'}; cursor:pointer;" title="Списком без фото"><i class="fa-solid fa-list"></i></button>
                    </div>
                </div>
            </div>
            <div class="products-category-bar">
                <h3 style="margin-bottom:0;">Категории товаров</h3>
                <div class="categories-list" style="margin-top:12px;">
                    <button class="category-btn active" data-cat="all">Все товары</button>
                    ${categories.map(c => `<button class="category-btn" data-cat="${c}">${c}</button>`).join('')}
                </div>
            </div>
            <div id="products-content"></div>
        `;

        container.innerHTML = toolbarHTML;

        const contentDiv = document.getElementById('products-content');

        const renderItems = () => {
            const query = searchQuery.toLowerCase();
            let filtered = products.filter(p => {
                const matchCat = currentCat === 'all' || (p.category?.name || 'Без категории') === currentCat;
                const matchSearch = p.name.toLowerCase().includes(query) || (p.sku && p.sku.toLowerCase().includes(query));
                return matchCat && matchSearch;
            });

            filtered.sort((a, b) => {
                let res = 0;
                if (sortBy === 'name') {
                    res = a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
                } else if (sortBy === 'sku') {
                    res = (a.sku || '').localeCompare(b.sku || '', 'en', { sensitivity: 'base' });
                } else if (sortBy === 'price') {
                    res = Number(a.price) - Number(b.price);
                } else if (sortBy === 'stock') {
                    res = a.stockQuantity - b.stockQuantity;
                }
                
                return sortOrder === 'asc' ? res : -res;
            });

            if (filtered.length === 0) {
                contentDiv.innerHTML = '<div style="padding: 40px; color:#6b7280; text-align:center;">Товары не найдены</div>';
                return;
            }

            if (viewMode === 'grid') {
                contentDiv.innerHTML = `
                    <div class="products-grid">
                        ${filtered.map(p => `
                            <div class="product-card-ui">
                                <div class="product-img-box">
                                    ${p.imageUrl ? `<img src="${p.imageUrl}" style="width:100%; height:100%; object-fit:contain; border-radius:8px;" />` : 'Нет фото'}
                                </div>
                                <h4>${p.name}</h4>
                                <div class="art">Артикул: ${p.sku}</div>
                                <div class="badge-cat">${p.category?.name || 'Без категории'}</div>
                                <div class="desc">${p.description || 'Описание отсутствует'}</div>
                                <div class="specs">
                                    <div style="margin-bottom:6px;">Остаток:</div>
                                    <div style="white-space: nowrap;"><span>На складе </span><span style="font-weight:700; color:${p.stockQuantity <= 5 ? '#ef4444' : '#10b981'}">${p.stockQuantity} шт.</span></div>
                                </div>
                                <div class="price">${Number(p.price).toLocaleString('ru-RU')} ₽</div>
                                <div class="actions">
                                    <button class="btn-primary" onclick="editProduct(${p.id})"><i class="fa-solid fa-pen-to-square"></i> Изменить</button>
                                    <button class="btn-del" onclick="deleteProduct(${p.id})"><i class="fa-regular fa-trash-can"></i></button>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `;
            } else {
                contentDiv.innerHTML = `
                    <div class="inventory-table-container">
                        <table class="inventory-table">
                            <thead>
                                <tr>
                                    <th>Артикул</th>
                                    <th>Название</th>
                                    <th>Категория</th>
                                    <th>Остаток</th>
                                    <th>Цена</th>
                                    <th style="text-align:right;">Действия</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${filtered.map(p => `
                                    <tr>
                                        <td>${p.sku || '-'}</td>
                                        <td><b>${p.name}</b></td>
                                        <td>${p.category?.name || 'Без категории'}</td>
                                        <td><span style="background:${p.stockQuantity <= 5 ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)'}; color:${p.stockQuantity <= 5 ? '#ef4444' : '#10b981'}; padding:4px 10px; border-radius:6px; font-weight:700; white-space:nowrap;">${p.stockQuantity} шт.</span></td>
                                        <td><b>${Number(p.price).toLocaleString('ru-RU')} ₽</b></td>
                                        <td style="text-align:right;">
                                            <div style="display:flex; gap:8px; justify-content:flex-end; align-items:center;">
                                                <button class="btn-icon-sm" onclick="editProduct(${p.id})" title="Изменить"><i class="fa-solid fa-pen-to-square"></i></button>
                                                <button class="btn-icon-sm btn-danger" onclick="deleteProduct(${p.id})" title="Удалить"><i class="fa-regular fa-trash-can"></i></button>
                                            </div>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                `;
            }
        };

        renderItems();

        document.getElementById('prod-search').addEventListener('input', (e) => {
            searchQuery = e.target.value;
            renderItems();
        });

        document.getElementById('prod-sort').addEventListener('change', (e) => {
            sortBy = e.target.value;
            saveSort();
            renderItems();
        });

        document.getElementById('prod-sort-dir').addEventListener('click', (e) => {
            sortOrder = sortOrder === 'asc' ? 'desc' : 'asc';
            saveSort();
            const icon = e.currentTarget.querySelector('i');
            icon.className = `fa-solid ${sortOrder === 'asc' ? 'fa-arrow-up-wide-short' : 'fa-arrow-down-wide-short'}`;
            renderItems();
        });

        container.querySelectorAll('.view-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                viewMode = btn.getAttribute('data-view');
                localStorage.setItem('productViewMode', viewMode);
                container.querySelectorAll('.view-btn').forEach(b => {
                    b.classList.remove('active');
                    b.style.background = 'var(--input-bg)';
                    b.style.color = 'var(--text-secondary)';
                });
                btn.classList.add('active');
                btn.style.background = 'var(--accent-color)';
                btn.style.color = '#fff';
                renderItems();
            });
        });

        container.querySelectorAll('.category-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                container.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                currentCat = btn.getAttribute('data-cat');
                renderItems();
            });
        });

        document.getElementById('btn-add-product')?.addEventListener('click', () => showAddProductModal());

        window.deleteProduct = (id) => {
            showConfirm('Удаление товара', 'Вы уверены, что хотите удалить этот товар из каталога?', async () => {
                try {
                    const res = await fetch(`${window.__API_URL__}/products/${id}`, {
                        method: 'DELETE',
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                    if (!res.ok) throw new Error('Ошибка удаления');
                    products = products.filter(p => p.id !== id);
                    renderItems();
                    showToast('Товар успешно удален', 'success');
                } catch (err) {
                    showToast(err.message, 'error');
                }
            }, 'Да, удалить', 'btn-danger-solid');
        };

        window.editProduct = async (id) => {
            // ВАЖНО: список грузится через /admin/inventory, который возвращает
            // только маркетинговый минимум (без attributeValues и images).
            // Если открывать модалку на этом «обрезке», то submit отправит
            // пустые characteristics/images, и бэкенд (полная замена списков)
            // сотрёт все характеристики и картинки. Поэтому подтягиваем
            // полный товар через /products/:id, где PRODUCT_INCLUDE отдаёт всё.
            try {
                const res = await fetch(`${window.__API_URL__}/products/${id}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!res.ok) {
                    throw new Error(`HTTP ${res.status}`);
                }
                const fullProduct = await res.json();
                showAddProductModal(fullProduct);
            } catch (err) {
                console.error('Не удалось загрузить полные данные товара', err);
                // Фолбэк: открываем на том, что есть, чтобы хотя бы стоки/цены
                // можно было поправить. Логируем, чтобы заметить проблему.
                const product = products.find(p => p.id === id);
                if (product) showAddProductModal(product);
            }
        };

    } catch (err) {
        console.error(err);
        container.innerHTML = `<div style="padding: 40px; text-align: center; color: #e53e3e;">Не удалось загрузить товары</div>`;
    }
}

function showAddProductModal(existingProduct = null) {
    const old = document.querySelector('.modal-overlay');
    if (old) old.remove();

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';

    const isEdit = !!existingProduct;
    const title   = isEdit ? 'Редактировать товар' : 'Добавить новый товар';
    const btnText = isEdit ? 'Сохранить изменения' : 'Добавить';

    // Получаем список всех товаров для автодополнения (уже загружены в renderProductsTab)
    const allProducts = window._cachedProducts || [];

    const costVal  = existingProduct?.costPrice != null ? Number(existingProduct.costPrice) : '';
    const priceVal = existingProduct?.price != null ? Number(existingProduct.price) : '';

    overlay.innerHTML = `
        <div class="modal-box modal-box-scroll" style="width:560px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
                <h3 style="margin:0;">${title}</h3>
                <button id="modal-close-prod" class="modal-close-btn"><i class="fa-solid fa-xmark"></i></button>
            </div>

            <div class="modal-row">
                <!-- Название с автодополнением -->
                <div class="modal-field" style="position:relative;">
                    <label>Название товара</label>
                    <input type="text" id="m-prod-name" value="${existingProduct?.name || ''}" placeholder="Начните вводить название..." autocomplete="off">
                    <div id="m-name-dropdown" style="display:none; position:absolute; top:100%; left:0; right:0; z-index:200; max-height:200px; overflow-y:auto; box-shadow:0 4px 12px rgba(0,0,0,0.2); border-radius:0 0 8px 8px;"></div>
                </div>
                <!-- Артикул с автодополнением -->
                <div class="modal-field" style="position:relative;">
                    <label>Артикул</label>
                    <input type="text" id="m-prod-sku" value="${existingProduct?.sku || ''}" placeholder="SKU" autocomplete="off">
                    <div id="m-sku-dropdown" style="display:none; position:absolute; top:100%; left:0; right:0; z-index:200; max-height:200px; overflow-y:auto; box-shadow:0 4px 12px rgba(0,0,0,0.2); border-radius:0 0 8px 8px;"></div>
                </div>
            </div>

            <div class="modal-row">
                <div class="modal-field">
                    <label>Категория</label>
                    <select id="m-prod-cat" required>
                        <option value="" disabled hidden ${!existingProduct ? 'selected' : ''}>Выберите категорию...</option>
                        ${(window._cachedCategories || []).map(c => {
                            // categoryId приходит из /products/:id; category.id — фолбэк,
                            // если кто-то открыл модалку на «обрезке» из /admin/inventory.
                            const currentCatId = existingProduct?.categoryId ?? existingProduct?.category?.id;
                            return `<option value="${c.id}" ${currentCatId === c.id ? 'selected' : ''}>${c.name}</option>`;
                        }).join('')}
                    </select>
                </div>
                <div class="modal-field">
                    <label>Количество на складе</label>
                    <input type="number" id="m-prod-stock" value="${existingProduct?.stockQuantity ?? ''}" min="0" placeholder="0">
                </div>
            </div>

            <div class="modal-row">
                <div class="modal-field">
                    <label>Закупочная цена (₽)</label>
                    <input type="number" id="m-prod-cost" value="${costVal}" readonly style="opacity:0.7; cursor:not-allowed; background:rgba(0,0,0,0.05);" placeholder="Автозаполнение">
                </div>
                <div class="modal-field">
                    <label>Розничная цена (₽)</label>
                    <input type="number" id="m-prod-price" value="${priceVal}" min="0" step="0.01" placeholder="0.00">
                    <div id="m-price-hint" style="font-size:11px; color:#6b7280; margin-top:4px;"></div>
                </div>
            </div>

            <div class="modal-field">
                <label>Описание</label>
                <textarea id="m-prod-desc" rows="3" placeholder="Краткое описание товара">${existingProduct?.description || ''}</textarea>
            </div>

            <!-- ── Галерея изображений ─────────────────────────────────── -->
            <div class="modal-field">
                <label style="display:flex; align-items:center; justify-content:space-between;">
                    <span>Галерея изображений</span>
                    <button type="button" class="btn-secondary" id="m-add-image" style="padding:4px 10px; border-radius:6px; border:1px solid var(--border-color); cursor:pointer; font-size:12px;">
                        <i class="fa-solid fa-plus"></i> Добавить фото
                    </button>
                </label>
                <div id="m-prod-gallery" style="display:flex; flex-direction:column; gap:8px; margin-top:8px;"></div>
                <div style="font-size:11px; color:var(--text-muted); margin-top:6px;">
                    Главная картинка отмечается радио-кнопкой и автоматически сохранится в поле <code>imageUrl</code> для совместимости с сайтом.
                </div>
            </div>

            <!-- ── Характеристики ─────────────────────────────────────── -->
            <div class="modal-field">
                <label style="display:flex; align-items:center; justify-content:space-between;">
                    <span>Характеристики</span>
                    <button type="button" class="btn-secondary" id="m-add-char" style="padding:4px 10px; border-radius:6px; border:1px solid var(--border-color); cursor:pointer; font-size:12px;">
                        <i class="fa-solid fa-plus"></i> Добавить характеристику
                    </button>
                </label>
                <div id="m-prod-characteristics" style="display:flex; flex-direction:column; gap:8px; margin-top:8px;"></div>
            </div>

            <div id="m-prod-error" style="color:#dc2626; font-size:13px; margin-top:8px; text-align: center; display:none;"></div>

            <button class="btn-primary" style="width:100%; justify-content:center; padding:12px; font-size:16px; margin-top:20px;" id="modal-submit-product">${btnText}</button>
        </div>
    `;

    document.body.appendChild(overlay);


    document.getElementById('modal-close-prod').addEventListener('click', () => overlay.remove());

    // ── Ссылки на поля ────────────────────────────────────────────────────────
    const nameInput     = document.getElementById('m-prod-name');
    const skuInput      = document.getElementById('m-prod-sku');
    const stockInput    = document.getElementById('m-prod-stock');
    const costInput     = document.getElementById('m-prod-cost');
    const priceInput    = document.getElementById('m-prod-price');
    const nameDropdown  = document.getElementById('m-name-dropdown');
    const skuDropdown   = document.getElementById('m-sku-dropdown');
    const priceHint     = document.getElementById('m-price-hint');
    const galleryEl     = document.getElementById('m-prod-gallery');
    const charsEl       = document.getElementById('m-prod-characteristics');
    const errEl         = document.getElementById('m-prod-error');
    const submitBtnEl   = document.getElementById('modal-submit-product');

    // Экранирование для безопасной вставки в атрибут value="..."
    // Важно для значений вроде `27"` (диагональ экрана) или URL с & и кавычками.
    const escapeAttr = (v) => String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    // ── Блокировка кнопки «Сохранить» на время фоновых аплоадов ──────────────
    let uploadsInFlight = 0;
    const submitOriginalHtml = submitBtnEl.innerHTML;
    function setUploadsInFlight(delta) {
        uploadsInFlight = Math.max(0, uploadsInFlight + delta);
        if (uploadsInFlight > 0) {
            submitBtnEl.disabled = true;
            submitBtnEl.dataset.uploading = '1';
            submitBtnEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Загрузка изображения…`;
        } else {
            submitBtnEl.disabled = false;
            delete submitBtnEl.dataset.uploading;
            submitBtnEl.innerHTML = submitOriginalHtml;
        }
    }

    // ── Галерея: добавление/удаление ряда + единственный isMain ──────────────
    function addImageRow(image = {}) {
        const row = document.createElement('div');
        row.className = 'm-image-row';
        row.style.cssText = 'display:flex; gap:6px; align-items:center;';
        row.innerHTML = `
            <input type="text" class="m-img-url" placeholder="https://example.com/photo.jpg" value="${escapeAttr(image.url)}" style="flex:1;">
            <input type="number" class="m-img-order" min="0" placeholder="порядок" value="${image.sortOrder ?? ''}" style="width:80px;" title="Порядок отображения (sortOrder)">
            <button type="button" class="btn-secondary m-img-upload" title="Загрузить файл с компьютера" style="white-space:nowrap; padding:0 10px; border-radius:6px; border:1px solid var(--border-color); cursor:pointer;">
                <i class="fa-solid fa-upload"></i>
            </button>
            <input type="file" class="m-img-file" accept="image/*" style="display:none;">
            <label style="display:flex; align-items:center; gap:4px; font-size:12px; color:var(--text-secondary); white-space:nowrap; cursor:pointer;">
                <input type="radio" name="m-img-main" class="m-img-main" ${image.isMain ? 'checked' : ''}>
                Главная
            </label>
            <button type="button" class="btn-icon-sm btn-danger m-img-del" title="Удалить">
                <i class="fa-regular fa-trash-can"></i>
            </button>
        `;

        const urlInput  = row.querySelector('.m-img-url');
        const fileInput = row.querySelector('.m-img-file');
        const uploadBtn = row.querySelector('.m-img-upload');

        // Открываем диалог выбора файла
        uploadBtn.addEventListener('click', () => fileInput.click());

        // Загрузка через POST /files/upload → URL в текстовое поле
        fileInput.addEventListener('change', async () => {
            const file = fileInput.files?.[0];
            if (!file) return;

            const token = localStorage.getItem('adminToken');
            const fd = new FormData();
            fd.append('file', file);

            // UI: блокируем кнопку и помечаем спиннером прямо в строке
            setUploadsInFlight(+1);
            const prevPlaceholder = urlInput.placeholder;
            urlInput.disabled    = true;
            urlInput.placeholder = 'Загрузка…';
            uploadBtn.disabled   = true;
            uploadBtn.innerHTML  = '<i class="fa-solid fa-spinner fa-spin"></i>';

            try {
                const res = await fetch(window.__API_URL__ + '/files/upload', {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}` },
                    body: fd,
                });
                if (!res.ok) {
                    const data = await res.json().catch(() => ({}));
                    throw new Error(data.message || `Ошибка загрузки (HTTP ${res.status})`);
                }
                const { url } = await res.json();
                if (!url) throw new Error('Сервер не вернул URL загруженного файла');
                urlInput.value = url;
                errEl.style.display = 'none';
            } catch (err) {
                errEl.textContent = `Не удалось загрузить файл: ${err.message}`;
                errEl.style.display = 'block';
            } finally {
                urlInput.disabled    = false;
                urlInput.placeholder = prevPlaceholder;
                uploadBtn.disabled   = false;
                uploadBtn.innerHTML  = '<i class="fa-solid fa-upload"></i>';
                fileInput.value      = ''; // позволяем выбрать тот же файл повторно
                setUploadsInFlight(-1);
            }
        });

        row.querySelector('.m-img-del').addEventListener('click', () => {
            row.remove();
            // Если удалили главную — назначаем главной первую оставшуюся
            ensureMainImage();
        });
        galleryEl.appendChild(row);
    }

    function ensureMainImage() {
        const radios = galleryEl.querySelectorAll('.m-img-main');
        if (!radios.length) return;
        const hasChecked = Array.from(radios).some((r) => r.checked);
        if (!hasChecked) radios[0].checked = true;
    }

    // ── Характеристики: добавление/удаление ряда ─────────────────────────────
    // Существующие характеристики рендерятся теми же редактируемыми полями,
    // что и новые. При сохранении бэкенд полностью пересоздаёт список, так что
    // изменения в этих инпутах просто перезапишут старые данные.
    function addCharRow(char = {}) {
        const row = document.createElement('div');
        row.className = 'm-char-row';
        row.style.cssText = 'display:flex; gap:6px; align-items:center;';
        row.innerHTML = `
            <input type="text" class="m-char-name" placeholder="Название (например, RAM)" value="${escapeAttr(char.name)}" style="flex:1;">
            <input type="text" class="m-char-value" placeholder="Значение (например, 16 ГБ)" value="${escapeAttr(char.value)}" style="flex:1;">
            <button type="button" class="btn-icon-sm btn-danger m-char-del" title="Удалить">
                <i class="fa-regular fa-trash-can"></i>
            </button>
        `;
        row.querySelector('.m-char-del').addEventListener('click', () => row.remove());
        charsEl.appendChild(row);
    }

    // ── Инициализация: предзаполнение из existingProduct ──────────────────────
    if (existingProduct?.images?.length) {
        // Сортируем по sortOrder, потом ставим существующий isMain (или первую)
        const sorted = [...existingProduct.images].sort(
            (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
        );
        sorted.forEach((img) => addImageRow({
            url: img.url,
            isMain: img.isMain,
            sortOrder: img.sortOrder,
        }));
        ensureMainImage();
    } else if (existingProduct?.imageUrl) {
        // Legacy-товар без записей в ProductImage — мигрируем единственное фото
        addImageRow({ url: existingProduct.imageUrl, isMain: true, sortOrder: 0 });
    }

    if (existingProduct?.attributeValues?.length) {
        existingProduct.attributeValues.forEach((av) => addCharRow({
            name: av.attribute?.name || '',
            value: av.value,
        }));
    }

    // Кнопки добавления новых строк
    document.getElementById('m-add-image').addEventListener('click', () => {
        addImageRow();
        ensureMainImage();
    });
    document.getElementById('m-add-char').addEventListener('click', () => addCharRow());

    function fillFromProduct(prod) {
        nameInput.value  = prod.name  || '';
        skuInput.value   = prod.sku   || '';
        
        // Автозаполнение категории и остатка
        const catSelect = document.getElementById('m-prod-cat');
        if (prod.categoryId || prod.category?.id) {
            catSelect.value = prod.categoryId || prod.category.id;
        }
        
        if (prod.stockQuantity !== undefined) {
            stockInput.value = prod.stockQuantity;
        }

        const cost  = prod.costPrice != null ? Number(prod.costPrice) : '';
        const price = prod.price     != null ? Number(prod.price)     : '';
        costInput.value  = cost;
        priceInput.value = price;
        
        priceHint.textContent = cost ? `Минимальная цена: ${Number(cost).toLocaleString('ru-RU')} ₽` : '';
        nameDropdown.style.display = 'none';
        skuDropdown.style.display  = 'none';
    }

    function renderDropdown(dropdown, items, onSelect) {
        if (!items.length) { dropdown.style.display = 'none'; return; }
        dropdown.innerHTML = items.slice(0, 8).map(p => `
            <div class="m-suggestion" data-id="${p.id}">
                <div style="font-weight:600;">${p.name}</div>
                <div class="sugg-meta">${p.sku || ''}${p.category?.name ? ' · ' + p.category.name : ''}</div>
            </div>
        `).join('');
        dropdown.style.display = 'block';
        dropdown.querySelectorAll('.m-suggestion').forEach(item => {
            item.addEventListener('mousedown', (e) => {
                e.preventDefault();
                const prod = allProducts.find(p => p.id === Number(item.dataset.id));
                if (prod) { fillFromProduct(prod); onSelect && onSelect(); }
            });
        });
    }

    nameInput.addEventListener('input', () => {
        const q = nameInput.value.toLowerCase();
        if (!q) { nameDropdown.style.display = 'none'; return; }
        renderDropdown(nameDropdown, allProducts.filter(p =>
            p.name.toLowerCase().includes(q) || (p.sku && p.sku.toLowerCase().includes(q))
        ));
    });
    nameInput.addEventListener('blur',  () => setTimeout(() => { nameDropdown.style.display = 'none'; }, 150));

    skuInput.addEventListener('input', () => {
        const q = skuInput.value.toLowerCase();
        if (!q) { skuDropdown.style.display = 'none'; return; }
        renderDropdown(skuDropdown, allProducts.filter(p =>
            (p.sku && p.sku.toLowerCase().includes(q)) || p.name.toLowerCase().includes(q)
        ));
    });
    skuInput.addEventListener('blur', () => setTimeout(() => { skuDropdown.style.display = 'none'; }, 150));

    // ── Обновление подсказки при изменении закупочной цены ───────────────────
    costInput.addEventListener('input', () => {
        const cost = parseFloat(costInput.value) || 0;
        priceHint.textContent = cost > 0 ? `Минимальная цена: ${cost.toLocaleString('ru-RU')} ₽` : '';
    });

    // ── Валидация: розница >= закупка ────────────────────────────────────────
    priceInput.addEventListener('change', () => {
        const cost  = parseFloat(costInput.value)  || 0;
        const price = parseFloat(priceInput.value) || 0;
        if (cost > 0 && price < cost) {
            priceInput.value = costInput.value;
            const errEl = document.getElementById('m-prod-error');
            errEl.textContent = '⚠️ Цена не может быть ниже закупочной — установлена минимальная.';
            errEl.style.display = 'block';
            setTimeout(() => { errEl.style.display = 'none'; }, 3000);
        }
    });

    // ── Сохранение ────────────────────────────────────────────────────────────
    document.getElementById('modal-submit-product')?.addEventListener('click', async () => {
        const token   = localStorage.getItem('adminToken');
        const errEl   = document.getElementById('m-prod-error');
        const cost    = parseFloat(costInput.value)  || 0;
        const price   = parseFloat(priceInput.value) || 0;
        const stockQuantity = parseInt(stockInput.value) || 0;

        // Страховка: пока идут аплоады, не даём сохранить
        if (uploadsInFlight > 0) {
            errEl.textContent = 'Дождитесь окончания загрузки изображений…';
            errEl.style.display = 'block';
            return;
        }

        if (price <= cost) {
            errEl.textContent = 'Розничная цена должна быть строго больше закупочной!';
            errEl.style.display = 'block';
            return;
        }

        // ── Собираем галерею ─────────────────────────────────────────────────
        // Бэкенд сам синхронизирует Product.imageUrl с url главной картинки.
        const images = Array.from(galleryEl.querySelectorAll('.m-image-row'))
            .map((row, idx) => {
                const url = row.querySelector('.m-img-url').value.trim();
                if (!url) return null;
                const sortRaw = row.querySelector('.m-img-order').value;
                return {
                    url,
                    isMain: row.querySelector('.m-img-main').checked,
                    sortOrder: sortRaw === '' ? idx : parseInt(sortRaw, 10) || 0,
                };
            })
            .filter(Boolean);

        // ── Собираем характеристики ──────────────────────────────────────────
        const characteristics = Array.from(charsEl.querySelectorAll('.m-char-row'))
            .map((row) => ({
                name: row.querySelector('.m-char-name').value.trim(),
                value: row.querySelector('.m-char-value').value.trim(),
            }))
            .filter((c) => c.name && c.value);

        const categoryIdRaw = document.getElementById('m-prod-cat').value;
        const categoryId    = parseInt(categoryIdRaw, 10);
        if (!Number.isFinite(categoryId)) {
            errEl.textContent = 'Выберите категорию товара';
            errEl.style.display = 'block';
            return;
        }

        const data = {
            name:          nameInput.value.trim(),
            sku:           skuInput.value.trim(),
            categoryId,
            price,
            costPrice:     cost,
            stockQuantity,
            description:   document.getElementById('m-prod-desc').value,
            images,           // [{url, isMain, sortOrder}]
            characteristics,  // [{name, value}]
            isActive:      stockQuantity > 0,
        };

        if (stockQuantity <= 0 && !isEdit) {
            errEl.textContent = '❌ Нельзя добавить в продажу товар с нулевым остатком!';
            errEl.style.display = 'block';
            return;
        }

        if (!data.name) {
            errEl.textContent = 'Укажите название товара';
            errEl.style.display = 'block';
            return;
        }
        if (!data.sku) {
            errEl.textContent = 'Артикул (SKU) обязателен';
            errEl.style.display = 'block';
            return;
        }

        try {
            const method = isEdit ? 'PATCH' : 'POST';
            const url    = isEdit
                ? `${window.__API_URL__}/products/${existingProduct.id}`
                : window.__API_URL__ + '/products';

            const res = await fetch(url, {
                method,
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                const msg = Array.isArray(errorData.message) ? errorData.message[0] : (errorData.message || 'Ошибка сохранения');
                throw new Error(msg);
            }

            overlay.remove();
            renderProductsTab(document.getElementById('content-area'));
        } catch (err) {
            errEl.textContent = err.message;
            errEl.style.display = 'block';
        }
    });
}

