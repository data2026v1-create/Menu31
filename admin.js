/**
 * ============================================================================
 *  ADMIN.JS — QR MENU — Logique d'administration
 * ============================================================================
 */

(() => {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const state = {
    token: sessionStorage.getItem('qrmenu_admin_token') || '',
    username: sessionStorage.getItem('qrmenu_admin_user') || '',
    products: [],
    categories: [],
    tables: [],
    orders: [],
    settings: {},
    pendingImage: { base64: null, mimeType: null, target: null }, // target: 'product' | 'category' | 'logo'
    editingProductId: null,
    editingCategoryId: null,
    editingTableId: null,
    confirmAction: null
  };

  document.addEventListener('DOMContentLoaded', () => {
    bindLogin();
    bindShellEvents();
    bindProductModal();
    bindCategoryModal();
    bindTableModal();
    bindSettingsPage();
    bindConfirmModal();

    if (state.token) {
      $('#sidebarUser').textContent = state.username;
      showShell();
      loadEverything();
    }
  });

  // -------------------------------------------------------------------
  // API HELPERS
  // -------------------------------------------------------------------
  async function apiGet(action, params = {}) {
    const url = new URL(CONFIG.API_URL);
    url.searchParams.set('action', action);
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
    const res = await fetch(url.toString());
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Erreur API');
    return json;
  }

  async function apiPost(action, payload = {}) {
    const res = await fetch(CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, token: state.token, ...payload })
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Erreur API');
    return json;
  }

  // -------------------------------------------------------------------
  // LOGIN
  // -------------------------------------------------------------------
  function bindLogin() {
    $('#loginBtn').addEventListener('click', doLogin);
    $('#loginPassword').addEventListener('keydown', (e) => { if (e.key === 'Enter') doLogin(); });
  }

  async function doLogin() {
    const username = $('#loginUsername').value.trim();
    const password = $('#loginPassword').value;
    if (!username || !password) { showToast('Veuillez remplir tous les champs.', 'error'); return; }

    const btn = $('#loginBtn');
    btn.disabled = true;
    btn.textContent = 'Connexion...';
    try {
      const res = await fetch(CONFIG.API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'login', username, password })
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Connexion impossible.');

      state.token = json.data.token;
      state.username = json.data.username;
      sessionStorage.setItem('qrmenu_admin_token', state.token);
      sessionStorage.setItem('qrmenu_admin_user', state.username);

      $('#sidebarUser').textContent = state.username;
      showShell();
      await loadEverything();
      showToast('✅ Connexion réussie.', 'success');
    } catch (err) {
      showToast('❌ ' + err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Se connecter';
    }
  }

  function showShell() {
    $('#loginScreen').style.display = 'none';
    $('#adminShell').classList.add('visible');
  }

  function logout() {
    sessionStorage.removeItem('qrmenu_admin_token');
    sessionStorage.removeItem('qrmenu_admin_user');
    state.token = '';
    $('#adminShell').classList.remove('visible');
    $('#loginScreen').style.display = 'flex';
  }

  // -------------------------------------------------------------------
  // SHELL / NAVIGATION
  // -------------------------------------------------------------------
  function bindShellEvents() {
    $$('.sidebar-link').forEach(link => {
      link.addEventListener('click', () => {
        $$('.sidebar-link').forEach(l => l.classList.remove('active'));
        link.classList.add('active');
        $$('.admin-page').forEach(p => p.classList.remove('active'));
        $(`#page-${link.dataset.page}`).classList.add('active');
        $('#adminSidebar').classList.remove('open');
        $('#sidebarOverlay').classList.remove('visible');
      });
    });

    $('#logoutBtn').addEventListener('click', logout);
    $('#hamburgerBtn').addEventListener('click', () => {
      $('#adminSidebar').classList.add('open');
      $('#sidebarOverlay').classList.add('visible');
    });
    $('#sidebarOverlay').addEventListener('click', () => {
      $('#adminSidebar').classList.remove('open');
      $('#sidebarOverlay').classList.remove('visible');
    });

    $('#addProductBtn').addEventListener('click', () => openProductModal());
    $('#addCategoryBtn').addEventListener('click', () => openCategoryModal());
    $('#addTableBtn').addEventListener('click', () => openTableModal());
    $('#refreshOrdersBtn').addEventListener('click', loadOrders);

    $('#productSearch').addEventListener('input', (e) => renderProductsTable(e.target.value));

    $$('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
  }

  function closeModal(id) { $('#' + id).classList.remove('visible'); }
  function openModal(id) { $('#' + id).classList.add('visible'); }

  // -------------------------------------------------------------------
  // LOAD DATA
  // -------------------------------------------------------------------
  async function loadEverything() {
    try {
      const menu = await apiGet('getMenuData');
      state.products = menu.data.products || [];
      state.categories = menu.data.categories || [];
      state.tables = menu.data.tables || [];
      state.settings = menu.data.settings || {};

      renderDashboard();
      renderProductsTable();
      renderCategoriesTable();
      renderTables();
      populateSettingsForm();
      populateCategorySelect();

      await loadOrders();
    } catch (err) {
      showToast('❌ ' + err.message, 'error');
    }
  }

  async function loadOrders() {
    try {
      const res = await apiGet('getOrders', { token: state.token });
      state.orders = (res.data.orders || []).sort((a, b) => (b.OrderID || '').localeCompare(a.OrderID || ''));
      renderOrdersTable();
      renderDashboard();
    } catch (err) {
      showToast('❌ ' + err.message, 'error');
    }
  }

  // -------------------------------------------------------------------
  // DASHBOARD
  // -------------------------------------------------------------------
  function renderDashboard() {
    const total = state.products.length;
    const available = state.products.filter(p => String(p.Disponible).toUpperCase() !== 'FALSE').length;
    const unavailable = total - available;
    const todayStr = new Date().toISOString().slice(0, 10);
    const todaysOrders = state.orders.filter(o => String(o.Date).startsWith(todayStr));
    const revenue = todaysOrders.reduce((s, o) => s + (Number(o.Total_DA) || 0), 0);

    $('#statsGrid').innerHTML = `
      ${statCard(total, 'Produits')}
      ${statCard(state.categories.length, 'Catégories')}
      ${statCard(available, 'Disponibles')}
      ${statCard(unavailable, 'Indisponibles')}
      ${statCard(todaysOrders.length, "Commandes aujourd'hui")}
      ${statCard(revenue.toLocaleString('fr-FR') + ' DA', "Chiffre d'affaires du jour")}
    `;

    const tbody = $('#recentOrdersTable tbody');
    const recent = state.orders.slice(0, 6);
    tbody.innerHTML = recent.length ? recent.map(o => `
      <tr>
        <td>${escapeHtml(o.OrderID)}</td>
        <td>${escapeHtml(o.Heure)}</td>
        <td>${escapeHtml(o.TableID)}</td>
        <td>${Number(o.Total_DA).toLocaleString('fr-FR')} DA</td>
        <td>${statusBadge(o.Statut)}</td>
      </tr>`).join('') : `<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:20px;">Aucune commande</td></tr>`;
  }

  function statCard(value, label) {
    return `<div class="stat-card"><div class="stat-value">${value}</div><div class="stat-label">${label}</div></div>`;
  }

  function statusBadge(status) {
    const map = {
      NOUVELLE: 'badge-info', EN_PREPARATION: 'badge-warning', PRETE: 'badge-success',
      LIVREE: 'badge-success', ANNULEE: 'badge-danger'
    };
    return `<span class="badge ${map[status] || 'badge-info'}">${status || '—'}</span>`;
  }

  // -------------------------------------------------------------------
  // PRODUCTS
  // -------------------------------------------------------------------
  function populateCategorySelect() {
    const select = $('#prodCategorie');
    select.innerHTML = state.categories.map(c => `<option value="${escapeHtml(c.CategorieID)}">${escapeHtml(c.CategorieFR)}</option>`).join('');
  }

  function renderProductsTable(filterTerm = '') {
    const term = filterTerm.trim().toLowerCase();
    const tbody = $('#productsTableBody');
    const rows = state.products.filter(p => {
      if (!term) return true;
      return (p.NomFR || '').toLowerCase().includes(term) || (p.NomAR || '').includes(term);
    });

    tbody.innerHTML = rows.length ? rows.map(p => {
      const available = String(p.Disponible).toUpperCase() !== 'FALSE';
      const cat = state.categories.find(c => c.CategorieID === p.CategorieID);
      return `
      <tr data-id="${escapeHtml(p.ProduitID)}">
        <td>${p.Image ? `<img class="table-thumb" src="${escapeHtml(p.Image)}">` : '<div class="table-thumb"></div>'}</td>
        <td>${escapeHtml(p.NomFR)}</td>
        <td>${escapeHtml(cat ? cat.CategorieFR : p.CategorieID)}</td>
        <td>${Number(p.Prix_DA).toLocaleString('fr-FR')} DA</td>
        <td>${available ? '<span class="badge badge-success">Disponible</span>' : '<span class="badge badge-danger">Indisponible</span>'}</td>
        <td>
          <div class="row-actions">
            <button class="action-btn" data-action="edit" title="Modifier">✏️</button>
            <button class="action-btn" data-action="toggle" title="${available ? 'Désactiver' : 'Activer'}">${available ? '🔴' : '🟢'}</button>
            <button class="action-btn" data-action="delete" title="Supprimer">🗑️</button>
          </div>
        </td>
      </tr>`;
    }).join('') : `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:24px;">Aucun produit</td></tr>`;

    tbody.querySelectorAll('tr').forEach(row => {
      const id = row.dataset.id;
      row.querySelector('[data-action="edit"]')?.addEventListener('click', () => openProductModal(id));
      row.querySelector('[data-action="toggle"]')?.addEventListener('click', () => toggleProductAvailability(id));
      row.querySelector('[data-action="delete"]')?.addEventListener('click', () => {
        const p = state.products.find(x => x.ProduitID === id);
        confirmDelete(p.NomFR, async () => {
          await apiPost('deleteProduct', { ProduitID: id, hard: true });
          showToast('✅ Produit supprimé.', 'success');
          await loadEverything();
        });
      });
    });
  }

  async function toggleProductAvailability(id) {
    const p = state.products.find(x => x.ProduitID === id);
    const nowAvailable = String(p.Disponible).toUpperCase() === 'FALSE';
    try {
      await apiPost('updateProduct', { product: { ...p, Disponible: nowAvailable } });
      showToast('✅ Disponibilité mise à jour.', 'success');
      await loadEverything();
    } catch (err) { showToast('❌ ' + err.message, 'error'); }
  }

  function bindProductModal() {
    bindImageZone('productImageZone', ['productImageGallery', 'productImageCamera'], 'productImagePreview', 'productImageHint', 'product');
    $('#saveProductBtn').addEventListener('click', saveProduct);
  }

  function openProductModal(productId = null) {
    state.editingProductId = productId;
    state.pendingImage = { base64: null, mimeType: null, target: null };
    populateCategorySelect();

    if (productId) {
      const p = state.products.find(x => x.ProduitID === productId);
      $('#productModalTitle').textContent = 'Modifier le produit';
      $('#prodId').value = p.ProduitID; $('#prodId').disabled = true;
      $('#prodCategorie').value = p.CategorieID;
      $('#prodPrix').value = p.Prix_DA;
      $('#prodNomFR').value = p.NomFR; $('#prodNomAR').value = p.NomAR;
      $('#prodDescFR').value = p.DescriptionFR || ''; $('#prodDescAR').value = p.DescriptionAR || '';
      $('#prodOrdre').value = p.Ordre || 1;
      $('#prodDisponible').value = String(p.Disponible).toUpperCase() === 'FALSE' ? 'FALSE' : 'TRUE';
      if (p.Image) { $('#productImagePreview').src = p.Image; $('#productImagePreview').style.display = 'block'; $('#productImageHint').style.display = 'none'; }
      else { $('#productImagePreview').style.display = 'none'; $('#productImageHint').style.display = 'block'; }
    } else {
      $('#productModalTitle').textContent = 'Ajouter un produit';
      $('#prodId').value = ''; $('#prodId').disabled = false;
      $('#prodPrix').value = ''; $('#prodNomFR').value = ''; $('#prodNomAR').value = '';
      $('#prodDescFR').value = ''; $('#prodDescAR').value = ''; $('#prodOrdre').value = 1;
      $('#prodDisponible').value = 'TRUE';
      $('#productImagePreview').style.display = 'none'; $('#productImageHint').style.display = 'block';
    }
    openModal('productModalOverlay');
  }

  async function saveProduct() {
    const id = $('#prodId').value.trim();
    const nomFR = $('#prodNomFR').value.trim();
    const nomAR = $('#prodNomAR').value.trim();
    const categorieId = $('#prodCategorie').value;
    const prix = Number($('#prodPrix').value);

    if (!id || !nomFR || !nomAR || !categorieId || !prix || prix <= 0) {
      showToast('❌ Veuillez remplir tous les champs obligatoires.', 'error');
      return;
    }

    const btn = $('#saveProductBtn');
    btn.disabled = true;
    btn.textContent = 'Enregistrement...';
    try {
      let imageUrl = state.editingProductId ? (state.products.find(p => p.ProduitID === state.editingProductId)?.Image || '') : '';
      if (state.pendingImage.base64 && state.pendingImage.target === 'product') {
        btn.textContent = "Upload de l'image...";
        const uploadRes = await apiPost('uploadImage', {
          base64Data: state.pendingImage.base64, mimeType: state.pendingImage.mimeType,
          folder: 'Products', idPrefix: id
        });
        imageUrl = uploadRes.data.url;
      }

      const cat = state.categories.find(c => c.CategorieID === categorieId);
      const product = {
        MagasinId: CONFIG.MAGASIN_ID, CategorieID: categorieId,
        CategorieFR: cat ? cat.CategorieFR : '', CategorieAR: cat ? cat.CategorieAR : '',
        ProduitID: id, NomFR: nomFR, NomAR: nomAR,
        DescriptionFR: $('#prodDescFR').value.trim(), DescriptionAR: $('#prodDescAR').value.trim(),
        Prix_DA: prix, Image: imageUrl,
        Disponible: $('#prodDisponible').value === 'TRUE',
        Ordre: Number($('#prodOrdre').value) || 1
      };

      await apiPost(state.editingProductId ? 'updateProduct' : 'addProduct', { product });
      showToast('✅ Produit enregistré avec succès.', 'success');
      closeModal('productModalOverlay');
      await loadEverything();
    } catch (err) {
      showToast('❌ ' + err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Enregistrer';
    }
  }

  // -------------------------------------------------------------------
  // CATEGORIES
  // -------------------------------------------------------------------
  function bindCategoryModal() {
    bindImageZone('categoryImageZone', ['categoryImageInput'], 'categoryImagePreview', 'categoryImageHint', 'category');
    $('#saveCategoryBtn').addEventListener('click', saveCategory);
  }

  function renderCategoriesTable() {
    const tbody = $('#categoriesTableBody');
    const sorted = [...state.categories].sort((a, b) => (Number(a.Ordre) || 0) - (Number(b.Ordre) || 0));
    tbody.innerHTML = sorted.length ? sorted.map(c => {
      const available = String(c.Disponible).toUpperCase() !== 'FALSE';
      return `
      <tr data-id="${escapeHtml(c.CategorieID)}">
        <td>${c.Image ? `<img class="table-thumb" src="${escapeHtml(c.Image)}">` : '<div class="table-thumb"></div>'}</td>
        <td>${escapeHtml(c.CategorieFR)}</td>
        <td>${escapeHtml(c.CategorieAR)}</td>
        <td>${c.Icon || ''}</td>
        <td>${c.Ordre || ''}</td>
        <td>${available ? '<span class="badge badge-success">Actif</span>' : '<span class="badge badge-danger">Inactif</span>'}</td>
        <td>
          <div class="row-actions">
            <button class="action-btn" data-action="edit" title="Modifier">✏️</button>
            <button class="action-btn" data-action="toggle" title="${available ? 'Désactiver' : 'Activer'}">${available ? '🔴' : '🟢'}</button>
            <button class="action-btn" data-action="delete" title="Supprimer">🗑️</button>
          </div>
        </td>
      </tr>`;
    }).join('') : `<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:24px;">Aucune catégorie</td></tr>`;

    tbody.querySelectorAll('tr').forEach(row => {
      const id = row.dataset.id;
      row.querySelector('[data-action="edit"]')?.addEventListener('click', () => openCategoryModal(id));
      row.querySelector('[data-action="toggle"]')?.addEventListener('click', () => toggleCategoryAvailability(id));
      row.querySelector('[data-action="delete"]')?.addEventListener('click', () => {
        const c = state.categories.find(x => x.CategorieID === id);
        confirmDelete(c.CategorieFR, async () => {
          await apiPost('deleteCategory', { CategorieID: id, hard: true });
          showToast('✅ Catégorie supprimée.', 'success');
          await loadEverything();
        });
      });
    });
  }

  async function toggleCategoryAvailability(id) {
    const c = state.categories.find(x => x.CategorieID === id);
    const nowAvailable = String(c.Disponible).toUpperCase() === 'FALSE';
    try {
      await apiPost('updateCategory', { category: { ...c, Disponible: nowAvailable } });
      showToast('✅ Statut mis à jour.', 'success');
      await loadEverything();
    } catch (err) { showToast('❌ ' + err.message, 'error'); }
  }

  function openCategoryModal(categoryId = null) {
    state.editingCategoryId = categoryId;
    state.pendingImage = { base64: null, mimeType: null, target: null };

    if (categoryId) {
      const c = state.categories.find(x => x.CategorieID === categoryId);
      $('#categoryModalTitle').textContent = 'Modifier la catégorie';
      $('#catId').value = c.CategorieID; $('#catId').disabled = true;
      $('#catIcon').value = c.Icon || ''; $('#catNomFR').value = c.CategorieFR; $('#catNomAR').value = c.CategorieAR;
      $('#catOrdre').value = c.Ordre || 1;
      $('#catDisponible').value = String(c.Disponible).toUpperCase() === 'FALSE' ? 'FALSE' : 'TRUE';
      if (c.Image) { $('#categoryImagePreview').src = c.Image; $('#categoryImagePreview').style.display = 'block'; $('#categoryImageHint').style.display = 'none'; }
      else { $('#categoryImagePreview').style.display = 'none'; $('#categoryImageHint').style.display = 'block'; }
    } else {
      $('#categoryModalTitle').textContent = 'Ajouter une catégorie';
      $('#catId').value = ''; $('#catId').disabled = false;
      $('#catIcon').value = ''; $('#catNomFR').value = ''; $('#catNomAR').value = ''; $('#catOrdre').value = 1;
      $('#catDisponible').value = 'TRUE';
      $('#categoryImagePreview').style.display = 'none'; $('#categoryImageHint').style.display = 'block';
    }
    openModal('categoryModalOverlay');
  }

  async function saveCategory() {
    const id = $('#catId').value.trim();
    const nomFR = $('#catNomFR').value.trim();
    const nomAR = $('#catNomAR').value.trim();
    if (!id || !nomFR || !nomAR) { showToast('❌ Champs obligatoires manquants.', 'error'); return; }

    const btn = $('#saveCategoryBtn');
    btn.disabled = true; btn.textContent = 'Enregistrement...';
    try {
      let imageUrl = state.editingCategoryId ? (state.categories.find(c => c.CategorieID === state.editingCategoryId)?.Image || '') : '';
      if (state.pendingImage.base64 && state.pendingImage.target === 'category') {
        btn.textContent = "Upload de l'image...";
        const uploadRes = await apiPost('uploadImage', {
          base64Data: state.pendingImage.base64, mimeType: state.pendingImage.mimeType,
          folder: 'Categories', idPrefix: id
        });
        imageUrl = uploadRes.data.url;
      }

      const category = {
        CategorieID: id, CategorieFR: nomFR, CategorieAR: nomAR, Image: imageUrl,
        Icon: $('#catIcon').value.trim(), Ordre: Number($('#catOrdre').value) || 1,
        Disponible: $('#catDisponible').value === 'TRUE'
      };
      await apiPost(state.editingCategoryId ? 'updateCategory' : 'addCategory', { category });
      showToast('✅ Catégorie enregistrée avec succès.', 'success');
      closeModal('categoryModalOverlay');
      await loadEverything();
    } catch (err) {
      showToast('❌ ' + err.message, 'error');
    } finally {
      btn.disabled = false; btn.textContent = 'Enregistrer';
    }
  }

  // -------------------------------------------------------------------
  // TABLES
  // -------------------------------------------------------------------
  function bindTableModal() { $('#saveTableBtn').addEventListener('click', saveTable); }

  function renderTables() {
    const grid = $('#tablesGrid');
    grid.innerHTML = state.tables.length ? state.tables.map(t => `
      <div class="table-card" data-id="${escapeHtml(t.TableID)}">
        <h4>${escapeHtml(t.NomTable)}</h4>
        <div class="table-url">${buildTableUrl(t.TableID)}</div>
        <div class="qr-canvas-wrap" id="qr-${cssId(t.TableID)}"></div>
        <div class="row-actions" style="justify-content:center;margin-top:8px;">
          <button class="action-btn" data-action="copy" title="Copier le lien">🔗</button>
          <button class="action-btn" data-action="download" title="Télécharger QR">⬇️</button>
          <button class="action-btn" data-action="edit" title="Modifier">✏️</button>
          <button class="action-btn" data-action="delete" title="Supprimer">🗑️</button>
        </div>
      </div>`).join('') : `<div class="empty-state" style="grid-column:1/-1;"><div class="emoji">🪑</div><p>Aucune table</p></div>`;

    state.tables.forEach(t => {
      const el = document.getElementById('qr-' + cssId(t.TableID));
      if (el && window.QRCode) {
        el.innerHTML = '';
        new QRCode(el, { text: buildTableUrl(t.TableID), width: 124, height: 124, colorDark: '#221B14', colorLight: '#ffffff' });
      }
    });

    grid.querySelectorAll('.table-card').forEach(card => {
      const id = card.dataset.id;
      const t = state.tables.find(x => x.TableID === id);
      card.querySelector('[data-action="copy"]').addEventListener('click', () => {
        navigator.clipboard.writeText(buildTableUrl(id));
        showToast('🔗 Lien copié.', 'success');
      });
      card.querySelector('[data-action="download"]').addEventListener('click', () => {
        const canvas = card.querySelector('canvas');
        if (!canvas) return;
        const link = document.createElement('a');
        link.download = `QR_${id}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      });
      card.querySelector('[data-action="edit"]').addEventListener('click', () => openTableModal(id));
      card.querySelector('[data-action="delete"]').addEventListener('click', () => {
        confirmDelete(t.NomTable, async () => {
          await apiPost('deleteTable', { TableID: id });
          showToast('✅ Table supprimée.', 'success');
          await loadEverything();
        });
      });
    });
  }

  function buildTableUrl(tableId) {
    const base = (CONFIG.SITE_URL && CONFIG.SITE_URL.indexOf('http') === 0) ? CONFIG.SITE_URL : window.location.origin + window.location.pathname.replace('admin.html', '');
    const cleanBase = base.endsWith('/') ? base : base + '/';
    return `${cleanBase}index.html?table=${encodeURIComponent(tableId)}`;
  }

  function cssId(str) { return String(str).replace(/[^a-zA-Z0-9]/g, '_'); }

  function openTableModal(tableId = null) {
    state.editingTableId = tableId;
    if (tableId) {
      const t = state.tables.find(x => x.TableID === tableId);
      $('#tableModalTitle').textContent = 'Modifier la table';
      $('#tblId').value = t.TableID; $('#tblId').disabled = true;
      $('#tblNumero').value = t.NumeroTable || ''; $('#tblNom').value = t.NomTable;
      $('#tblDisponible').value = String(t.Disponible).toUpperCase() === 'FALSE' ? 'FALSE' : 'TRUE';
    } else {
      $('#tableModalTitle').textContent = 'Ajouter une table';
      $('#tblId').value = ''; $('#tblId').disabled = false;
      $('#tblNumero').value = ''; $('#tblNom').value = ''; $('#tblDisponible').value = 'TRUE';
    }
    openModal('tableModalOverlay');
  }

  async function saveTable() {
    const id = $('#tblId').value.trim();
    const nom = $('#tblNom').value.trim();
    if (!id || !nom) { showToast('❌ Champs obligatoires manquants.', 'error'); return; }

    const btn = $('#saveTableBtn');
    btn.disabled = true; btn.textContent = 'Enregistrement...';
    try {
      const table = {
        TableID: id, NomTable: nom, NumeroTable: $('#tblNumero').value.trim(),
        QR_URL: buildTableUrl(id), Disponible: $('#tblDisponible').value === 'TRUE',
        PositionX: 0, PositionY: 0
      };
      await apiPost(state.editingTableId ? 'updateTable' : 'addTable', { table });
      showToast('✅ Table enregistrée avec succès.', 'success');
      closeModal('tableModalOverlay');
      await loadEverything();
    } catch (err) {
      showToast('❌ ' + err.message, 'error');
    } finally {
      btn.disabled = false; btn.textContent = 'Enregistrer';
    }
  }

  // -------------------------------------------------------------------
  // ORDERS
  // -------------------------------------------------------------------
  const STATUS_FLOW = ['NOUVELLE', 'EN_PREPARATION', 'PRETE', 'LIVREE', 'ANNULEE'];

  function renderOrdersTable() {
    const tbody = $('#ordersTableBody');
    tbody.innerHTML = state.orders.length ? state.orders.map(o => `
      <tr data-id="${escapeHtml(o.OrderID)}">
        <td>${escapeHtml(o.OrderID)}</td>
        <td>${escapeHtml(o.Heure)}</td>
        <td>${escapeHtml(o.TableID)}</td>
        <td>${escapeHtml(o.Client || '—')}</td>
        <td>${Number(o.Total_DA).toLocaleString('fr-FR')} DA</td>
        <td>
          <select class="form-select status-select" style="padding:6px 10px;font-size:0.8rem;">
            ${STATUS_FLOW.map(s => `<option value="${s}" ${s === o.Statut ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </td>
      </tr>`).join('') : `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:24px;">Aucune commande</td></tr>`;

    tbody.querySelectorAll('tr').forEach(row => {
      const id = row.dataset.id;
      row.querySelector('.status-select')?.addEventListener('change', async (e) => {
        try {
          await apiPost('updateOrderStatus', { OrderID: id, Statut: e.target.value });
          showToast('✅ Statut mis à jour.', 'success');
          await loadOrders();
        } catch (err) { showToast('❌ ' + err.message, 'error'); }
      });
    });
  }

  // -------------------------------------------------------------------
  // SETTINGS
  // -------------------------------------------------------------------
  function bindSettingsPage() {
    bindImageZone('logoUploadZone', ['logoFileInput'], 'logoPreview', 'logoUploadHint', 'logo');
    $('#saveSettingsBtn').addEventListener('click', saveSettings);
  }

  function populateSettingsForm() {
    const s = state.settings;
    $('#setNomFR').value = s.NomRestaurantFR || '';
    $('#setNomAR').value = s.NomRestaurantAR || '';
    $('#setTelephone').value = s.Telephone || '';
    $('#setWhatsApp').value = s.WhatsApp || '';
    $('#setAdresseFR').value = s.AdresseFR || '';
    $('#setAdresseAR').value = s.AdresseAR || '';
    $('#setGoogleMaps').value = s.GoogleMaps || '';
    $('#setInstagram').value = s.Instagram || '';
    $('#setFacebook').value = s.Facebook || '';
    $('#setCouleurPrincipale').value = s.CouleurPrincipale || '#C1440E';
    $('#setCouleurSecondaire').value = s.CouleurSecondaire || '#2F5233';
    $('#setMessageFR').value = s.MessageAccueilFR || '';
    $('#setMessageAR').value = s.MessageAccueilAR || '';
    if (s.Logo) { $('#logoPreview').src = s.Logo; $('#logoPreview').style.display = 'block'; $('#logoUploadHint').style.display = 'none'; }
  }

  async function saveSettings() {
    const btn = $('#saveSettingsBtn');
    btn.disabled = true; btn.textContent = 'Enregistrement...';
    try {
      let logoUrl = state.settings.Logo || '';
      if (state.pendingImage.base64 && state.pendingImage.target === 'logo') {
        btn.textContent = "Upload du logo...";
        const uploadRes = await apiPost('uploadImage', {
          base64Data: state.pendingImage.base64, mimeType: state.pendingImage.mimeType,
          folder: 'Logo', idPrefix: 'LOGO'
        });
        logoUrl = uploadRes.data.url;
      }

      const settings = {
        MagasinId: CONFIG.MAGASIN_ID,
        NomRestaurantFR: $('#setNomFR').value.trim(), NomRestaurantAR: $('#setNomAR').value.trim(),
        Logo: logoUrl, Telephone: $('#setTelephone').value.trim(), WhatsApp: $('#setWhatsApp').value.trim(),
        AdresseFR: $('#setAdresseFR').value.trim(), AdresseAR: $('#setAdresseAR').value.trim(),
        GoogleMaps: $('#setGoogleMaps').value.trim(), Instagram: $('#setInstagram').value.trim(),
        Facebook: $('#setFacebook').value.trim(), Theme: 'light',
        CouleurPrincipale: $('#setCouleurPrincipale').value, CouleurSecondaire: $('#setCouleurSecondaire').value,
        MessageAccueilFR: $('#setMessageFR').value.trim(), MessageAccueilAR: $('#setMessageAR').value.trim(),
        Devise: 'DA'
      };
      await apiPost('saveSettings', { settings });
      showToast('✅ Paramètres enregistrés avec succès.', 'success');
      await loadEverything();
    } catch (err) {
      showToast('❌ ' + err.message, 'error');
    } finally {
      btn.disabled = false; btn.textContent = 'Enregistrer';
    }
  }

  // -------------------------------------------------------------------
  // IMAGE UPLOAD HELPER (galerie + caméra, preview, conversion base64)
  // -------------------------------------------------------------------
  function bindImageZone(zoneId, inputIds, previewId, hintId, target) {
    const zone = $('#' + zoneId);
    if (!zone) return;
    zone.addEventListener('click', (e) => {
      if (e.target.closest('label')) return; // laisse le label ouvrir son propre input
      $('#' + inputIds[0]).click();
    });
    inputIds.forEach(inputId => {
      const input = $('#' + inputId);
      if (!input) return;
      input.addEventListener('change', (e) => handleImageSelect(e, previewId, hintId, target));
    });
  }

  function handleImageSelect(e, previewId, hintId, target) {
    const file = e.target.files[0];
    if (!file) return;
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) { showToast('❌ Format non supporté (JPG, PNG, WebP).', 'error'); return; }
    if (file.size > 5 * 1024 * 1024) { showToast('❌ Image trop volumineuse (max 5 Mo).', 'error'); return; }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const base64 = dataUrl.split(',')[1];
      state.pendingImage = { base64, mimeType: file.type, target };
      $('#' + previewId).src = dataUrl;
      $('#' + previewId).style.display = 'block';
      const hint = $('#' + hintId);
      if (hint) hint.style.display = 'none';
    };
    reader.readAsDataURL(file);
  }

  // -------------------------------------------------------------------
  // CONFIRM DELETE MODAL
  // -------------------------------------------------------------------
  function bindConfirmModal() {
    $('#confirmDeleteBtn').addEventListener('click', async () => {
      const btn = $('#confirmDeleteBtn');
      btn.disabled = true; btn.textContent = 'Suppression...';
      try {
        if (state.confirmAction) await state.confirmAction();
        closeModal('confirmModalOverlay');
      } catch (err) {
        showToast('❌ ' + err.message, 'error');
      } finally {
        btn.disabled = false; btn.textContent = 'Supprimer';
      }
    });
  }

  function confirmDelete(name, action) {
    $('#confirmTargetName').textContent = name || '';
    state.confirmAction = action;
    openModal('confirmModalOverlay');
  }

  // -------------------------------------------------------------------
  // TOASTS
  // -------------------------------------------------------------------
  function showToast(message, type = '') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    $('#toastContainer').appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
})();
