// ========================================
// Inventory Module (Async - Supabase)
// ========================================

const InventoryModule = {
    currentCity: 'all',
    _cachedInventory: [],

    _initialized: false,

    init() {
        if (this._initialized) return;
        this._initialized = true;
        this.bindEvents();
    },

    bindEvents() {
        // City tabs
        document.querySelectorAll('.city-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                document.querySelectorAll('.city-tab').forEach(t => t.classList.remove('active'));
                e.target.classList.add('active');
                this.currentCity = e.target.dataset.city;
                this.render();
            });
        });

        // Update stock button
        document.getElementById('btnUpdateStock').addEventListener('click', () => {
            this.openStockModal();
        });

        // History button
        document.getElementById('btnInventoryHistory').addEventListener('click', () => {
            this.openHistoryModal();
        });

        // Stock form submission
        document.getElementById('formStock').addEventListener('submit', (e) => {
            e.preventDefault();
            this.updateStock();
        });

        // Modal close buttons
        document.querySelectorAll('[data-close="modalStock"]').forEach(btn => {
            btn.addEventListener('click', () => Utils.closeModal('modalStock'));
        });

        document.querySelectorAll('[data-close="modalInventoryHistory"]').forEach(btn => {
            btn.addEventListener('click', () => Utils.closeModal('modalInventoryHistory'));
        });

        // History filters
        this.bindHistoryFilters();

        // Inventory filters
        this.bindInventoryFilters();
    },

    bindInventoryFilters() {
        const searchInput = document.getElementById('invSearchInput');
        const sortSelect = document.getElementById('invSortSelect');
        const sortCostSelect = document.getElementById('invSortCostSelect');
        const categorySelect = document.getElementById('invCategorySelect');
        const clearBtn = document.getElementById('btnClearInvFilters');

        if (searchInput) {
            searchInput.addEventListener('input', () => this.applyFilters());
        }
        if (sortSelect) {
            sortSelect.addEventListener('change', (e) => {
                if (sortCostSelect && e.target.value !== 'default') {
                    sortCostSelect.value = 'default';
                }
                this.applyFilters();
            });
        }
        if (sortCostSelect) {
            sortCostSelect.addEventListener('change', (e) => {
                if (sortSelect && e.target.value !== 'default') {
                    sortSelect.value = 'default';
                }
                this.applyFilters();
            });
        }
        if (categorySelect) {
            categorySelect.addEventListener('change', () => this.applyFilters());
        }
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                if (searchInput) searchInput.value = '';
                if (sortSelect) sortSelect.value = 'default';
                if (sortCostSelect) sortCostSelect.value = 'default';
                if (categorySelect) categorySelect.value = '';
                this.applyFilters();
            });
        }
    },

    async render() {
        const [inventory, products] = await Promise.all([
            Database.getInventoryByCity(this.currentCity),
            Database.getProducts()
        ]);
        
        this._cachedInventory = inventory;
        this._cachedProducts = products;

        // Populate category filter
        this.populateCategories(inventory);

        // Apply current filters & render
        this.applyFilters();
    },

    populateCategories(inventory) {
        const categorySelect = document.getElementById('invCategorySelect');
        if (!categorySelect) return;

        const currentVal = categorySelect.value;
        const categories = [...new Set(
            inventory
                .map(i => i.category)
                .filter(c => c && c.trim() !== '')
        )].sort();

        categorySelect.innerHTML = '<option value="">Todas las categorías</option>';
        categories.forEach(cat => {
            const opt = document.createElement('option');
            opt.value = cat;
            opt.textContent = cat;
            categorySelect.appendChild(opt);
        });

        // Restore selection if still valid
        if (currentVal && categories.includes(currentVal)) {
            categorySelect.value = currentVal;
        }
    },

    applyFilters() {
        const searchVal = (document.getElementById('invSearchInput')?.value || '').toLowerCase().trim();
        const sortVal = document.getElementById('invSortSelect')?.value || 'default';
        const sortCostVal = document.getElementById('invSortCostSelect')?.value || 'default';
        const categoryVal = document.getElementById('invCategorySelect')?.value || '';

        let filtered = [...this._cachedInventory];

        // Filter by search
        if (searchVal) {
            filtered = filtered.filter(item =>
                (item.productName || '').toLowerCase().includes(searchVal) ||
                (item.sku || '').toLowerCase().includes(searchVal)
            );
        }

        // Filter by category
        if (categoryVal) {
            filtered = filtered.filter(item => item.category === categoryVal);
        }

        // Render stats before sorting
        this.renderStats(filtered);

        // Sort
        const getCostVal = (item) => {
            const product = (this._cachedProducts || []).find(p => p.id === item.productId);
            if (product && typeof window.ProductsModule !== 'undefined' && typeof window.ProductsModule.getRealCost === 'function') {
                return window.ProductsModule.getRealCost(product);
            }
            const rawCost = item.cost || (product ? product.cost : 0) || 0;
            return rawCost * 40000;
        };

        const activeSort = sortCostVal !== 'default' ? sortCostVal : sortVal;

        switch (activeSort) {
            case 'stock-desc':
                filtered.sort((a, b) => b.available - a.available);
                break;
            case 'stock-asc':
                filtered.sort((a, b) => a.available - b.available);
                break;
            case 'name-asc':
                filtered.sort((a, b) => (a.productName || '').localeCompare(b.productName || ''));
                break;
            case 'name-desc':
                filtered.sort((a, b) => (b.productName || '').localeCompare(a.productName || ''));
                break;
            case 'cost-desc':
                filtered.sort((a, b) => getCostVal(b) - getCostVal(a));
                break;
            case 'cost-asc':
                filtered.sort((a, b) => getCostVal(a) - getCostVal(b));
                break;
            case 'val-desc':
                filtered.sort((a, b) => (getCostVal(b) * b.available) - (getCostVal(a) * a.available));
                break;
            default:
                break;
        }

        this.renderItems(filtered);
    },

    renderStats(inventory) {
        if (!document.getElementById('inventoryStatsGrid')) return;

        const totalItems = inventory.length;
        const totalUnits = inventory.reduce((sum, i) => sum + (i.available || 0), 0);
        const lowStockItems = inventory.filter(i => i.isLowStock || (i.available <= (i.minStock || 0))).length;
        
        const totalCost = inventory.reduce((sum, item) => {
            const product = (this._cachedProducts || []).find(p => p.id === item.productId);
            let itemCost;
            
            if (product && typeof window.ProductsModule !== 'undefined' && typeof window.ProductsModule.getRealCost === 'function') {
                itemCost = window.ProductsModule.getRealCost(product);
            } else {
                // Fallback to 40000 factor if module is missing or using raw cost
                const rawCost = item.cost || (product ? product.cost : 0) || 0;
                itemCost = rawCost * 40000;
            }
            return sum + (itemCost * (item.available || 0));
        }, 0);

        const elTotalItems = document.getElementById('invStatTotalItems');
        const elTotalUnits = document.getElementById('invStatTotalUnits');
        const elLowStock = document.getElementById('invStatLowStock');
        const elTotalCost = document.getElementById('invStatTotalCost');

        if (elTotalItems) elTotalItems.textContent = totalItems;
        if (elTotalUnits) elTotalUnits.textContent = totalUnits;
        if (elLowStock) elLowStock.textContent = lowStockItems;
        if (elTotalCost) elTotalCost.textContent = `$${totalCost.toFixed(2)}`;
    },

    renderItems(inventory) {
        const container = document.getElementById('inventoryGrid');
        const countEl = document.getElementById('inventoryCount');

        // Update counter
        if (countEl) {
            const total = this._cachedInventory.length;
            const shown = inventory.length;
            if (shown === total) {
                countEl.textContent = `${total} producto${total !== 1 ? 's' : ''} en inventario`;
            } else {
                countEl.textContent = `Mostrando ${shown} de ${total} productos`;
            }
        }

        if (inventory.length === 0) {
            container.innerHTML = `
                <div style="grid-column: 1 / -1; text-align: center; padding: 3rem; color: var(--text-muted);">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" style="margin-bottom: 1rem; opacity: 0.5;">
                        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                    </svg>
                    <p>${this._cachedInventory.length === 0
                        ? `No hay inventario registrado${this.currentCity !== 'all' ? ' en ' + this.currentCity : ''}`
                        : 'No hay productos que coincidan con los filtros'
                    }</p>
                    ${this._cachedInventory.length === 0 ? `
                        <button class="btn btn-primary" style="margin-top: 1rem;" onclick="InventoryModule.openStockModal()">
                            Agregar Stock
                        </button>
                    ` : ''}
                </div>
            `;
            return;
        }

        container.innerHTML = inventory.map(item => {
            const isLowStock = item.isLowStock || item.available <= item.minStock;
            const cityClass = (item.city || '').toLowerCase();

            // Stock progress bar
            // Reference: minStock is the floor. We use minStock * 3 as "full" to give a meaningful range
            const fullStock = Math.max(item.minStock * 3, item.available, 1);
            const pct = Math.min(100, Math.round((item.available / fullStock) * 100));
            let barColor, barLabel;
            if (pct >= 50) {
                barColor = 'var(--success, #22c55e)';
                barLabel = 'stock-high';
            } else if (pct >= 20) {
                barColor = '#f59e0b';
                barLabel = 'stock-mid';
            } else {
                barColor = 'var(--danger, #ef4444)';
                barLabel = 'stock-low';
            }

            const categoryHtml = item.category
                ? `<span class="inv-category-badge">${Utils.escapeHtml(item.category)}</span>`
                : '';

            // Calculate cost details
            const product = (this._cachedProducts || []).find(p => p.id === item.productId);
            let itemCost = 0;
            if (product && typeof window.ProductsModule !== 'undefined' && typeof window.ProductsModule.getRealCost === 'function') {
                itemCost = window.ProductsModule.getRealCost(product);
            } else {
                const rawCost = item.cost || (product ? product.cost : 0) || 0;
                itemCost = rawCost * 40000;
            }
            const totalItemCost = itemCost * (item.available || 0);

            const isAdmin = typeof window.AuthModule !== 'undefined' && window.AuthModule.currentUser?.role === 'admin';

            const costHtml = isAdmin ? `
                <div style="margin-top: 0.75rem; padding-top: 0.75rem; border-top: 1px solid var(--border); display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.8rem;">
                    <div style="display: flex; justify-content: space-between;">
                        <span style="color: var(--text-secondary);">Costo Unitario:</span>
                        <span style="color: var(--warning); font-weight: 600;">$${itemCost.toFixed(2)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between;">
                        <span style="color: var(--text-secondary);">Costo Total Stock:</span>
                        <span style="color: var(--success); font-weight: 700;">$${totalItemCost.toFixed(2)}</span>
                    </div>
                </div>
            ` : '';

            return `
                <div class="inventory-card ${isLowStock ? 'low-stock' : ''}">
                    <div class="inventory-header">
                        <div style="flex:1; min-width:0;">
                            <div class="inventory-product" title="${Utils.escapeHtml(item.productName)}">${Utils.escapeHtml(item.productName)}</div>
                            <div class="inventory-sku">${Utils.escapeHtml(item.sku)}</div>
                            ${categoryHtml}
                        </div>
                        <span class="city-badge ${cityClass}">${item.city}</span>
                    </div>

                    <div class="inventory-stats">
                        <div class="inventory-stat">
                            <div class="inventory-stat-value ${isLowStock ? 'warning' : ''}">${item.available}</div>
                            <div class="inventory-stat-label">Disponible</div>
                        </div>
                        <div class="inventory-stat">
                            <div class="inventory-stat-value">${item.reserved}</div>
                            <div class="inventory-stat-label">Reservado</div>
                        </div>
                        <div class="inventory-stat">
                            <div class="inventory-stat-value">${item.minStock}</div>
                            <div class="inventory-stat-label">Mínimo</div>
                        </div>
                    </div>

                    <!-- Stock progress bar -->
                    <div class="stock-progress-wrapper">
                        <div class="stock-progress-bar">
                            <div class="stock-progress-fill ${barLabel}" style="width: ${pct}%; background: ${barColor};"></div>
                        </div>
                        <span class="stock-progress-pct">${pct}%</span>
                    </div>

                    ${isLowStock ? `
                        <div style="margin-top: 0.75rem; padding: 0.4rem 0.75rem; background: var(--danger-light, rgba(239,68,68,0.1)); border-radius: var(--radius-sm); text-align: center;">
                            <span style="color: var(--danger, #ef4444); font-size: 0.75rem; font-weight: 600;">
                                ⚠ STOCK BAJO
                            </span>
                        </div>
                    ` : ''}

                    ${costHtml}

                    <div style="margin-top: 0.75rem; text-align: right;">
                        <button class="btn btn-icon btn-secondary" onclick="InventoryModule.deleteInventoryItem('${item.productId}', '${item.city}')" title="Eliminar del inventario" style="color: var(--danger);">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="3 6 5 6 21 6"></polyline>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            </svg>
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    },

    async deleteInventoryItem(productId, city) {
        if (confirm(`¿Está seguro de ELIMINAR el inventario de este producto en ${city}? Esta acción no se puede deshacer.`)) {
            try {
                await Database.deleteInventory(productId, city);
                Utils.showToast('Inventario eliminado correctamente', 'success');
                await this.render();
                App.updateDashboard();
            } catch (error) {
                console.error('Error deleting inventory:', error);
                Utils.showToast('Error al eliminar el inventario', 'error');
            }
        }
    },

    async openStockModal() {
        const form = document.getElementById('formStock');
        form.reset();

        // Populate products dropdown
        const productSelect = document.getElementById('stockProduct');
        const products = await Database.getProducts();
        const activeProducts = products.filter(p => p.active);

        productSelect.innerHTML = '<option value="">Seleccionar producto...</option>';
        activeProducts.forEach(product => {
            productSelect.innerHTML += `<option value="${product.id}">${product.name} (${product.sku})</option>`;
        });

        Utils.openModal('modalStock');
    },

    async updateStock() {
        const productId = document.getElementById('stockProduct').value;
        const city = document.getElementById('stockCity').value;
        const movementType = document.getElementById('stockMovementType').value;
        const quantity = parseInt(document.getElementById('stockQuantity').value);
        const reason = document.getElementById('stockReason').value.trim();
        const minStock = parseInt(document.getElementById('stockMinimum').value) || 5;

        if (!productId || !city || (isNaN(quantity) && movementType !== 'ajuste') || !reason) {
            Utils.showToast('Complete todos los campos requeridos', 'error');
            return;
        }

        // For adjustment, 0 is allowed. For others, must be > 0
        if (movementType !== 'ajuste' && quantity <= 0) {
            Utils.showToast('La cantidad debe ser mayor a 0', 'error');
            return;
        }

        try {
            // Get current stock
            const currentInventory = await Database.getInventoryByProduct(productId, city);
            const previousStock = currentInventory ? currentInventory.available : 0;

            let newStock;
            let actualQuantity; // This is the delta for history

            if (movementType === 'entrada') {
                actualQuantity = quantity;
                newStock = previousStock + quantity;
                await Database.updateInventory(productId, city, quantity, minStock, false);
            } else if (movementType === 'salida') {
                if (previousStock < quantity) {
                    Utils.showToast(`Stock insuficiente. Disponible: ${previousStock}`, 'error');
                    return;
                }
                actualQuantity = -quantity;
                newStock = previousStock - quantity;
                await Database.decreaseStock(productId, city, quantity);
            } else if (movementType === 'ajuste') {
                actualQuantity = quantity - previousStock;
                newStock = quantity;
                await Database.updateInventory(productId, city, quantity, minStock, true);
            }

            // Register movement in database
            try {
                await Database.registerInventoryMovement({
                    productId,
                    city,
                    movementType,
                    quantity: Math.abs(actualQuantity),
                    previousStock,
                    newStock,
                    reason
                });
            } catch (err) {
                console.warn('Could not register movement:', err);
            }

            Utils.closeModal('modalStock');
            let actionText = 'actualizado';
            if (movementType === 'entrada') actionText = 'agregado';
            else if (movementType === 'salida') actionText = 'retirado';
            else if (movementType === 'ajuste') actionText = 'corregido';

            Utils.showToast(`Stock ${actionText} correctamente.`, 'success');
            await this.render();
            App.updateDashboard();
        } catch (error) {
            console.error('Error updating stock:', error);
            Utils.showToast(String(error.message || '').startsWith('City not found') ? `La ciudad ${city} no existe en la base de datos. Ejecuta ${/maracaibo/i.test(city) ? 'supabase_cities_maracaibo.sql' : 'supabase_cities_mexico.sql'} en Supabase.` : 'Error al actualizar el stock', 'error');
        }
    },

    async getAvailableStock(productId, city) {
        const inventory = await Database.getInventoryByProduct(productId, city);
        return inventory ? inventory.available : 0;
    },

    async openHistoryModal() {
        // Clear filters
        document.getElementById('filterHistoryCity').value = '';
        document.getElementById('filterHistoryType').value = '';
        document.getElementById('filterHistoryDate').value = '';

        // Load history
        await this.loadHistory();
        Utils.openModal('modalInventoryHistory');
    },

    async loadHistory() {
        const cityFilter = document.getElementById('filterHistoryCity').value;
        const typeFilter = document.getElementById('filterHistoryType').value;
        const dateFilter = document.getElementById('filterHistoryDate').value;

        const filters = {};
        if (cityFilter) filters.city = cityFilter;
        if (typeFilter) filters.movementType = typeFilter;
        if (dateFilter) filters.date = dateFilter;

        const movements = await Database.getInventoryMovements(filters);
        this.renderHistoryTable(movements);
    },

    renderHistoryTable(movements) {
        const tbody = document.getElementById('inventoryHistoryTable');

        if (movements.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align: center; padding: 2rem; color: var(--text-muted);">
                        No se encontraron movimientos de inventario
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = movements.map(m => {
            const typeClass = m.movementType === 'entrada' ? 'success' : 'danger';
            const typeIcon = m.movementType === 'entrada' ? '➕' : '➖';
            const typeLabel = m.movementType === 'entrada' ? 'Entrada' : 'Salida';
            const cityClass = m.city.toLowerCase();

            return `
                <tr>
                    <td>${Utils.formatDate(m.createdAt, true)}</td>
                    <td>
                        <strong>${Utils.escapeHtml(m.productName)}</strong>
                        <br><small style="color: var(--text-muted);">${Utils.escapeHtml(m.sku)}</small>
                    </td>
                    <td><span class="city-badge ${cityClass}">${m.city}</span></td>
                    <td>
                        <span style="color: var(--${typeClass}); font-weight: 600;">
                            ${typeIcon} ${typeLabel}
                        </span>
                    </td>
                    <td><strong>${m.quantity}</strong></td>
                    <td>${m.previousStock}</td>
                    <td><strong>${m.newStock}</strong></td>
                    <td>${Utils.escapeHtml(m.reason || '')}</td>
                    <td>${Utils.escapeHtml(m.createdBy || 'Sistema')}</td>
                </tr>
            `;
        }).join('');
    },

    bindHistoryFilters() {
        const filterCity = document.getElementById('filterHistoryCity');
        const filterType = document.getElementById('filterHistoryType');
        const filterDate = document.getElementById('filterHistoryDate');

        if (filterCity) {
            filterCity.addEventListener('change', () => this.loadHistory());
        }
        if (filterType) {
            filterType.addEventListener('change', () => this.loadHistory());
        }
        if (filterDate) {
            filterDate.addEventListener('change', () => this.loadHistory());
        }
    }
};

// Make module available globally
window.InventoryModule = InventoryModule;
