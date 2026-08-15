/**
 * ============================================================================
 *  APP.JS — QR MENU — Logique client
 * ============================================================================
 */

(() => {
  'use strict';

  // -------------------------------------------------------------------
  // I18N
  // -------------------------------------------------------------------
  const I18N = {
    fr: {
      search: 'Rechercher un plat...', myOrder: '🛒 Ma commande', total: 'Total', clear: 'Vider',
      order: 'Commander', orderDetails: 'Détails de la commande', sendToKitchen: 'Envoyer en cuisine',
      viaWhatsapp: 'Via WhatsApp', tableLabel: 'Table', nameLabel: 'Nom', phoneLabel: 'Téléphone',
      commentLabel: 'Commentaire', confirmOrder: 'Confirmer la commande', addToCart: 'Ajouter au panier',
      available: 'Disponible', unavailable: 'INDISPONIBLE', price: 'Prix', emptyMenu: 'Aucun plat trouvé.',
      loadError: '❌ Impossible de charger le menu. Veuillez vérifier votre connexion.',
      orderSuccess: '✅ Commande envoyée avec succès.', orderError: 'Impossible d\'envoyer la commande.',
      cartEmpty: 'Votre panier est vide.', tableWord: 'Table', item: 'article', items: 'articles',
      loading: 'Chargement...', sending: 'Envoi...'
    },
    ar: {
      search: 'بحث عن طبق...', myOrder: '🛒 طلبي', total: 'المجموع', clear: 'إفراغ',
      order: 'اطلب', orderDetails: 'تفاصيل الطلب', sendToKitchen: 'إرسال إلى المطبخ',
      viaWhatsapp: 'عبر واتساب', tableLabel: 'الطاولة', nameLabel: 'الاسم', phoneLabel: 'الهاتف',
      commentLabel: 'ملاحظة', confirmOrder: 'تأكيد الطلب', addToCart: 'أضف إلى الطلب',
      available: 'متوفر', unavailable: 'غير متوفر', price: 'السعر', emptyMenu: 'لا يوجد أطباق.',
      loadError: '❌ تعذر تحميل القائمة. تحقق من اتصالك.',
      orderSuccess: '✅ تم إرسال الطلب بنجاح.', orderError: 'تعذر إرسال الطلب.',
      cartEmpty: 'طلبك فارغ.', tableWord: 'طاولة', item: 'عنصر', items: 'عناصر',
      loading: 'جارٍ التحميل...', sending: 'جارٍ الإرسال...'
    }
  };

  // -------------------------------------------------------------------
  // STATE
  // -------------------------------------------------------------------
  const state = {
    lang: localStorage.getItem('qrmenu_lang') || CONFIG.DEFAULT_LANGUAGE || 'fr',
    theme: localStorage.getItem('qrmenu_theme') || 'light',
    products: [],
    categories: [],
    settings: {},
    tableId: new URLSearchParams(window.location.search).get('table') || '',
    cart: JSON.parse(localStorage.getItem('qrmenu_cart') || '{}'),
    activeCategory: 'all',
    searchTerm: '',
    orderMode: 'sheets'
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const t = (key) => (I18N[state.lang] && I18N[state.lang][key]) || I18N.fr[key] || key;
  const currency = () => (state.settings.Devise || CONFIG.CURRENCY || 'DA');
  const formatPrice = (n) => `${Number(n).toLocaleString('fr-FR')} ${currency()}`;

  // -------------------------------------------------------------------
  // INIT
  // -------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    applyTheme();
    applyLanguage();
    bindGlobalEvents();
    renderTableBadge();

    try {
      const res = await apiGet('getMenuData');
      state.products = res.data.products || [];
      state.categories = (res.data.categories || []).filter(c => String(c.Disponible).toUpperCase() !== 'FALSE');
      state.settings = res.data.settings || {};
      applySettingsToUI();
      renderCategories();
      renderMenu();
    } catch (err) {
      showToast(t('loadError'), 'error');
      $('#menuContainer').innerHTML = `<div class="empty-state"><div class="emoji">📡</div><p>${t('loadError')}</p></div>`;
    }

    updateCartUI();
  }

  // -------------------------------------------------------------------
  // API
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
      body: JSON.stringify({ action, ...payload })
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Erreur API');
    return json;
  }

  // -------------------------------------------------------------------
  // THEME / LANGUAGE
  // -------------------------------------------------------------------
  function applyTheme() {
    document.body.setAttribute('data-theme', state.theme);
    $('#themeToggle').textContent = state.theme === 'dark' ? '☀️' : '🌙';
  }

  function applyLanguage() {
    document.documentElement.lang = state.lang;
    document.body.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    $('#langToggle').textContent = state.lang === 'ar' ? 'FR' : 'العربية';
    $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  }

  function applySettingsToUI() {
    const s = state.settings;
    const nameKey = state.lang === 'ar' ? 'NomRestaurantAR' : 'NomRestaurantFR';
    const msgKey = state.lang === 'ar' ? 'MessageAccueilAR' : 'MessageAccueilFR';
    if (s[nameKey]) { $('#brandName').textContent = s[nameKey]; document.title = s[nameKey]; }
    if (s[msgKey]) $('#brandMessage').textContent = s[msgKey];
    if (s.Logo) $('#brandLogo').src = s.Logo;

    const socials = [];
    if (s.Instagram) socials.push(`<a href="${s.Instagram}" target="_blank" rel="noopener">📷</a>`);
    if (s.Facebook) socials.push(`<a href="${s.Facebook}" target="_blank" rel="noopener">📘</a>`);
    if (s.GoogleMaps) socials.push(`<a href="${s.GoogleMaps}" target="_blank" rel="noopener">📍</a>`);
    $('#footerSocials').innerHTML = socials.join('');
    const addrKey = state.lang === 'ar' ? 'AdresseAR' : 'AdresseFR';
    $('#footerAddress').textContent = s[addrKey] || '';
    $('#footerYear').textContent = new Date().getFullYear();
  }

  // -------------------------------------------------------------------
  // RENDER: TABLE BADGE
  // -------------------------------------------------------------------
  function renderTableBadge() {
    if (!state.tableId) { $('#tableBadgeWrap').innerHTML = ''; return; }
    $('#tableBadgeWrap').innerHTML = `<span class="table-badge">🪑 ${t('tableWord')} : ${escapeHtml(state.tableId)}</span>`;
  }

  // -------------------------------------------------------------------
  // RENDER: CATEGORIES
  // -------------------------------------------------------------------
  function renderCategories() {
    const wrap = $('#categoriesScroll');
    const sorted = [...state.categories].sort((a, b) => (Number(a.Ordre) || 0) - (Number(b.Ordre) || 0));
    let html = `<button class="category-chip ${state.activeCategory === 'all' ? 'active' : ''}" data-cat="all"><span class="cat-icon">🍽️</span><span>${state.lang === 'ar' ? 'الكل' : 'Tout'}</span></button>`;
    sorted.forEach(c => {
      const label = state.lang === 'ar' ? c.CategorieAR : c.CategorieFR;
      html += `<button class="category-chip ${state.activeCategory === c.CategorieID ? 'active' : ''}" data-cat="${c.CategorieID}"><span class="cat-icon">${c.Icon || '🍴'}</span><span>${escapeHtml(label)}</span></button>`;
    });
    wrap.innerHTML = html;
    wrap.querySelectorAll('.category-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeCategory = btn.dataset.cat;
        renderCategories();
        renderMenu();
        document.getElementById('menuContainer').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  // -------------------------------------------------------------------
  // RENDER: MENU / PRODUCTS
  // -------------------------------------------------------------------
  function renderMenu() {
    const container = $('#menuContainer');
    const term = state.searchTerm.trim().toLowerCase();

    let filtered = state.products.filter(p => {
      if (state.activeCategory !== 'all' && p.CategorieID !== state.activeCategory) return false;
      if (term) {
        const haystack = [p.NomFR, p.NomAR, p.DescriptionFR, p.DescriptionAR].join(' ').toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      container.innerHTML = `<div class="empty-state"><div class="emoji">🍽️</div><p>${t('emptyMenu')}</p></div>`;
      return;
    }

    // Group by category when "all" and no search term for a nicer layout
    const groupByCategory = state.activeCategory === 'all';
    let html = '';

    if (groupByCategory) {
      const catOrder = [...state.categories].sort((a, b) => (Number(a.Ordre) || 0) - (Number(b.Ordre) || 0));
      catOrder.forEach(cat => {
        const items = filtered.filter(p => p.CategorieID === cat.CategorieID)
          .sort((a, b) => (Number(a.Ordre) || 0) - (Number(b.Ordre) || 0));
        if (items.length === 0) return;
        const label = state.lang === 'ar' ? cat.CategorieAR : cat.CategorieFR;
        html += `<section class="menu-section"><h2 class="section-title">${cat.Icon || '🍴'} ${escapeHtml(label)}</h2><div class="product-grid">${items.map(productCardHtml).join('')}</div></section>`;
      });
      // uncategorized fallback
      const orphan = filtered.filter(p => !catOrder.some(c => c.CategorieID === p.CategorieID));
      if (orphan.length) html += `<section class="menu-section"><div class="product-grid">${orphan.map(productCardHtml).join('')}</div></section>`;
    } else {
      html = `<section class="menu-section"><div class="product-grid">${filtered.map(productCardHtml).join('')}</div></section>`;
    }

    container.innerHTML = html;

    container.querySelectorAll('.product-card').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.add-btn')) return;
        openProductSheet(card.dataset.id);
      });
    });
    container.querySelectorAll('.add-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (btn.disabled) return;
        addToCart(btn.dataset.id, 1);
        pulseCartFab();
      });
    });
  }

  function productCardHtml(p) {
    const name = state.lang === 'ar' ? p.NomAR : p.NomFR;
    const desc = state.lang === 'ar' ? p.DescriptionAR : p.DescriptionFR;
    const available = String(p.Disponible).toUpperCase() !== 'FALSE';
    const img = p.Image || '';
    return `
      <article class="product-card" data-id="${escapeHtml(p.ProduitID)}">
        <div class="product-image-wrap">
          ${img ? `<img src="${escapeHtml(img)}" alt="${escapeHtml(name)}" loading="lazy">` : ''}
          ${!available ? `<div class="product-unavailable-badge">${t('unavailable')}</div>` : ''}
        </div>
        <div class="product-body">
          <h3 class="product-name">${escapeHtml(name || '')}</h3>
          <p class="product-desc">${escapeHtml(desc || '')}</p>
          <div class="product-footer">
            <span class="price">${formatPrice(p.Prix_DA)}</span>
            <button class="add-btn" data-id="${escapeHtml(p.ProduitID)}" ${!available ? 'disabled' : ''}>+</button>
          </div>
        </div>
      </article>`;
  }

  // -------------------------------------------------------------------
  // PRODUCT DETAIL SHEET
  // -------------------------------------------------------------------
  let currentProduct = null;
  let currentQty = 1;

  function openProductSheet(productId) {
    const p = state.products.find(x => x.ProduitID === productId);
    if (!p) return;
    currentProduct = p;
    currentQty = 1;
    const name = state.lang === 'ar' ? p.NomAR : p.NomFR;
    const desc = state.lang === 'ar' ? p.DescriptionAR : p.DescriptionFR;
    $('#productSheetName').textContent = name || '';
    $('#productSheetDesc').textContent = desc || '';
    $('#productSheetImg').src = p.Image || '';
    $('#productSheetPrice').textContent = formatPrice(p.Prix_DA);
    $('#productSheetQty').textContent = currentQty;
    const available = String(p.Disponible).toUpperCase() !== 'FALSE';
    $('#productSheetAddBtn').disabled = !available;
    openSheet('#productSheet');
  }

  $('#productSheetMinus')?.addEventListener('click', () => {
    if (currentQty > 1) { currentQty--; $('#productSheetQty').textContent = currentQty; }
  });
  $('#productSheetPlus')?.addEventListener('click', () => {
    currentQty++; $('#productSheetQty').textContent = currentQty;
  });
  $('#productSheetAddBtn')?.addEventListener('click', () => {
    if (!currentProduct) return;
    addToCart(currentProduct.ProduitID, currentQty);
    closeAllSheets();
    pulseCartFab();
    showToast(t('addToCart') + ' ✓', 'success');
  });

  // -------------------------------------------------------------------
  // CART
  // -------------------------------------------------------------------
  function addToCart(productId, qty) {
    state.cart[productId] = (state.cart[productId] || 0) + qty;
    persistCart();
    updateCartUI();
  }
  function setCartQty(productId, qty) {
    if (qty <= 0) { delete state.cart[productId]; } else { state.cart[productId] = qty; }
    persistCart();
    updateCartUI();
    renderCartSheet();
  }
  function persistCart() { localStorage.setItem('qrmenu_cart', JSON.stringify(state.cart)); }

  function cartEntries() {
    return Object.entries(state.cart)
      .map(([id, qty]) => ({ product: state.products.find(p => p.ProduitID === id), qty }))
      .filter(e => e.product);
  }

  function cartTotal() {
    return cartEntries().reduce((sum, e) => sum + Number(e.product.Prix_DA) * e.qty, 0);
  }
  function cartCount() {
    return Object.values(state.cart).reduce((a, b) => a + b, 0);
  }

  function updateCartUI() {
    const count = cartCount();
    const total = cartTotal();
    $('#cartCount').textContent = count;
    $('#cartFabTotal').textContent = formatPrice(total);
    $('#cartFab').classList.toggle('visible', count > 0);
    $('#cartTotal').textContent = formatPrice(total);
    $('#checkoutTotal').textContent = formatPrice(total);
  }

  function pulseCartFab() {
    const fab = $('#cartFab');
    fab.style.transform = 'scale(1.04)';
    setTimeout(() => { fab.style.transform = ''; }, 150);
  }

  function renderCartSheet() {
    const entries = cartEntries();
    const body = $('#cartItemsBody');
    if (entries.length === 0) {
      body.innerHTML = `<div class="empty-state"><div class="emoji">🛒</div><p>${t('cartEmpty')}</p></div>`;
      return;
    }
    body.innerHTML = entries.map(e => {
      const name = state.lang === 'ar' ? e.product.NomAR : e.product.NomFR;
      return `
        <div class="cart-item" data-id="${escapeHtml(e.product.ProduitID)}">
          <img class="cart-item-img" src="${escapeHtml(e.product.Image || '')}" alt="">
          <div class="cart-item-info">
            <div class="cart-item-name">${escapeHtml(name || '')}</div>
            <div class="cart-item-price">${formatPrice(e.product.Prix_DA)}</div>
          </div>
          <div class="qty-control">
            <button class="qty-minus">−</button>
            <span>${e.qty}</span>
            <button class="qty-plus">+</button>
          </div>
        </div>`;
    }).join('');

    body.querySelectorAll('.cart-item').forEach(row => {
      const id = row.dataset.id;
      row.querySelector('.qty-minus').addEventListener('click', () => setCartQty(id, (state.cart[id] || 0) - 1));
      row.querySelector('.qty-plus').addEventListener('click', () => setCartQty(id, (state.cart[id] || 0) + 1));
    });
  }

  // -------------------------------------------------------------------
  // SHEETS / OVERLAY
  // -------------------------------------------------------------------
  function openSheet(selector) {
    $('#overlay').classList.add('visible');
    $(selector).classList.add('visible');
  }
  function closeAllSheets() {
    $('#overlay').classList.remove('visible');
    $$('.sheet').forEach(s => s.classList.remove('visible'));
  }

  // -------------------------------------------------------------------
  // CHECKOUT
  // -------------------------------------------------------------------
  function openCheckout() {
    if (cartCount() === 0) return;
    $('#orderTable').value = state.tableId || '—';
    closeAllSheets();
    openSheet('#checkoutSheet');
  }

  function buildWhatsappMessage() {
    const entries = cartEntries();
    const lines = entries.map(e => {
      const name = state.lang === 'ar' ? e.product.NomAR : e.product.NomFR;
      return `${e.qty} x ${name} — ${formatPrice(e.product.Prix_DA)}`;
    });
    const greeting = state.lang === 'ar' ? 'مرحبا،' : 'Bonjour,';
    const tableLine = state.tableId ? `${state.lang === 'ar' ? 'طلب الطاولة' : 'Commande Table'} ${state.tableId}` : '';
    const totalLine = `${t('total')} : ${formatPrice(cartTotal())}`;
    const thanks = state.lang === 'ar' ? 'شكرا.' : 'Merci.';
    return [greeting, '', tableLine, '', ...lines, '', totalLine, '', thanks].filter(l => l !== undefined).join('\n');
  }

  async function submitOrder() {
    const entries = cartEntries();
    if (entries.length === 0) return;

    const btn = $('#confirmOrderBtn');
    const mode = state.orderMode;

    if (mode === 'whatsapp') {
      const phone = (state.settings.WhatsApp || '').replace(/[^0-9+]/g, '');
      const msg = encodeURIComponent(buildWhatsappMessage());
      window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
      return;
    }

    btn.disabled = true;
    btn.textContent = t('sending');
    try {
      const produits = entries.map(e => ({
        ProduitID: e.product.ProduitID,
        Nom: e.product.NomFR,
        Prix: Number(e.product.Prix_DA),
        Qte: e.qty
      }));
      await apiPost('createOrder', {
        order: {
          TableID: state.tableId || 'N/A',
          Client: $('#orderName').value.trim(),
          Telephone: $('#orderPhone').value.trim(),
          Produits: produits,
          Total_DA: cartTotal(),
          Commentaire: $('#orderComment').value.trim()
        }
      });
      showToast(t('orderSuccess'), 'success');
      state.cart = {};
      persistCart();
      updateCartUI();
      closeAllSheets();
    } catch (err) {
      showToast(t('orderError'), 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = t('confirmOrder');
    }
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

  // -------------------------------------------------------------------
  // EVENTS
  // -------------------------------------------------------------------
  function bindGlobalEvents() {
    $('#themeToggle').addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('qrmenu_theme', state.theme);
      applyTheme();
    });

    $('#langToggle').addEventListener('click', () => {
      state.lang = state.lang === 'ar' ? 'fr' : 'ar';
      localStorage.setItem('qrmenu_lang', state.lang);
      applyLanguage();
      applySettingsToUI();
      renderCategories();
      renderMenu();
      updateCartUI();
      if (cartEntries().length) renderCartSheet();
    });

    let searchTimer;
    $('#searchInput').addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      const val = e.target.value;
      searchTimer = setTimeout(() => { state.searchTerm = val; renderMenu(); }, 250);
    });

    $('#cartFab').addEventListener('click', () => { renderCartSheet(); openSheet('#cartSheet'); });
    $('#closeCartSheet').addEventListener('click', closeAllSheets);
    $('#closeCheckoutSheet').addEventListener('click', closeAllSheets);
    $('#closeProductSheet').addEventListener('click', closeAllSheets);
    $('#overlay').addEventListener('click', closeAllSheets);

    $('#clearCartBtn').addEventListener('click', () => {
      state.cart = {};
      persistCart();
      updateCartUI();
      renderCartSheet();
    });

    $('#goToCheckoutBtn').addEventListener('click', openCheckout);
    $('#confirmOrderBtn').addEventListener('click', submitOrder);

    $$('.order-mode-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        $$('.order-mode-tab').forEach(x => x.classList.remove('active'));
        tab.classList.add('active');
        state.orderMode = tab.dataset.mode;
        $('#confirmOrderBtn').textContent = state.orderMode === 'whatsapp'
          ? (state.lang === 'ar' ? 'إرسال عبر واتساب' : 'Envoyer via WhatsApp')
          : t('confirmOrder');
      });
    });
  }

  // -------------------------------------------------------------------
  // HELPERS
  // -------------------------------------------------------------------
  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
})();
