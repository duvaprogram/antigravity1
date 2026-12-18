const GuidesModule = {
    _initialized: false,
    _eventsBound: false,
    currentGuideItems: [],
    allClients: [],
    allProducts: [],
    _cachedInventory: null,
    _cachedInventoryTime: 0,
    selectedCity: null,
    adjustingGuideId: null,
    currentNovedadGuideId: null,

    init() {
        if (this._initialized) return;
        this._initialized = true;
        try {
            this.bindEvents();
        } catch (e) {
            console.error('[GuidesModule] Error in bindEvents:', e);
        }
        // Preload clients and products in background on startup
        this.preloadData();
    },

    // Ensure events are bound (can be called multiple times safely)
    _ensureEventsBound() {
        if (this._eventsBound) return;
        try {
            this.bindEvents();
        } catch (e) {
            console.error('[GuidesModule] Error in _ensureEventsBound:', e);
        }
    },

    bindEvents() {
        if (this._eventsBound) return;
        this._eventsBound = true;

        // New guide button
        const btnNewGuide = document.getElementById('btnNewGuide');
        if (btnNewGuide) {
            btnNewGuide.addEventListener('click', () => {
                this.openGuideModal();
            });
        }

        // Guide form submission
        const formGuide = document.getElementById('formGuide');
        if (formGuide) {
            formGuide.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveGuide();
            });
        }

        // Client autocomplete search
        const clientSearchInput = document.getElementById('guideClientSearch');
        const clientSuggestionsEl = document.getElementById('clientSuggestions');
        if (clientSearchInput) {
            clientSearchInput.addEventListener('input', () => {
                this.searchClients(clientSearchInput.value);
            });

            clientSearchInput.addEventListener('focus', () => {
                this.searchClients(clientSearchInput.value || '');
            });

            clientSearchInput.addEventListener('click', () => {
                this.searchClients(clientSearchInput.value || '');
            });
        }

        if (clientSuggestionsEl) {
            clientSuggestionsEl.addEventListener('mousedown', (e) => {
                const item = e.target.closest('.autocomplete-item');
                if (item && item.dataset.id) {
                    e.preventDefault();
                    this.selectClient(item.dataset.id);
                }
            });
            clientSuggestionsEl.addEventListener('click', (e) => {
                const item = e.target.closest('.autocomplete-item');
                if (item && item.dataset.id) {
                    this.selectClient(item.dataset.id);
                }
            });
        }

        // Product autocomplete search
        const productSearchInput = document.getElementById('guideProductSearch');
        const productSuggestionsEl = document.getElementById('productSuggestions');
        if (productSearchInput) {
            productSearchInput.addEventListener('input', () => {
                this.searchProducts(productSearchInput.value);
            });

            productSearchInput.addEventListener('focus', () => {
                this.searchProducts(productSearchInput.value || '');
            });

            productSearchInput.addEventListener('click', () => {
                this.searchProducts(productSearchInput.value || '');
            });
        }

        if (productSuggestionsEl) {
            productSuggestionsEl.addEventListener('mousedown', (e) => {
                const item = e.target.closest('.autocomplete-item');
                if (item && item.dataset.id) {
                    e.preventDefault();
                    this.selectProduct(item.dataset.id);
                }
            });
            productSuggestionsEl.addEventListener('click', (e) => {
                const item = e.target.closest('.autocomplete-item');
                if (item && item.dataset.id) {
                    this.selectProduct(item.dataset.id);
                }
            });
        }

        // Fast Enter key on product search, price, and quantity
        const productQtyInput = document.getElementById('guideProductQty');
        if (productQtyInput) {
            productQtyInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.addProductToGuide();
                }
            });
        }

        const productPriceInput = document.getElementById('guideProductPrice');
        if (productPriceInput) {
            productPriceInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.addProductToGuide();
                }
            });
        }

        // Add product to guide
        const btnAddProduct = document.getElementById('btnAddProductToGuide');
        if (btnAddProduct) {
            btnAddProduct.addEventListener('click', () => {
                this.addProductToGuide();
            });
        }

        // Search guides
        const searchGuidesEl = document.getElementById('searchGuides');
        if (searchGuidesEl) {
            searchGuidesEl.addEventListener('input',
                Utils.debounce(() => this.filterGuides(), 300)
            );
        }

        // Filter by status
        const statusBtn = document.getElementById('filterGuideStatusBtn');
        const statusMenu = document.getElementById('filterGuideStatusMenu');
        if (statusBtn && statusMenu) {
            statusBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                statusMenu.style.display = statusMenu.style.display === 'none' ? 'block' : 'none';
            });
            statusMenu.addEventListener('click', (e) => e.stopPropagation());
            document.addEventListener('click', () => { statusMenu.style.display = 'none'; });
            statusMenu.querySelectorAll('.guide-status-check').forEach(cb => {
                cb.addEventListener('change', () => this.filterGuides());
            });
        }

        // Filter by country
        const filterCountryEl = document.getElementById('filterGuideCountry');
        if (filterCountryEl) {
            filterCountryEl.addEventListener('change', () => this.filterGuides());
        }

        // Filter by city
        const filterCityEl = document.getElementById('filterGuideCity');
        if (filterCityEl) {
            filterCityEl.addEventListener('change', () => this.filterGuides());
        }

        // Filter by payment method
        const filterPaymentEl = document.getElementById('filterGuidePayment');
        if (filterPaymentEl) {
            filterPaymentEl.addEventListener('change', () => this.filterGuides());
        }

        // Filter by date range
        const filterDateFromEl = document.getElementById('filterGuideDateFrom');
        if (filterDateFromEl) {
            filterDateFromEl.addEventListener('change', () => this.filterGuides());
        }
        const filterDateToEl = document.getElementById('filterGuideDateTo');
        if (filterDateToEl) {
            filterDateToEl.addEventListener('change', () => this.filterGuides());
        }
        
        // Filter by product
        const filterProductInput = document.getElementById('filterGuideProduct');
        if (filterProductInput) {
            filterProductInput.addEventListener('input', Utils.debounce(() => {
                this.filterGuides();
                this.searchFilterProducts(filterProductInput.value);
            }, 300));
            
            filterProductInput.addEventListener('focus', () => {
                if (filterProductInput.value.length >= 1) {
                    this.searchFilterProducts(filterProductInput.value);
                }
            });
        }

        // Quick filter by client channel (WhatsApp / Página Web / Otro)
        document.querySelectorAll('#guideOriginTabs .city-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                this.setOriginFilter(tab.dataset.origin || '');
                this.filterGuides();
            });
        });

        // Clear all filters
        const btnClearFilters = document.getElementById('btnClearFilters');
        if (btnClearFilters) {
            btnClearFilters.addEventListener('click', () => {
                this.setOriginFilter('');
                if (searchGuidesEl) searchGuidesEl.value = '';
                document.querySelectorAll('.guide-status-check').forEach(cb => { cb.checked = false; });
                if (filterCountryEl) filterCountryEl.value = '';
                if (filterCityEl) filterCityEl.value = '';
                if (filterPaymentEl) filterPaymentEl.value = '';
                if (filterDateFromEl) filterDateFromEl.value = '';
                if (filterDateToEl) filterDateToEl.value = '';
                if (filterProductInput) filterProductInput.value = '';
                this.filterGuides();
            });
        }

        // Modal close buttons
        document.querySelectorAll('[data-close="modalGuide"]').forEach(btn => {
            btn.addEventListener('click', () => Utils.closeModal('modalGuide'));
        });

        document.querySelectorAll('[data-close="modalGuideDetails"]').forEach(btn => {
            btn.addEventListener('click', () => Utils.closeModal('modalGuideDetails'));
        });

        document.querySelectorAll('[data-close="modalEditVePayment"]').forEach(btn => {
            btn.addEventListener('click', () => Utils.closeModal('modalEditVePayment'));
        });
        document.querySelectorAll('[data-close="modalAdjustShipping"]').forEach(btn => {
            btn.addEventListener('click', () => Utils.closeModal('modalAdjustShipping'));
        });

        document.querySelectorAll('[data-close="modalNovedadGestion"]').forEach(btn => {
            btn.addEventListener('click', () => Utils.closeModal('modalNovedadGestion'));
        });

        // Print guide
        const btnPrintGuide = document.getElementById('btnPrintGuide');
        if (btnPrintGuide) {
            btnPrintGuide.addEventListener('click', () => this.printGuide());
        }

        // Close autocomplete when clicking outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.autocomplete-container') && !e.target.closest('#filterGuideProduct') && !e.target.closest('#filterProductSuggestions')) {
                document.querySelectorAll('.autocomplete-suggestions').forEach(el => {
                    el.classList.remove('active');
                });
                const filterSugg = document.getElementById('filterProductSuggestions');
                if (filterSugg) filterSugg.style.display = 'none';
            }
        });

        // Handle keyboard navigation in autocomplete
        if (clientSearchInput) {
            clientSearchInput.addEventListener('keydown', (e) => {
                this.handleAutocompleteKeyboard(e, 'clientSuggestions');
            });
        }

        if (productSearchInput) {
            productSearchInput.addEventListener('keydown', (e) => {
                this.handleAutocompleteKeyboard(e, 'productSuggestions');
            });
        }

        console.log('[GuidesModule] Events bound successfully');
    },

    // Handle keyboard navigation in autocomplete
    handleAutocompleteKeyboard(e, suggestionsId) {
        const suggestions = document.getElementById(suggestionsId);
        if (!suggestions) return;
        const items = suggestions.querySelectorAll('.autocomplete-item:not(.disabled)');
        const activeItem = suggestions.querySelector('.autocomplete-item.active');
        let currentIndex = Array.from(items).indexOf(activeItem);

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                if (currentIndex < items.length - 1) {
                    items[currentIndex]?.classList.remove('active');
                    items[currentIndex + 1]?.classList.add('active');
                    items[currentIndex + 1]?.scrollIntoView({ block: 'nearest' });
                } else if (currentIndex === -1 && items.length > 0) {
                    items[0]?.classList.add('active');
                }
                break;
            case 'ArrowUp':
                e.preventDefault();
                if (currentIndex > 0) {
                    items[currentIndex]?.classList.remove('active');
                    items[currentIndex - 1]?.classList.add('active');
                    items[currentIndex - 1]?.scrollIntoView({ block: 'nearest' });
                }
                break;
            case 'Enter':
                e.preventDefault();
                if (activeItem) {
                    activeItem.click();
                } else if (items.length > 0) {
                    items[0].click();
                }
                break;
            case 'Escape':
                suggestions.classList.remove('active');
                break;
        }
    },

    // Search clients for autocomplete
    async searchClients(query) {
        const suggestionsEl = document.getElementById('clientSuggestions');
        if (!suggestionsEl) {
            console.warn('[GuidesModule] clientSuggestions element not found');
            return;
        }

        try {
            // Ensure data is loaded
            if (!this.allClients || this.allClients.length === 0) {
                suggestionsEl.innerHTML = '<div class="autocomplete-no-results">Cargando clientes...</div>';
                suggestionsEl.classList.add('active');
                try {
                    this.allClients = await Database.getClients();
                } catch (e) {
                    console.error('[GuidesModule] Error fetching clients:', e);
                    this.allClients = [];
                }
            }

            const queryNormalized = this._normalizeText(query || '');
            const searchWords = queryNormalized.split(/[\s\-]+/).filter(w => w.length > 0);
            let filtered = this.allClients || [];

            if (searchWords.length > 0) {
                filtered = filtered.filter(client => {
                    const name = (client.fullName || client.name || client.full_name || '');
                    const phone = (client.phone ? String(client.phone) : '');
                    const city = (client.city || '');
                    const address = (client.address || '');
                    const haystack = this._normalizeText(`${name} ${phone} ${city} ${address}`);
                    return searchWords.every(word => haystack.includes(word));
                });
            }

            filtered = filtered.slice(0, 25);

            if (filtered.length === 0) {
                suggestionsEl.innerHTML = '<div class="autocomplete-no-results">No se encontraron clientes</div>';
            } else {
                suggestionsEl.innerHTML = filtered.map(client => {
                    const name = client.fullName || client.name || client.full_name || 'Sin nombre';
                    const phone = client.phone ? String(client.phone) : '';
                    const city = client.city || '';
                    return `
                        <div class="autocomplete-item" data-id="${client.id}">
                            <div class="item-main">${queryNormalized.length >= 1 ? this.highlightMatch(name, query) : Utils.escapeHtml(name)}</div>
                            <div class="item-secondary">
                                ${phone ? `<span>📞 ${Utils.escapeHtml(phone)}</span>` : ''}
                                ${city ? `<span class="item-badge">${Utils.escapeHtml(city)}</span>` : ''}
                            </div>
                        </div>
                    `;
                }).join('');
            }

            suggestionsEl.classList.add('active');
            suggestionsEl.style.display = 'block';
        } catch (err) {
            console.error('[GuidesModule] Error in searchClients:', err);
        }
    },

    // Select a client from autocomplete
    async selectClient(clientId) {
        const client = (this.allClients || []).find(c => c.id === clientId) || await Database.getClient(clientId);
        if (!client) return;

        // Update hidden input and search field
        const clientHidden = document.getElementById('guideClient');
        const clientSearch = document.getElementById('guideClientSearch');
        const suggEl = document.getElementById('clientSuggestions');

        if (clientHidden) clientHidden.value = clientId;
        if (clientSearch) clientSearch.value = client.fullName;
        if (suggEl) suggEl.classList.remove('active');

        // Store selected city for product filtering
        this.selectedCity = client.city;
        this.refreshFormCurrency();

        // Show client info
        await this.onClientSelect(clientId);

        // Hide search field and show info
        if (clientSearch && clientSearch.parentElement) {
            clientSearch.parentElement.style.display = 'none';
        }
    },

    // Clear client selection
    clearClientSelection() {
        document.getElementById('guideClient').value = '';
        const searchInput = document.getElementById('guideClientSearch');
        if (searchInput) {
            searchInput.value = '';
            if (searchInput.parentElement) {
                searchInput.parentElement.style.display = 'block';
            }
        }
        document.getElementById('selectedClientInfo').style.display = 'none';
        const caracasFields = document.getElementById('caracasFields');
        if (caracasFields) caracasFields.style.display = 'none';
        this.selectedCity = null;
        this.refreshFormCurrency();

        // Clear product selection too since it depends on city
        this.clearProductSelection();
    },

    // Normalize text for flexible searching (lowercase, no accents)
    _normalizeText(str) {
        if (!str) return '';
        return String(str).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    },

    // Search products for autocomplete (instant and non-blocking)
    async searchProducts(query) {
        const suggestionsEl = document.getElementById('productSuggestions');
        if (!suggestionsEl) {
            console.warn('[GuidesModule] productSuggestions element not found');
            return;
        }

        try {
            // Ensure products are loaded
            if (!this.allProducts || this.allProducts.length === 0) {
                suggestionsEl.innerHTML = '<div class="autocomplete-no-results">Cargando productos...</div>';
                suggestionsEl.classList.add('active');
                try {
                    const products = await Database.getProducts();
                    this.allProducts = (products || []).filter(p => p.active !== false);
                } catch (e) {
                    console.error('[GuidesModule] Error fetching products:', e);
                    this.allProducts = [];
                }
            }

            const queryNormalized = this._normalizeText(query || '');
            const searchWords = queryNormalized.split(/[\s\-]+/).filter(w => w.length > 0);
            let filtered = this.allProducts || [];

            if (searchWords.length > 0) {
                filtered = filtered.filter(product => {
                    const haystack = this._normalizeText(`${product.name || ''} ${product.sku || ''} ${product.category || ''} ${product.description || ''}`);
                    return searchWords.every(word => haystack.includes(word));
                });
            }

            filtered = filtered.slice(0, 30);

            if (filtered.length === 0) {
                suggestionsEl.innerHTML = '<div class="autocomplete-no-results">No se encontraron productos</div>';
                suggestionsEl.classList.add('active');
                return;
            }

            // Use cached inventory if present, otherwise trigger background refresh without blocking
            if (!this._cachedInventory || (Date.now() - (this._cachedInventoryTime || 0) > 60000)) {
                Database.getInventory().then(inv => {
                    if (inv && inv.length > 0) {
                        this._cachedInventory = inv;
                        this._cachedInventoryTime = Date.now();
                    }
                }).catch(e => console.warn('Background inventory refresh error:', e));
            }

            const invMap = {};
            const targetCity = this.selectedCity;
            if (this._cachedInventory && Array.isArray(this._cachedInventory)) {
                this._cachedInventory.forEach(inv => {
                    if (inv.productId) {
                        if (!targetCity || inv.city === targetCity) {
                            invMap[inv.productId] = (invMap[inv.productId] || 0) + (inv.available || 0);
                        }
                    }
                });
            }

            suggestionsEl.innerHTML = filtered.map(product => {
                const hasStockData = this._cachedInventory && this._cachedInventory.length > 0;
                const stockVal = hasStockData ? (invMap[product.id] !== undefined ? invMap[product.id] : 0) : null;
                const stockClass = stockVal === null ? 'warning' : (stockVal > 5 ? 'success' : (stockVal > 0 ? 'warning' : 'danger'));
                const stockLabel = stockVal === null ? 'Stock: Verificando...' : (targetCity ? `Stock (${targetCity}): ${stockVal}` : `Stock: ${stockVal}`);
                const priceVal = parseFloat(product.price || 0);
                const name = product.name || 'Sin nombre';

                return `
                    <div class="autocomplete-item" data-id="${product.id}">
                        <div class="item-main">${queryNormalized.length >= 1 ? this.highlightMatch(name, query) : Utils.escapeHtml(name)}</div>
                        <div class="item-secondary">
                            <span>💵 ${Utils.formatCurrency(priceVal, Utils.currencyForCity(targetCity))}</span>
                            <span class="item-badge ${stockClass}">${stockLabel}</span>
                            ${product.sku ? `<span style="color: var(--text-muted);">SKU: ${Utils.escapeHtml(product.sku)}</span>` : ''}
                        </div>
                    </div>
                `;
            }).join('');

            suggestionsEl.classList.add('active');
            suggestionsEl.style.display = 'block';
        } catch (err) {
            console.error('[GuidesModule] Error in searchProducts:', err);
        }
    },

    // Select a product from autocomplete
    async selectProduct(productId, productName = null, price = null) {
        let product = (this.allProducts || []).find(p => p.id === productId);
        if (!product && productId) {
            try {
                product = await Database.getProduct(productId);
            } catch (e) {
                console.warn('Error fetching single product:', e);
            }
        }

        const name = productName || (product ? product.name : '');
        const unitPrice = (price !== null && price !== undefined) ? price : (product ? (product.price || 0) : 0);

        const prodSelect = document.getElementById('guideProductSelect');
        const prodSearch = document.getElementById('guideProductSearch');
        const prodPrice = document.getElementById('guideProductPrice');
        const prodQty = document.getElementById('guideProductQty');
        const suggEl = document.getElementById('productSuggestions');

        if (prodSelect) prodSelect.value = productId || (product ? product.id : '');
        if (prodSearch) prodSearch.value = name;
        if (prodPrice) prodPrice.value = (unitPrice !== undefined && unitPrice !== null) ? unitPrice : 0;
        if (prodQty && (!prodQty.value || parseInt(prodQty.value) < 1)) {
            prodQty.value = '1';
        }
        if (suggEl) suggEl.classList.remove('active');

        // Show stock info
        const stockEl = document.getElementById('selectedProductStock');
        if (stockEl) {
            let availableStock = null;
            const city = this.selectedCity;
            if (this._cachedInventory && Array.isArray(this._cachedInventory)) {
                const invItem = this._cachedInventory.find(i => i.productId === (productId || (product && product.id)) && (!city || i.city === city));
                if (invItem) availableStock = invItem.available;
            }
            const cityLabel = city ? ` (${city})` : '';
            stockEl.textContent = `Stock disponible${cityLabel}: ${availableStock !== null ? availableStock : 'Consultando...'}`;
            stockEl.style.display = 'inline';
        }

        // Focus and select quantity input for fast adding
        if (prodQty) {
            prodQty.focus();
            prodQty.select();
        }
    },

    // Clear product selection
    clearProductSelection() {
        const prodSelect = document.getElementById('guideProductSelect');
        const prodSearch = document.getElementById('guideProductSearch');
        const prodPrice = document.getElementById('guideProductPrice');
        const stockEl = document.getElementById('selectedProductStock');

        if (prodSelect) prodSelect.value = '';
        if (prodSearch) prodSearch.value = '';
        if (prodPrice) prodPrice.value = '';
        if (stockEl) stockEl.style.display = 'none';
    },

    // Predictive search for product filter
    async searchFilterProducts(query) {
        const suggestionsEl = document.getElementById('filterProductSuggestions');
        if (!suggestionsEl) return;
        
        if (!query || query.length < 1) {
            suggestionsEl.style.display = 'none';
            return;
        }

        if (!this.allProducts || this.allProducts.length === 0) {
            try {
                const products = await Database.getProducts();
                this.allProducts = (products || []).filter(p => p.active !== false);
            } catch (e) {
                this.allProducts = [];
            }
        }

        const queryLower = query.toLowerCase().trim();
        let filtered = (this.allProducts || []).filter(product =>
            (product.name && product.name.toLowerCase().includes(queryLower)) ||
            (product.sku && product.sku.toLowerCase().includes(queryLower))
        ).slice(0, 15);

        if (filtered.length === 0) {
            suggestionsEl.innerHTML = '<div style="padding: 0.5rem; color: var(--text-muted); font-size: 0.85rem;">No se encontraron productos</div>';
        } else {
            suggestionsEl.innerHTML = filtered.map(product => `
                <div class="autocomplete-item" style="padding: 0.5rem; cursor: pointer; border-bottom: 1px solid var(--border); font-size: 0.85rem;" 
                    onclick="document.getElementById('filterGuideProduct').value = '${Utils.escapeHtml(product.name)}'; document.getElementById('filterProductSuggestions').style.display = 'none'; GuidesModule.filterGuides();">
                    ${this.highlightMatch(product.name, query)}
                </div>
            `).join('');
        }
        suggestionsEl.style.display = 'block';
    },

    // Highlight matching text
    highlightMatch(text, query) {
        if (!text) return '';
        if (!query) return Utils.escapeHtml(String(text));
        try {
            const safeText = String(text);
            const safeQuery = String(query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(`(${safeQuery})`, 'gi');
            return Utils.escapeHtml(safeText).replace(regex, '<span class="autocomplete-highlight">$1</span>');
        } catch (e) {
            return Utils.escapeHtml(String(text));
        }
    },

    async render() {
        await this.filterGuides();
        await this.loadNovedadesPanel();
    },

    getOriginFilter() {
        return document.querySelector('#guideOriginTabs .city-tab.active')?.dataset.origin || '';
    },

    setOriginFilter(origin) {
        document.querySelectorAll('#guideOriginTabs .city-tab').forEach(tab => {
            tab.classList.toggle('active', (tab.dataset.origin || '') === origin);
        });
    },

    async filterGuides() {
        const searchQuery = document.getElementById('searchGuides').value.toLowerCase();
        const originFilter = this.getOriginFilter();
        const statusFilter = Array.from(document.querySelectorAll('.guide-status-check:checked')).map(cb => cb.value);
        const statusLabel = document.getElementById('filterGuideStatusLabel');
        if (statusLabel) statusLabel.textContent = statusFilter.length === 0 ? 'Todos los estados' : (statusFilter.length <= 2 ? statusFilter.join(', ') : statusFilter.length + ' estados');
        const countryFilter = document.getElementById('filterGuideCountry') ? document.getElementById('filterGuideCountry').value : '';
        const cityFilter = document.getElementById('filterGuideCity').value;
        const paymentFilter = document.getElementById('filterGuidePayment').value;
        const dateFromFilter = document.getElementById('filterGuideDateFrom').value;
        const dateToFilter = document.getElementById('filterGuideDateTo').value;
        const productFilter = document.getElementById('filterGuideProduct').value.toLowerCase();

        let guides = await Database.getGuides();

        // Auto-classify clients from web orders
        guides
            .filter(g => g.source === 'Tienda Web' && g.clientId)
            .forEach(g => Database.setClientOriginFromWebOrder(g.clientId));

        // Sort by date (newest first)
        guides.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        // Apply search filter
        if (searchQuery) {
            guides = guides.filter(g => {
                return g.guideNumber.toLowerCase().includes(searchQuery) ||
                    (g.clientName && g.clientName.toLowerCase().includes(searchQuery));
            });
        }

        // Apply client channel filter (the guide only stores clientId, so cross it with the clients list)
        if (originFilter) {
            const clients = await Database.getClients();
            const originById = new Map(clients.map(c => [c.id, c.origin || '']));
            guides = guides.filter(g => {
                // Web-store orders are auto-classified as "Página Web" even if the client note isn't saved yet
                const origin = originById.get(g.clientId) || (g.source === 'Tienda Web' ? 'Página Web' : '');
                return ClientsModule.matchesOrigin(origin, originFilter);
            });
        }

        // Apply status filter
        if (statusFilter.length > 0) {
            guides = guides.filter(g => statusFilter.includes(g.status));
        }

        // Apply country filter
        if (countryFilter) {
            guides = guides.filter(g => {
                let guideCountry = g.country || 'Desconocido';
                const cityLower = (g.city || '').toLowerCase();
                
                if (cityLower) {
                    const colombiaCities = ['medellin', 'medellín', 'bogota', 'bogotá', 'cali', 'barranquilla', 'bucaramanga', 'cartagena', 'pereira', 'manizales', 'cucuta', 'cúcuta', 'santa marta', 'ibague', 'ibagué', 'pasto', 'monteria', 'montería', 'neiva', 'villavicencio', 'armenia', 'valledupar', 'soledad', 'bello', 'itagui', 'itaguí', 'envigado', 'sandona', 'sandoná', 'dosquebradas', 'floridablanca', 'rionegro', 'popayan', 'popayán', 'palmira'];
                    const ecuadorCities = ['quito', 'guayaquil', 'cuenca', 'santo domingo', 'machala', 'duran', 'durán', 'manta', 'portoviejo', 'loja', 'ambato', 'esmeraldas', 'quevedo', 'riobamba', 'milagro', 'ibarra', 'la libertad', 'babahoyo', 'sangolqui', 'sangolquí', 'daule', 'latacunga', 'tulcan', 'tulcán', 'chone', 'pasaje', 'santa rosa', 'nueva loja', 'huaquillas', 'el carmen', 'montecristi', 'samborondon', 'samborondón', 'puerto francisco de orellana', 'jipijapa', 'piñas'];
                    const venezuelaCities = ['caracas', 'maracaibo', 'valencia', 'barquisimeto', 'maracay', 'ciudad guayana', 'maturin', 'maturín', 'barcelona', 'san cristobal', 'san cristóbal', 'turmero', 'ciudad bolivar', 'ciudad bolívar', 'barinas', 'los teques', 'cumana', 'cumaná', 'san fernando de apure', 'puerto la cruz', 'merida', 'mérida', 'cabimas'];
                    const mexicoCities = ['cdmx', 'ciudad de mexico', 'ciudad de méxico', 'guadalajara', 'monterrey', 'puebla', 'toluca', 'tijuana', 'leon', 'león', 'juarez', 'juárez', 'torreon', 'torreón', 'queretaro', 'querétaro', 'san luis potosi', 'san luis potosí', 'merida', 'mérida', 'mexicali', 'aguascalientes', 'cuernavaca', 'acapulco', 'tampico', 'chihuahua', 'morelia', 'veracruz', 'cancun', 'cancún', 'saltillo'];
                    
                    if (colombiaCities.some(c => cityLower.includes(c))) guideCountry = 'Colombia';
                    else if (ecuadorCities.some(c => cityLower.includes(c))) guideCountry = 'Ecuador';
                    else if (venezuelaCities.some(c => cityLower.includes(c))) guideCountry = 'Venezuela';
                    else if (mexicoCities.some(c => cityLower.includes(c))) guideCountry = 'Mexico';
                }
                
                return guideCountry === countryFilter || (countryFilter === 'Mexico' && guideCountry === 'México') || (countryFilter === 'México' && guideCountry === 'Mexico');
            });
        }

        // Apply city filter
        if (cityFilter) {
            guides = guides.filter(g => g.city === cityFilter);
        }

        // Apply payment method filter
        if (paymentFilter) {
            guides = guides.filter(g => {
                if (paymentFilter === 'USD') {
                    return g.amountUsd && parseFloat(g.amountUsd) > 0;
                } else if (paymentFilter === 'BS') {
                    return g.paymentBs && parseFloat(g.paymentBs) > 0;
                }
                return true;
            });
        }

        // Apply date filter
        if (dateFromFilter || dateToFilter) {
            guides = guides.filter(g => {
                const guideDate = new Date(g.createdAt).toISOString().split('T')[0];
                let isValid = true;
                if (dateFromFilter && guideDate < dateFromFilter) isValid = false;
                if (dateToFilter && guideDate > dateToFilter) isValid = false;
                return isValid;
            });
        }

        // Apply product filter
        if (productFilter) {
            guides = guides.filter(g => {
                if (!g.items || g.items.length === 0) return false;
                const productsStr = g.items.map(i => i.products?.name || '').join(' ').toLowerCase();
                return productsStr.includes(productFilter);
            });
        }

        this.renderTable(guides);
        this.renderTotals(guides);
    },

    renderTotals(guides) {
        const bar = document.getElementById('guidesTotalsBar');
        if (!bar) return;
        let usd = 0, bs = 0, mxn = 0;
        guides.forEach(g => {
            if (Utils.isVenezuelaCity(g.city)) {
                usd += parseFloat(g.amountUsd) || 0;
                bs += parseFloat(g.paymentBs) || 0;
            } else if (Utils.currencyForCity(g.city) === 'MXN') {
                mxn += parseFloat(g.totalAmount) || 0;
            } else {
                usd += parseFloat(g.totalAmount) || 0;
            }
        });
        const fmt = (n) => n.toLocaleString('es-EC', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const item = (label, value, color) => `<div><div style="font-size: 0.7rem; text-transform: uppercase; color: var(--text-muted); font-weight: 600;">${label}</div><div style="font-size: 1.15rem; font-weight: 700; color: ${color};">${value}</div></div>`;
        bar.innerHTML = item('Guías', guides.length, 'var(--text-primary)') +
            item('Total USD', '$' + fmt(usd), 'var(--success)') +
            item('Total Bs', fmt(bs) + ' Bs', 'var(--info)') +
            (mxn > 0 ? item('Total MXN', fmt(mxn) + ' MXN', 'var(--primary)') : '');
    },

    renderTable(guides) {
        // Clean up detached action menus from the body before re-rendering
        document.querySelectorAll('body > .actions-menu').forEach(menu => menu.remove());

        const tbody = document.getElementById('guidesTable');

        if (guides.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" style="text-align: center; padding: 2rem; color: var(--text-muted);">
                        No se encontraron guías
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = guides.map(guide => {
            const cityClass = guide.city.toLowerCase();
            const statusClass = Utils.getStatusClass(guide.status);

            let paymentInfo = Utils.formatCurrency(guide.totalAmount, Utils.currencyForCity(guide.city));
            if (Utils.isVenezuelaCity(guide.city)) {
                let details = [];
                if (guide.amountUsd) details.push(`<span style="color: var(--success); font-weight: 500;">$${guide.amountUsd} USD</span>`);
                if (guide.paymentBs) details.push(`<span style="color: var(--info); font-weight: 500;">${guide.paymentBs} Bs</span>`);
                if (guide.deliveryTime) details.push(`<span style="color: var(--text-muted); font-size: 0.9em;">🕒 ${guide.deliveryTime}</span>`);

                if (details.length > 0) {
                    paymentInfo = `<div style="display: flex; flex-direction: column; gap: 2px;">${details.join('')}</div>`;
                }
            }

            const sourceBadge = guide.source === 'Tienda Web' 
                ? `<span style="font-size: 0.65em; background: #8b5cf6; color: white; padding: 2px 6px; border-radius: 4px; font-weight: 600; letter-spacing: 0.5px;">WEB</span>`
                : '';

            return `
                <tr>
                    <td>
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <strong style="color: var(--primary);">${guide.guideNumber}</strong>
                            ${sourceBadge}
                        </div>
                    </td>
                    <td>${Utils.formatDate(guide.createdAt)}</td>
                    <td>${guide.clientName ? Utils.escapeHtml(guide.clientName) : 'Cliente eliminado'}</td>
                    <td><span class="city-badge ${cityClass}">${guide.city}</span></td>
                    <td>
                        ${guide.items && guide.items.length > 0 ? 
                            `<div style="display: flex; flex-direction: column; gap: 2px;">
                                ${guide.items.map(i => `<span style="font-size: 0.85em; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 150px;" title="${i.products?.name}">${i.quantity ? i.quantity + 'x ' : ''}${i.products?.name}</span>`).join('')}
                            </div>`
                            : `<span style="color: var(--text-muted);">${guide.itemsCount || 0} items</span>`
                        }
                    </td>
                    <td>${paymentInfo}</td>
                    <td>
                        <span class="status-badge ${statusClass}">${guide.status}</span>
                    </td>
                    <td>
                    <div style="display: flex; gap: 4px; align-items: center;">
                        <button class="btn btn-icon btn-secondary" onclick="GuidesModule.viewGuide('${guide.id}')" title="Ver detalles">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                <circle cx="12" cy="12" r="3"></circle>
                            </svg>
                        </button>
                        <div class="guide-actions-dropdown" style="position: relative;">
                            <button class="btn btn-icon btn-secondary" onclick="GuidesModule.toggleActionsMenu(event, '${guide.id}')" title="Más acciones">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <circle cx="12" cy="5" r="1"></circle>
                                    <circle cx="12" cy="12" r="1"></circle>
                                    <circle cx="12" cy="19" r="1"></circle>
                                </svg>
                            </button>
                            <div class="actions-menu" id="actionsMenu-${guide.id}" style="display: none; position: absolute; right: 0; top: 100%; z-index: 100; min-width: 200px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); box-shadow: var(--shadow-lg); padding: 0.5rem 0; margin-top: 4px;">
                                <div style="padding: 0.25rem 1rem; font-size: 0.7rem; text-transform: uppercase; color: var(--text-muted); font-weight: 600; letter-spacing: 0.5px;">Cambiar Estado</div>
                                ${['Pendiente', 'En ruta', 'Entregado', 'Pagado', 'Novedad', 'Cancelado', 'Devolución'].map(status => {
                const isActive = guide.status === status;
                const statusColors = {
                    'Pendiente': '#f59e0b',
                    'En ruta': '#3b82f6',
                    'Entregado': '#22c55e',
                    'Pagado': '#8b5cf6',
                    'Novedad': '#ea580c',
                    'Cancelado': '#ef4444',
                    'Devolución': '#f97316'
                };
                return `<button onclick="event.stopPropagation(); GuidesModule.changeStatus('${guide.id}', '${status}'); GuidesModule.closeAllMenus();" 
                                        style="display: flex; align-items: center; gap: 0.5rem; width: 100%; padding: 0.5rem 1rem; border: none; background: ${isActive ? 'var(--primary-light)' : 'none'}; color: ${isActive ? 'var(--primary)' : 'var(--text-secondary)'}; cursor: pointer; font-size: 0.85rem; text-align: left; transition: background 0.15s;"
                                        onmouseover="this.style.background='${isActive ? 'var(--primary-light)' : 'var(--surface-hover)'}'" 
                                        onmouseout="this.style.background='${isActive ? 'var(--primary-light)' : 'none'}'">
                                        <span style="width: 8px; height: 8px; border-radius: 50%; background: ${statusColors[status]}; flex-shrink: 0;"></span>
                                        ${status}
                                        ${isActive ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-left: auto;"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ''}
                                    </button>`;
            }).join('')}
                                <div style="border-top: 1px solid var(--border); margin: 0.5rem 0;"></div>
                                <button onclick="event.stopPropagation(); GuidesModule.duplicateGuide('${guide.id}'); GuidesModule.closeAllMenus();"
                                    style="display: flex; align-items: center; gap: 0.5rem; width: 100%; padding: 0.5rem 1rem; border: none; background: none; color: var(--text-secondary); cursor: pointer; font-size: 0.85rem; text-align: left; transition: background 0.15s;"
                                    onmouseover="this.style.background='var(--surface-hover)'" 
                                    onmouseout="this.style.background='none'">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                                    </svg>
                                    Duplicar Guía
                                </button>
                                <div style="border-top: 1px solid var(--border); margin: 0.5rem 0;"></div>
                                <button onclick="event.stopPropagation(); GuidesModule.deleteGuide('${guide.id}'); GuidesModule.closeAllMenus();"
                                    style="display: flex; align-items: center; gap: 0.5rem; width: 100%; padding: 0.5rem 1rem; border: none; background: none; color: var(--danger); cursor: pointer; font-size: 0.85rem; text-align: left; transition: background 0.15s;"
                                    onmouseover="this.style.background='rgba(239, 68, 68, 0.05)'" 
                                    onmouseout="this.style.background='none'">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <polyline points="3 6 5 6 21 6"></polyline>
                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                    </svg>
                                    Eliminar
                                </button>
                            </div>
                        </div>
                    </div>
                </td>
            </tr>
        `;
        }).join('');
    },

    // ========================================
    // ACTIONS MENU & DUPLICATE
    // ========================================
    toggleActionsMenu(event, guideId) {
        event.stopPropagation();
        const menu = document.getElementById(`actionsMenu-${guideId}`);
        const isOpen = menu.style.display === 'block';
        const positionBtn = event.currentTarget;

        // Close all menus first
        this.closeAllMenus();

        if (!isOpen) {
            // Append to body to avoid overflow clipping from table wrappers
            if (menu.parentElement !== document.body) {
                document.body.appendChild(menu);
            }

            menu.style.display = 'block';
            menu.classList.remove('flip-up');

            // Setup fixed positioning relative to viewport
            const btnRect = positionBtn.getBoundingClientRect();
            menu.style.position = 'fixed';
            menu.style.margin = '0';
            menu.style.right = 'auto';
            menu.style.top = (btnRect.bottom + 4) + 'px';
            menu.style.left = (btnRect.right - 200) + 'px'; // Base width estimate

            // Check if menu overflows the viewport and flip upward if needed
            requestAnimationFrame(() => {
                const menuRect = menu.getBoundingClientRect();
                const viewportHeight = window.innerHeight;

                // Fine-tune horizontal position once rendered
                menu.style.left = (btnRect.right - menuRect.width) + 'px';

                if (menuRect.bottom > viewportHeight - 10) {
                    menu.classList.add('flip-up');
                    menu.style.top = (btnRect.top - menuRect.height - 4) + 'px';
                }
            });

            // Close on outside click
            setTimeout(() => {
                document.addEventListener('click', this._closeMenuHandler = () => {
                    this.closeAllMenus();
                    document.removeEventListener('click', this._closeMenuHandler);
                }, { once: true });
            }, 10);
        }
    },

    closeAllMenus() {
        document.querySelectorAll('.actions-menu').forEach(menu => {
            menu.style.display = 'none';
        });
    },

    async duplicateGuide(guideId) {
        try {
            // Load guide data AND items in parallel
            const [guide, items] = await Promise.all([
                Database.getGuide(guideId),
                Database.getGuideItems(guideId)
            ]);

            if (!guide) {
                Utils.showToast('No se pudo cargar la guía', 'error');
                return;
            }

            // Open the guide form first (this resets everything)
            await this.openGuideModal();

            // Now pre-fill AFTER the modal is open and reset

            // 1. Select client using the proper method (it fetches from DB if needed)
            if (guide.clientId) {
                await this.selectClient(guide.clientId);
            }

            // 2. Set city (use the city from the guide, match by option text)
            if (guide.city) {
                const citySelect = document.getElementById('guideCity');
                if (citySelect) {
                    for (let i = 0; i < citySelect.options.length; i++) {
                        if (citySelect.options[i].text === guide.city) {
                            citySelect.value = citySelect.options[i].value;
                            this.selectedCity = guide.city;
                            // Trigger change event to show/hide Caracas fields
                            citySelect.dispatchEvent(new Event('change'));
                            break;
                        }
                    }
                }
            }

            // 3. Set observations
            if (guide.observations) {
                document.getElementById('guideObservations').value = guide.observations;
            }

            // 4. Set shipping cost
            if (guide.shippingCost) {
                const scEl = document.getElementById('guideShippingCost');
                if (scEl) scEl.value = guide.shippingCost;
            }

            // 5. Set Caracas-specific payment info (wait a tick for fields to be visible)
            setTimeout(() => {
                if (guide.amountUsd) {
                    const usdEl = document.getElementById('guideAmountUsd');
                    if (usdEl) usdEl.value = guide.amountUsd;
                }
                if (guide.paymentBs) {
                    const bsEl = document.getElementById('guidePaymentBs');
                    if (bsEl) bsEl.value = guide.paymentBs;
                }
                if (guide.deliveryTime) {
                    const dtEl = document.getElementById('guideDeliveryTime');
                    if (dtEl) dtEl.value = guide.deliveryTime;
                }
            }, 100);

            // 6. Copy guide items from the loaded items
            if (items && items.length > 0) {
                this.currentGuideItems = items.map(item => ({
                    productId: item.productId,
                    productName: item.productName,
                    quantity: item.quantity,
                    unitPrice: item.unitPrice,
                    subtotal: item.subtotal
                }));
                this.updateGuideProductsTable();
            }

            Utils.showToast('Guía duplicada — Revise los datos y guarde', 'success');
        } catch (error) {
            console.error('Error duplicating guide:', error);
            Utils.showToast('Error al duplicar la guía', 'error');
        }
    },

    async openGuideModal(clientId = null) {
        this._ensureEventsBound();
        const form = document.getElementById('formGuide');
        form.reset();
        document.getElementById('guideId').value = '';
        this.currentGuideItems = [];
        this.selectedCity = null;

        // Default local date (YYYY-MM-DD)
        const today = new Date();
        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, '0');
        const day = String(today.getDate()).padStart(2, '0');
        document.getElementById('guideDate').value = `${year}-${month}-${day}`;

        // Reset client search and info display
        document.getElementById('guideClientSearch').value = '';
        document.getElementById('guideClient').value = '';
        if (document.getElementById('guideClientSearch').parentElement) {
            document.getElementById('guideClientSearch').parentElement.style.display = 'block';
        }
        document.getElementById('selectedClientInfo').style.display = 'none';
        const caracasFields = document.getElementById('caracasFields');
        if (caracasFields) caracasFields.style.display = 'none';
        document.getElementById('clientSuggestions').classList.remove('active');

        // Reset product search
        this.clearProductSelection();
        document.getElementById('productSuggestions').classList.remove('active');

        // Refresh caches - await if empty so search works 100% instantly on first keystroke
        if (!this.allClients || this.allClients.length === 0 || !this.allProducts || this.allProducts.length === 0) {
            await this.preloadData();
        } else {
            this.preloadData();
        }

        // If clientId provided, select it
        if (clientId) {
            await this.selectClient(clientId);
        }

        this.updateGuideProductsTable();

        Utils.openModal('modalGuide');
    },

    async preloadData() {
        try {
            const [clients, products, inventory] = await Promise.all([
                Database.getClients(),
                Database.getProducts(),
                Database.getInventory()
            ]);
            if (clients && clients.length > 0) this.allClients = clients;
            if (products && products.length > 0) this.allProducts = products.filter(p => p.active !== false);
            if (inventory && inventory.length > 0) {
                this._cachedInventory = inventory;
                this._cachedInventoryTime = Date.now();
            }
        } catch (e) {
            console.warn('Error preloading data for guides modal:', e);
        }
    },

    async createGuideForClient(clientId) {
        await this.openGuideModal(clientId);
        // Navigate to guides section
        App.navigateTo('guides');
    },

    async onClientSelect(clientId) {
        const infoDiv = document.getElementById('selectedClientInfo');

        if (!clientId) {
            infoDiv.style.display = 'none';
            return;
        }

        const client = await Database.getClient(clientId);
        if (client) {
            infoDiv.style.display = 'block';
            document.getElementById('infoClientName').textContent = client.fullName;
            document.getElementById('infoClientPhone').textContent = client.phone;
            document.getElementById('infoClientAddress').textContent = client.address;
            document.getElementById('infoClientCity').textContent = client.city;

            // Display client origin / channel if available
            const originRow = document.getElementById('infoClientOriginRow');
            const originEl = document.getElementById('infoClientOrigin');
            if (originRow && originEl) {
                if (client.origin) {
                    originRow.style.display = 'block';
                    originEl.textContent = client.origin;
                } else {
                    originRow.style.display = 'none';
                }
            }

            // Clear previous product selection when client (and potentially city) changes
            this.clearProductSelection();

            // Show/Hide Caracas specific fields
            const caracasFields = document.getElementById('caracasFields');
            if (Utils.isVenezuelaCity(client.city)) {
                caracasFields.style.display = 'block';
            } else {
                caracasFields.style.display = 'none';
            }
        }
    },

    async addProductToGuide() {
        let productId = document.getElementById('guideProductSelect')?.value;
        const searchInput = document.getElementById('guideProductSearch');
        const quantity = parseInt(document.getElementById('guideProductQty')?.value) || 1;
        const clientId = document.getElementById('guideClient')?.value;

        // If product ID is not set but search field has text, try to find a matching product
        if (!productId && searchInput && searchInput.value.trim() !== '') {
            const term = this._normalizeText(searchInput.value);
            if (!this.allProducts || this.allProducts.length === 0) {
                const prods = await Database.getProducts();
                this.allProducts = (prods || []).filter(p => p.active !== false);
            }
            const matched = this.allProducts.find(p => this._normalizeText(p.name) === term || (p.sku && this._normalizeText(p.sku) === term)) ||
                            this.allProducts.find(p => this._normalizeText(p.name).includes(term));
            if (matched) {
                productId = matched.id;
                await this.selectProduct(matched.id, matched.name, matched.price);
            }
        }

        if (!productId) {
            Utils.showToast('Seleccione un producto de la lista', 'warning');
            return;
        }

        const product = (this.allProducts || []).find(p => p.id === productId) || await Database.getProduct(productId);
        if (!product) {
            Utils.showToast('Producto no encontrado', 'error');
            return;
        }

        const existingIndex = this.currentGuideItems.findIndex(i => i.productId === productId);

        // Validate stock if client is selected
        if (clientId) {
            const client = (this.allClients || []).find(c => c.id === clientId) || await Database.getClient(clientId);
            if (client && client.city) {
                const inventory = await Database.getInventoryByProduct(productId, client.city);
                const availableStock = inventory ? (inventory.available || 0) : 0;
                const currentQty = existingIndex >= 0 ? this.currentGuideItems[existingIndex].quantity : 0;

                if (quantity + currentQty > availableStock) {
                    Utils.showToast(`Stock insuficiente en ${client.city}. Disponible: ${availableStock - currentQty}`, 'warning');
                    return;
                }
            }
        }

        const priceInputVal = parseFloat(document.getElementById('guideProductPrice')?.value);
        const manualPrice = (!isNaN(priceInputVal) && priceInputVal >= 0) ? priceInputVal : (product.price || 0);

        if (isNaN(manualPrice) || manualPrice < 0) {
            Utils.showToast('Ingrese un precio válido', 'warning');
            return;
        }

        if (existingIndex >= 0) {
            this.currentGuideItems[existingIndex].quantity += quantity;
            this.currentGuideItems[existingIndex].unitPrice = manualPrice;
            this.currentGuideItems[existingIndex].subtotal =
                this.currentGuideItems[existingIndex].quantity * manualPrice;
        } else {
            this.currentGuideItems.push({
                productId,
                productName: product.name,
                quantity,
                unitPrice: manualPrice,
                subtotal: manualPrice * quantity
            });
        }

        // Reset inputs
        document.getElementById('guideProductQty').value = 1;
        this.clearProductSelection();

        this.updateGuideProductsTable();
        Utils.showToast('Producto agregado', 'success');
    },

    removeProductFromGuide(index) {
        this.currentGuideItems.splice(index, 1);
        this.updateGuideProductsTable();
    },

    updateGuideProductsTable() {
        const tbody = document.getElementById('guideProductsTable');
        const totalEl = document.getElementById('guideTotal');

        if (this.currentGuideItems.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" style="text-align: center; color: var(--text-muted);">
                        No hay productos agregados
                    </td>
                </tr>
            `;
            totalEl.textContent = Utils.formatCurrency(0, this.getFormCurrency());
            return;
        }

        const cur = this.getFormCurrency();
        tbody.innerHTML = this.currentGuideItems.map((item, index) => `
            <tr>
                <td>${Utils.escapeHtml(item.productName)}</td>
                <td>${item.quantity}</td>
                <td>${Utils.formatCurrency(item.unitPrice, cur)}</td>
                <td>${Utils.formatCurrency(item.subtotal, cur)}</td>
                <td>
                    <button type="button" class="btn btn-icon btn-secondary" onclick="GuidesModule.removeProductFromGuide(${index})">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    </button>
                </td>
            </tr>
        `).join('');

        const total = this.currentGuideItems.reduce((sum, item) => sum + item.subtotal, 0);
        totalEl.textContent = Utils.formatCurrency(total, cur);
    },

    // Moneda del formulario de guia: pesos mexicanos si la ciudad del cliente es de Mexico
    getFormCurrency() {
        return Utils.currencyForCity(this.selectedCity);
    },

    // Ajusta etiquetas del formulario a la moneda de la ciudad seleccionada
    refreshFormCurrency() {
        const cur = this.getFormCurrency();
        const priceEl = document.getElementById('guideProductPrice');
        if (priceEl) priceEl.placeholder = cur === 'MXN' ? 'Precio MXN' : 'Precio';
        const shipEl = document.getElementById('guideShippingCost');
        if (shipEl) shipEl.placeholder = cur === 'MXN' ? '0.00 MXN' : '0.00';
        const lbl = document.getElementById('guideShippingCurrencyLabel');
        if (lbl) lbl.textContent = cur === 'MXN' ? ' (MXN)' : '';
        const th = document.getElementById('guidePriceCurrencyNote');
        if (th) th.textContent = cur === 'MXN' ? ' (MXN)' : '';
        this.updateGuideProductsTable();
    },

    async saveGuide() {
        const clientId = document.getElementById('guideClient').value;
        const observations = document.getElementById('guideObservations').value.trim();
        const shippingCost = document.getElementById('guideShippingCost').value;
        const guideDate = document.getElementById('guideDate').value;

        // Caracas specific fields
        const amountUsd = document.getElementById('guideAmountUsd').value;
        const paymentBs = document.getElementById('guidePaymentBs').value;
        const deliveryTime = document.getElementById('guideDeliveryTime').value;

        if (!clientId) {
            Utils.showToast('Seleccione un cliente', 'error');
            return;
        }

        if (this.currentGuideItems.length === 0) {
            Utils.showToast('Agregue al menos un producto', 'error');
            return;
        }

        try {
            const client = await Database.getClient(clientId);
            const totalAmount = this.currentGuideItems.reduce((sum, item) => sum + item.subtotal, 0);

            // Create guide
            const guideData = {
                clientId,
                city: client.city,
                totalAmount,
                observations
            };

            // If a custom date is provided, use it (append current time to keep it valid for timestamp fields if needed)
            if (guideDate) {
                const now = new Date();
                const timeString = now.toISOString().split('T')[1]; // keep current UTC time part
                guideData.createdAt = `${guideDate}T${timeString}`;
            }

            // Add shipping cost if provided
            if (shippingCost) {
                guideData.shippingCost = parseFloat(shippingCost);
            }

            // Add Caracas fields if applicable
            if (Utils.isVenezuelaCity(client.city)) {
                if (amountUsd) guideData.amountUsd = parseFloat(amountUsd);
                if (paymentBs) guideData.paymentBs = parseFloat(paymentBs);
                if (deliveryTime) guideData.deliveryTime = deliveryTime;
            }

            const guide = await Database.saveGuide(guideData);

            // Save guide items and decrease stock
            for (const item of this.currentGuideItems) {
                await Database.saveGuideItem({
                    guideId: guide.id,
                    productId: item.productId,
                    quantity: item.quantity,
                    unitPrice: item.unitPrice
                });

                // Decrease stock
                await Database.decreaseStock(item.productId, client.city, item.quantity);
            }

            Utils.closeModal('modalGuide');
            Utils.showToast(`Guía ${guide.guideNumber} creada correctamente`, 'success');
            await this.render();
            await InventoryModule.render();
            App.updateDashboard();
        } catch (error) {
            console.error('Error saving guide:', error);
            Utils.showToast('Error al crear la guía', 'error');
        }
    },

    async viewGuide(guideId) {
        const guide = await Database.getGuide(guideId);
        if (!guide) return;

        const client = await Database.getClient(guide.clientId);
        const items = await Database.getGuideItems(guideId);
        const total = items.reduce((sum, item) => sum + item.subtotal, 0);
        const cur = Utils.currencyForCity(guide.city);

        document.getElementById('detailGuideNumber').textContent = guide.guideNumber;

        const content = document.getElementById('guideDetailsContent');
        content.innerHTML = `
            <div class="guide-details-header">
                <div class="guide-details-info">
                    <h4>Fecha</h4>
                    <p>${Utils.formatDate(guide.createdAt, true)}</p>
                </div>
                <div class="guide-details-info">
                    <h4>Ciudad</h4>
                    <p><span class="city-badge ${guide.city.toLowerCase()}">${guide.city}</span></p>
                </div>
                <div class="guide-details-info">
                    <h4>Estado</h4>
                    <p><span class="status-badge ${Utils.getStatusClass(guide.status)}">${guide.status}</span></p>
                </div>
            </div>

            <div class="guide-details-section">
                <h3>Cliente</h3>
                <div class="client-info">
                    <p><strong>Nombre:</strong> ${client ? Utils.escapeHtml(client.fullName) : 'No disponible'}</p>
                    <p><strong>Teléfono:</strong> ${client ? Utils.escapeHtml(client.phone) : '-'}</p>
                    <p><strong>Dirección:</strong> ${client ? Utils.escapeHtml(client.address) : '-'}</p>
                    ${client && client.reference ? `<p><strong>Referencia:</strong> ${Utils.escapeHtml(client.reference)}</p>` : ''}
                </div>
            </div>

            <div class="guide-details-section">
                <h3>Productos</h3>
                <table class="table">
                    <thead>
                        <tr>
                            <th>Producto</th>
                            <th>Cantidad</th>
                            <th>Precio Unit.</th>
                            <th>Subtotal</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${items.map(item => `
                            <tr>
                                <td>${Utils.escapeHtml(item.productName || 'Producto')}</td>
                                <td>${item.quantity}</td>
                                <td>${Utils.formatCurrency(item.unitPrice, cur)}</td>
                                <td>${Utils.formatCurrency(item.subtotal, cur)}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td colspan="3"><strong>Subtotal Productos</strong></td>
                            <td><strong>${Utils.formatCurrency(total, cur)}</strong></td>
                        </tr>
                        ${guide.shippingCost ? `
                        <tr>
                            <td colspan="3"><strong>🚚 Valor de Flete</strong></td>
                            <td><strong>${Utils.formatCurrency(guide.shippingCost, cur)}</strong></td>
                        </tr>
                        <tr style="background: var(--primary-light);">
                            <td colspan="3"><strong>TOTAL</strong></td>
                            <td><strong>${Utils.formatCurrency(total + guide.shippingCost, cur)}</strong></td>
                        </tr>
                        ` : ''}
                    </tfoot>
                </table>
            </div>

            ${guide.shippingCost || guide.shippingCostOriginal ? `
                <div class="guide-details-section" style="background: linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(59, 130, 246, 0.1)); padding: 1rem; border-radius: var(--radius-md);">
                    <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem;">
                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" stroke-width="2">
                                <rect x="1" y="3" width="15" height="13"></rect>
                                <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon>
                                <circle cx="5.5" cy="18.5" r="2.5"></circle>
                                <circle cx="18.5" cy="18.5" r="2.5"></circle>
                            </svg>
                            <span style="font-weight: 600; color: var(--text-primary);">Flete: ${Utils.formatCurrency(guide.shippingCost, cur)}</span>
                            ${guide.shippingAdjustedAt ? `<span style="font-size: 0.8rem; color: var(--success); font-weight: 500;">✅ Ajustado</span>` : ''}
                        </div>
                        <button type="button" class="btn btn-sm btn-secondary" onclick="GuidesModule.openAdjustShippingModal('${guide.id}')" style="white-space: nowrap;">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                            </svg>
                            Ajustar Flete
                        </button>
                    </div>
                    ${guide.shippingCostOriginal && guide.shippingAdjustedAt ? `
                        <div style="margin-top: 0.75rem; padding-top: 0.75rem; border-top: 1px solid rgba(99, 102, 241, 0.2); font-size: 0.85rem;">
                            <div style="display: flex; flex-wrap: wrap; gap: 1rem; color: var(--text-muted);">
                                <span>📋 Flete Original: <strong style="color: var(--text-secondary);">${Utils.formatCurrency(guide.shippingCostOriginal, cur)}</strong></span>
                                <span>📅 Ajustado: <strong style="color: var(--text-secondary);">${Utils.formatDate(guide.shippingAdjustedAt, true)}</strong></span>
                            </div>
                            ${guide.shippingAdjustmentNote ? `<div style="margin-top: 0.5rem; color: var(--text-muted);">💬 ${Utils.escapeHtml(guide.shippingAdjustmentNote)}</div>` : ''}
                        </div>
                    ` : ''}
                    ${!guide.shippingAdjustedAt && guide.shippingCost ? `
                        <div style="margin-top: 0.5rem; font-size: 0.8rem; color: var(--warning);">
                            ⚠️ Flete pendiente de ajuste
                        </div>
                    ` : ''}
                </div>
            ` : `
                <div class="guide-details-section" style="background: rgba(99, 102, 241, 0.05); padding: 1rem; border-radius: var(--radius-md); border: 1px dashed var(--border);">
                    <div style="display: flex; align-items: center; justify-content: space-between;">
                        <span style="color: var(--text-muted);">🚚 Sin flete asignado</span>
                        <button type="button" class="btn btn-sm btn-primary" onclick="GuidesModule.openAdjustShippingModal('${guide.id}')">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <line x1="12" y1="5" x2="12" y2="19"></line>
                                <line x1="5" y1="12" x2="19" y2="12"></line>
                            </svg>
                            Agregar Flete
                        </button>
                    </div>
                </div>
            `}

            ${guide.observations ? `
                <div class="guide-details-section">
                    <h3>Observaciones</h3>
                    <p>${Utils.escapeHtml(guide.observations)}</p>
                </div>
            ` : ''}

            ${Utils.isVenezuelaCity(guide.city) ? `
                <div class="guide-details-section">
                    <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
                        <h3 style="margin: 0;">Datos ${guide.city}</h3>
                        <button type="button" class="btn btn-sm btn-secondary" onclick="GuidesModule.openEditVePaymentModal('${guide.id}')" style="white-space: nowrap;">✏️ Editar valor / moneda</button>
                    </div>
                    <div class="client-info">
                        ${guide.amountUsd ? `<p><strong>Monto a Cancelar:</strong> $${guide.amountUsd} USD</p>` : ''}
                        ${guide.paymentBs ? `<p><strong>Pago Móvil:</strong> ${guide.paymentBs} Bs</p>` : ''}
                        ${!guide.amountUsd && !guide.paymentBs ? `<p style="color: var(--text-muted);">Sin monto registrado</p>` : ''}
                        ${guide.deliveryTime ? `<p><strong>Hora Entrega:</strong> ${guide.deliveryTime}</p>` : ''}
                    </div>
                </div>
            ` : ''}

            <div class="guide-details-section">
                <h3>Cambiar Estado</h3>
                <div class="guide-status-actions">
                    <button class="status-btn ${guide.status === 'Pendiente' ? 'active' : ''}" 
                            onclick="GuidesModule.changeStatus('${guide.id}', 'Pendiente')">
                        Pendiente
                    </button>
                    <button class="status-btn ${guide.status === 'En ruta' ? 'active' : ''}" 
                            onclick="GuidesModule.changeStatus('${guide.id}', 'En ruta')">
                        En ruta
                    </button>
                    <button class="status-btn ${guide.status === 'Entregado' ? 'active' : ''}" 
                            onclick="GuidesModule.changeStatus('${guide.id}', 'Entregado')">
                        Entregado
                    </button>
                    <button class="status-btn ${guide.status === 'Pagado' ? 'active' : ''}" 
                            onclick="GuidesModule.changeStatus('${guide.id}', 'Pagado')">
                        Pagado
                    </button>
                <button class="status-btn ${guide.status === 'Cancelado' ? 'active' : ''}" 
                            onclick="GuidesModule.changeStatus('${guide.id}', 'Cancelado')">
                        Cancelado
                    </button>
                    <button class="status-btn ${guide.status === 'Devolución' ? 'active' : ''}" 
                            onclick="GuidesModule.changeStatus('${guide.id}', 'Devolución')">
                        Devolución
                    </button>
                    <button class="status-btn ${guide.status === 'Novedad' ? 'active' : ''}" 
                            onclick="GuidesModule.changeStatus('${guide.id}', 'Novedad')"
                            style="${guide.status === 'Novedad' ? 'border-color: #ea580c; background: rgba(234, 88, 12, 0.1); color: #ea580c;' : ''}">
                        ⚠️ Novedad
                    </button>
                </div>
                ${guide.status === 'Novedad' ? `
                <div style="margin-top: 1rem;">
                    <button class="btn btn-primary" onclick="GuidesModule.openNovedadGestion('${guide.id}')" style="background: linear-gradient(135deg, #ea580c, #f97316); width: 100%;">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                            <line x1="12" y1="9" x2="12" y2="13"></line>
                            <line x1="12" y1="17" x2="12.01" y2="17"></line>
                        </svg>
                        Gestionar Novedad
                    </button>
                </div>
                ` : ''}
            </div>
        `;

        // Store current guide ID for printing
        this.currentViewingGuideId = guideId;
        Utils.openModal('modalGuideDetails');
    },

    async deleteGuide(guideId) {
        if (!confirm('¿Está seguro de ELIMINAR permanentemente esta guía? Si la guía no estaba cancelada, se devolverá el stock.')) {
            return;
        }

        try {
            // First we need to return items to stock if not already cancelled
            const guide = await Database.getGuide(guideId);
            if (guide && guide.status !== 'Cancelado') {
                await this.returnGuideStock(guideId);
            }

            await Database.deleteGuide(guideId);
            Utils.showToast('Guía eliminada correctamente', 'success');
            await this.render();
            App.updateDashboard();
        } catch (error) {
            console.error('Error deleting guide:', error);
            Utils.showToast('Error al eliminar guía', 'error');
        }
    },

    async changeStatus(guideId, newStatus) {
        try {
            const guide = await Database.getGuide(guideId);
            if (!guide) return;

            // Statuses that return stock to inventory
            const stockReturnStatuses = ['Cancelado', 'Devolución'];
            const isReturningStock = stockReturnStatuses.includes(newStatus);
            const wasReturningStock = stockReturnStatuses.includes(guide.status);

            // Logic to return stock if cancelling or returning
            if (isReturningStock && !wasReturningStock) {
                const confirmMessage = newStatus === 'Devolución'
                    ? '¿Seguro de marcar como devolución? El stock será devuelto al inventario.'
                    : '¿Seguro de anular la guía? El stock será devuelto al inventario.';
                if (confirm(confirmMessage)) {
                    await this.returnGuideStock(guideId);
                } else {
                    return; // Abort status change
                }
            }

            // Logic to deduct stock if un-cancelling or un-returning (re-activating)
            if (wasReturningStock && !isReturningStock) {
                // Check if stock available? Complex. For now simply warn or just do it.
                // We need to re-deduct items.
                await this.deductGuideStock(guideId);
            }

            await Database.updateGuideStatus(guideId, newStatus);
            Utils.showToast(`Estado actualizado a "${newStatus}"`, 'success');

            // Refresh the view if modal is open
            if (document.getElementById('modalGuideDetails').classList.contains('active')) {
                await this.viewGuide(guideId);
            }

            await this.render();
            App.updateDashboard();
        } catch (error) {
            console.error('Error changing status:', error);
            Utils.showToast('Error al cambiar el estado', 'error');
        }
    },

    async returnGuideStock(guideId) {
        const items = await Database.getGuideItems(guideId);
        const guide = await Database.getGuide(guideId);
        if (!items || !guide) return;

        for (const item of items) {
            // We need to find the product and increase stock in the city
            // We need an increaseStock method in database or use updateInventory with current + qty
            await Database.increaseStock(item.productId, guide.city, item.quantity);
        }
    },

    async deductGuideStock(guideId) {
        const items = await Database.getGuideItems(guideId);
        const guide = await Database.getGuide(guideId);
        if (!items || !guide) return;

        for (const item of items) {
            await Database.decreaseStock(item.productId, guide.city, item.quantity);
        }
    },

    async openAdjustShippingModal(guideId) {
        const guide = await Database.getGuide(guideId);
        if (!guide) return;

        // Store guide ID for the adjustment
        this.adjustingGuideId = guideId;

        // Set current values in the modal
        document.getElementById('adjustShippingGuideNumber').textContent = guide.guideNumber;
        document.getElementById('adjustShippingCurrentCost').textContent = guide.shippingCost ? Utils.formatCurrency(guide.shippingCost, Utils.currencyForCity(guide.city)) : 'No asignado';
        document.getElementById('adjustShippingNewCost').value = guide.shippingCost || '';
        document.getElementById('adjustShippingNote').value = '';

        // Show original cost info if available
        const originalInfo = document.getElementById('adjustShippingOriginalInfo');
        if (guide.shippingCostOriginal) {
            originalInfo.style.display = 'block';
            document.getElementById('adjustShippingOriginalCost').textContent = Utils.formatCurrency(guide.shippingCostOriginal, Utils.currencyForCity(guide.city));
        } else {
            originalInfo.style.display = 'none';
        }

        // Calculate days since creation
        const createdDate = new Date(guide.createdAt);
        const now = new Date();
        const daysSinceCreation = Math.floor((now - createdDate) / (1000 * 60 * 60 * 24));
        document.getElementById('adjustShippingDaysInfo').textContent = `Guía creada hace ${daysSinceCreation} día(s) — ${Utils.formatDate(guide.createdAt)}`;

        Utils.openModal('modalAdjustShipping');
    },

    // ========================================
    // NOVEDADES MANAGEMENT
    // ========================================
    async openNovedadGestion(guideId) {
        const guide = await Database.getGuide(guideId);
        if (!guide) return;

        this.currentNovedadGuideId = guideId;

        // Set guide number
        document.getElementById('novedadGuideNumber').textContent = guide.guideNumber;

        // Set guide info summary
        document.getElementById('novedadGuideInfo').innerHTML = `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 0.75rem;">
                <div>
                    <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase;">Cliente</div>
                    <div style="font-weight: 600;">${guide.clientName}</div>
                </div>
                <div>
                    <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase;">Ciudad</div>
                    <div style="font-weight: 600;">${guide.city}</div>
                </div>
                <div>
                    <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase;">Total</div>
                    <div style="font-weight: 600;">${Utils.formatCurrency(guide.totalAmount, Utils.currencyForCity(guide.city))}</div>
                </div>
                <div>
                    <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase;">Fecha</div>
                    <div style="font-weight: 600;">${Utils.formatDate(guide.createdAt)}</div>
                </div>
            </div>
        `;

        // Load incidents timeline
        await this.loadNovedadTimeline(guideId);

        // Reset form
        document.getElementById('novedadActionType').value = '';
        document.getElementById('novedadActionDescription').value = '';

        Utils.openModal('modalNovedadGestion');
    },

    async loadNovedadTimeline(guideId) {
        const incidents = await Database.getGuideIncidents(guideId);
        const container = document.getElementById('novedadTimeline');

        if (incidents.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 1.5rem; color: var(--text-muted); background: var(--surface-hover); border-radius: var(--radius-md);">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin-bottom: 0.5rem; opacity: 0.4;">
                        <circle cx="12" cy="12" r="10"></circle>
                        <polyline points="12 6 12 12 16 14"></polyline>
                    </svg>
                    <p style="font-size: 0.85rem;">No hay gestiones registradas aún</p>
                    <p style="font-size: 0.75rem;">Agregue la primera gestión abajo</p>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="incident-timeline">
                ${incidents.map(incident => `
                    <div class="incident-item">
                        <div class="incident-item-header">
                            <span class="incident-item-type">#${incident.actionNumber} — ${incident.actionType}</span>
                            <span class="incident-item-date">${Utils.formatDate(incident.createdAt, true)}</span>
                        </div>
                        ${incident.description ? `<div class="incident-item-description">${Utils.escapeHtml(incident.description)}</div>` : ''}
                    </div>
                `).join('')}
            </div>
        `;
    },

    async saveNovedadAction() {
        const actionType = document.getElementById('novedadActionType').value;
        const description = document.getElementById('novedadActionDescription').value.trim();

        if (!actionType) {
            Utils.showToast('Seleccione un tipo de gestión', 'warning');
            return;
        }

        if (!this.currentNovedadGuideId) return;

        try {
            await Database.addGuideIncident(this.currentNovedadGuideId, actionType, description);

            Utils.showToast(`Gestión "${actionType}" registrada`, 'success');

            // Reload timeline
            await this.loadNovedadTimeline(this.currentNovedadGuideId);

            // Reset form
            document.getElementById('novedadActionType').value = '';
            document.getElementById('novedadActionDescription').value = '';

            // Refresh novedades panel
            await this.loadNovedadesPanel();
        } catch (error) {
            console.error('Error saving novedad action:', error);
            Utils.showToast('Error al registrar la gestión', 'error');
        }
    },

    async resolveNovedad() {
        if (!this.currentNovedadGuideId) return;

        if (!confirm('¿Marcar esta novedad como resuelta? La guía volverá al estado "En ruta".')) return;

        try {
            // Add a resolution action
            await Database.addGuideIncident(this.currentNovedadGuideId, 'Novedad Resuelta', 'La novedad ha sido resuelta satisfactoriamente.');

            // Change status back to "En ruta"
            await Database.updateGuideStatus(this.currentNovedadGuideId, 'En ruta');

            Utils.closeModal('modalNovedadGestion');
            Utils.showToast('Novedad resuelta — Guía regresó a "En ruta"', 'success');

            // Refresh views
            if (document.getElementById('modalGuideDetails').classList.contains('active')) {
                await this.viewGuide(this.currentNovedadGuideId);
            }

            await this.render();
            await this.loadNovedadesPanel();
            this.currentNovedadGuideId = null;
        } catch (error) {
            console.error('Error resolving novedad:', error);
            Utils.showToast('Error al resolver la novedad', 'error');
        }
    },

    async loadNovedadesPanel() {
        const novedades = await Database.getGuidesWithIncidentCounts();
        const panel = document.getElementById('novedadesPanel');
        const layout = document.getElementById('guidesLayout');
        const countEl = document.getElementById('novedadesCount');
        const listEl = document.getElementById('novedadesList');

        countEl.textContent = novedades.length;

        if (novedades.length === 0) {
            panel.style.display = 'none';
            layout.classList.remove('with-novedades');
            listEl.innerHTML = '';
            return;
        }

        panel.style.display = 'flex';
        layout.classList.add('with-novedades');

        listEl.innerHTML = novedades.map(n => `
            <div class="novedad-card" onclick="GuidesModule.openNovedadGestion('${n.id}')">
                <div class="novedad-card-header">
                    <span class="novedad-card-guide">📦 ${n.guideNumber}</span>
                    <span class="novedad-card-date">${Utils.formatDate(n.createdAt)}</span>
                </div>
                <div class="novedad-card-client">
                    👤 ${n.clientName} — ${n.city}
                </div>
                <div style="font-size: 0.85rem; font-weight: 600; color: var(--text-primary);">
                    ${Utils.formatCurrency(n.totalAmount, Utils.currencyForCity(n.city))}
                </div>
                <div class="novedad-card-gestiones">
                    <span class="gestion-count">${n.incidentCount} gestión(es)</span>
                    ${n.lastIncident ? `<span>Última: ${n.lastIncident.type}</span>` : '<span>Sin gestiones</span>'}
                </div>
            </div>
        `).join('');
    },

    // Editar el valor/moneda de una guia de Venezuela sin tener que borrarla y rehacerla
    async openEditVePaymentModal(guideId) {
        const guide = await Database.getGuide(guideId);
        if (!guide) return;

        this.editingVePaymentGuideId = guideId;
        document.getElementById('editVePaymentGuideNumber').textContent = guide.guideNumber;
        document.getElementById('editVePaymentUsd').value = guide.amountUsd || '';
        document.getElementById('editVePaymentBs').value = guide.paymentBs || '';
        Utils.openModal('modalEditVePayment');
    },

    async saveVePayment() {
        if (!this.editingVePaymentGuideId) return;

        const usdRaw = document.getElementById('editVePaymentUsd').value.trim();
        const bsRaw = document.getElementById('editVePaymentBs').value.trim();
        const amountUsd = usdRaw === '' ? null : parseFloat(usdRaw);
        const paymentBs = bsRaw === '' ? null : parseFloat(bsRaw);

        if ((amountUsd !== null && (isNaN(amountUsd) || amountUsd < 0)) ||
            (paymentBs !== null && (isNaN(paymentBs) || paymentBs < 0))) {
            Utils.showToast('Ingrese valores válidos', 'warning');
            return;
        }

        try {
            await Database.updateGuidePayment(this.editingVePaymentGuideId, { amountUsd, paymentBs });

            Utils.closeModal('modalEditVePayment');
            Utils.showToast('Valor de la guía actualizado', 'success');

            if (document.getElementById('modalGuideDetails').classList.contains('active')) {
                await this.viewGuide(this.editingVePaymentGuideId);
            }
            await this.render();
            this.editingVePaymentGuideId = null;
        } catch (error) {
            console.error('Error updating Venezuela payment:', error);
            Utils.showToast('Error al actualizar el valor de la guía', 'error');
        }
    },

    async saveShippingAdjustment() {
        const newCost = parseFloat(document.getElementById('adjustShippingNewCost').value);
        const note = document.getElementById('adjustShippingNote').value.trim();

        if (isNaN(newCost) || newCost < 0) {
            Utils.showToast('Ingrese un valor de flete válido', 'warning');
            return;
        }

        if (!this.adjustingGuideId) return;

        try {
            await Database.updateGuideShippingCost(this.adjustingGuideId, newCost, note);

            Utils.closeModal('modalAdjustShipping');
            Utils.showToast('Flete ajustado correctamente', 'success');

            // Refresh the guide details view if open
            if (document.getElementById('modalGuideDetails').classList.contains('active')) {
                await this.viewGuide(this.adjustingGuideId);
            }

            await this.render();
            this.adjustingGuideId = null;
        } catch (error) {
            console.error('Error adjusting shipping cost:', error);
            Utils.showToast('Error al ajustar el flete', 'error');
        }
    },

    async printGuide() {
        if (!this.currentViewingGuideId) return;

        const guide = await Database.getGuide(this.currentViewingGuideId);
        const client = await Database.getClient(guide.clientId);
        const items = await Database.getGuideItems(this.currentViewingGuideId);
        const total = items.reduce((sum, item) => sum + item.subtotal, 0);

        // Use jsPDF to generate PDF
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        // Header
        doc.setFontSize(20);
        doc.setFont('helvetica', 'bold');
        doc.text('GUÍA DE DESPACHO', 105, 20, { align: 'center' });

        doc.setFontSize(14);
        doc.text(guide.guideNumber, 105, 30, { align: 'center' });

        // Guide info
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`Fecha: ${Utils.formatDate(guide.createdAt, true)}`, 20, 45);
        doc.text(`Ciudad: ${guide.city}`, 20, 52);
        doc.text(`Estado: ${guide.status}`, 20, 59);

        // Client info
        doc.setFont('helvetica', 'bold');
        doc.text('CLIENTE:', 20, 75);
        doc.setFont('helvetica', 'normal');
        doc.text(`Nombre: ${client ? client.fullName : 'N/A'}`, 20, 82);
        doc.text(`Teléfono: ${client ? client.phone : 'N/A'}`, 20, 89);
        doc.text(`Dirección: ${client ? client.address : 'N/A'}`, 20, 96);
        if (client && client.reference) {
            doc.text(`Referencia: ${client.reference}`, 20, 103);
        }

        // Products table
        let yPos = 120;
        doc.setFont('helvetica', 'bold');
        doc.text('PRODUCTOS:', 20, yPos);
        yPos += 10;

        // Table header
        doc.setFillColor(240, 240, 240);
        doc.rect(20, yPos - 5, 170, 8, 'F');
        doc.text('Producto', 22, yPos);
        doc.text('Cant.', 120, yPos);
        doc.text('P. Unit.', 140, yPos);
        doc.text('Subtotal', 165, yPos);
        yPos += 10;

        // Table rows
        doc.setFont('helvetica', 'normal');
        items.forEach(item => {
            doc.text((item.productName || 'Producto').substring(0, 40), 22, yPos);
            doc.text(item.quantity.toString(), 125, yPos);
            doc.text(`$${item.unitPrice.toFixed(2)}`, 140, yPos);
            doc.text(`$${item.subtotal.toFixed(2)}`, 165, yPos);
            yPos += 8;
        });

        // Total
        yPos += 5;
        doc.setFont('helvetica', 'bold');
        doc.text('TOTAL PRODUCTOS:', 120, yPos);
        doc.text(`$${total.toFixed(2)}`, 165, yPos);

        // Shipping cost in PDF
        if (guide.shippingCost) {
            yPos += 10;
            doc.text('FLETE:', 120, yPos);
            doc.text(`$${guide.shippingCost.toFixed(2)}`, 165, yPos);

            if (guide.shippingCostOriginal && guide.shippingAdjustedAt) {
                yPos += 7;
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(8);
                doc.text(`(Original: $${guide.shippingCostOriginal.toFixed(2)} - Ajustado)`, 120, yPos);
                doc.setFontSize(10);
            }

            yPos += 8;
            doc.setFont('helvetica', 'bold');
            doc.setFillColor(230, 240, 255);
            doc.rect(118, yPos - 5, 72, 8, 'F');
            doc.text('TOTAL GENERAL:', 120, yPos);
            doc.text(`$${(total + guide.shippingCost).toFixed(2)}`, 165, yPos);
        }

        // Observations
        if (guide.observations) {
            yPos += 15;
            doc.setFont('helvetica', 'bold');
            doc.text('OBSERVACIONES:', 20, yPos);
            doc.setFont('helvetica', 'normal');
            doc.text(guide.observations, 20, yPos + 7);
            yPos += 15;
        }

        // Caracas payment info
        if (Utils.isVenezuelaCity(guide.city)) {
            yPos += 10;
            doc.setFont('helvetica', 'bold');
            doc.text('INFORMACION DE PAGO:', 20, yPos);
            doc.setFont('helvetica', 'normal');
            yPos += 8;

            if (guide.amountUsd) {
                doc.text('Monto en Divisa: $' + guide.amountUsd + ' USD', 20, yPos);
                yPos += 7;
            }
            if (guide.paymentBs) {
                doc.text('Pago Movil: ' + guide.paymentBs + ' Bs', 20, yPos);
                yPos += 7;
            }
            if (guide.deliveryTime) {
                doc.text('Hora de Entrega: ' + guide.deliveryTime, 20, yPos);
                yPos += 7;
            }
        }

        // Footer
        doc.setFontSize(8);
        doc.setTextColor(128);
        doc.text('Sistema de Domicilios - Quito, Guayaquil, Caracas & Maracaibo', 105, 285, { align: 'center' });

        // Save PDF
        doc.save(`guia_${guide.guideNumber}.pdf`);
        Utils.showToast('PDF generado correctamente', 'success');
    }
};

// Make module available globally
window.GuidesModule = GuidesModule;
