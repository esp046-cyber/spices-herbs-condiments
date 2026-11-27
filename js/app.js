/* ==========================================================================
   2026 Spices, Herbs, & Condiments Guide — Main Application Logic
   ========================================================================== */
(() => {
  'use strict';

  const HEAT_LABELS = [
    '0/5 • No Heat',
    '1/5 • Gentle Warmth',
    '2/5 • Mild Heat',
    '3/5 • Medium Heat',
    '4/5 • Hot',
    '5/5 • Fiery'
  ];

  const REGION_META = [
    {
      key: 'Filipino',
      badge: 'badge-fil',
      desc: 'Vibrant souring agents (calamansi, kamias, batuan), heritage cane & coconut vinegars, umami-rich patis and bagoong, and regional aromatics from Ilocos to Mindanao.'
    },
    {
      key: 'European',
      badge: 'badge-eur',
      desc: 'AOP/DOP regional peppers (Pimentón, Espelette, Calabrian), French fines herbes, aged vinegars, alpine botanicals, and classic Mediterranean condiments.'
    },
    {
      key: 'Asian',
      badge: 'badge-asi',
      desc: 'Fermented umami pastes (miso, gochujang, doubanjiang), málà numbing spices, fragrant Southeast Asian herbs, and origin-specific Indian masalas.'
    },
    {
      key: 'Arabian',
      badge: 'badge-ara',
      desc: 'Levantine za’atar and sumac, Omani dried black lime, smoky Urfa and Aleppo chilies, floral waters, tahini, harissa, and Yemen’s vibrant zhoug.'
    }
  ];

  const TRENDS_2026 = [
    {
      title: '1. Layered Heat & Regional Chilies',
      body: 'In 2026, generic cayenne gives way to origin-specific peppers with fruity, smoky, and citrus dimensions: Aleppo, Urfa Biber, Gochugaru, Kashmiri Chili, Espelette, and Siling Labuyo.',
      filter: { heat: '3' }
    },
    {
      title: '2. "Swicy" & "#Swalty" Evolution',
      body: 'Sweet-meets-spicy (swicy) matures into refined glazes like Harissa-Honey, Gochujang caramel, Calamansi-Honey, and Tamarind glazes, joined by sweet-salty (#swalty) miso and flaky finishing salts.',
      filter: { flavor: 'Swicy' }
    },
    {
      title: '3. Dry Acidity & Citrus Brightness',
      body: 'Chefs finish roasted dishes with bright dry acids—Sumac, Loomi (dried black lime), and Amchur—alongside fresh botanical citrus like Calamansi, Yuzu Kosho, and Kaffir Lime.',
      filter: { flavor: 'Citrusy' }
    },
    {
      title: '4. MENA & Filipino Flavors Go Global',
      body: 'Middle Eastern & North African staples (Za’atar, Baharat, Zhoug, Pomegranate Molasses) and Filipino aromatics (Calamansi, Sinamak, Palapa, Asin Tibuok) are 2026’s fastest-growing pantries.',
      filter: { region: 'Arabian' }
    },
    {
      title: '5. Functional Wellness & Clean Label',
      body: 'Single-origin Turmeric, Ginger, Black Pepper, Nigella Seeds, and Ceylon Cinnamon lead additive-free, traceable seasonings valued for both flavor and bioactive compounds.',
      filter: { category: 'Spice' }
    },
    {
      title: '6. Crunchy Textural Condiments',
      body: 'Chili Crisp, Egyptian Dukkah, Japanese Furikake, Palapa, and Crispy Garlic Flakes transform everyday bowls with audible crunch and layered umami.',
      filter: { category: 'Blend & Paste' }
    }
  ];

  // State
  let ALL_ITEMS = [];
  let filteredItems = [];
  let visibleCount = 36;
  const PAGE_SIZE = 36;
  let activeView = 'explore';
  let activeModalItem = null;
  let deferredPrompt = null;
  let swWaiting = null;

  const state = {
    query: '',
    region: 'All',
    category: 'All',
    flavor: 'All',
    heat: 'All',
    sort: 'region',
    saved: loadStorage('spices2026_saved', []),
    compare: loadStorage('spices2026_compare', [])
  };

  // DOM helpers
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  function loadStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }
  function saveStorage(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function regionBadgeClass(region) {
    if (region === 'Filipino') return 'badge-fil';
    if (region === 'European') return 'badge-eur';
    if (region === 'Asian') return 'badge-asi';
    return 'badge-ara';
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  // Theme management
  function initTheme() {
    const savedTheme = loadStorage('spices2026_theme', null);
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(savedTheme || (prefersDark ? 'dark' : 'light'));

    $('#theme-toggle').addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      saveStorage('spices2026_theme', next);
      showToast(`Switched to ${next === 'dark' ? 'Dark' : 'Light'} Mode`);
    });
  }
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    $('#theme-icon').textContent = theme === 'dark' ? '☀' : '☾';
  }

  // Filter & Sort logic
  function applyFilters(resetPage = true) {
    const q = state.query.trim().toLowerCase();
    filteredItems = ALL_ITEMS.filter((item) => {
      if (state.region !== 'All' && item.region !== state.region) return false;
      if (state.category !== 'All' && item.category !== state.category) return false;
      if (state.flavor !== 'All') {
        const matchFlavor = item.flavorProfile.some((f) => f.toLowerCase().includes(state.flavor.toLowerCase()));
        if (!matchFlavor) return false;
      }
      if (state.heat !== 'All') {
        if (state.heat === '0' && item.heatLevel !== 0) return false;
        if (state.heat === '1-2' && (item.heatLevel < 1 || item.heatLevel > 2)) return false;
        if (state.heat === '3' && item.heatLevel !== 3) return false;
        if (state.heat === '4-5' && item.heatLevel < 4) return false;
      }
      if (q) {
        const haystack = [
          item.name, item.localName, item.region, item.category,
          item.origin, item.aroma, item.culinaryUses, item.substitutes,
          item.trend2026, ...item.flavorProfile, ...item.bestPairings
        ].join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const regionOrder = { Filipino: 1, European: 2, Asian: 3, Arabian: 4 };
    filteredItems.sort((a, b) => {
      if (state.sort === 'az') return a.name.localeCompare(b.name);
      if (state.sort === 'za') return b.name.localeCompare(a.name);
      if (state.sort === 'heat-desc') return b.heatLevel - a.heatLevel || a.name.localeCompare(b.name);
      if (state.sort === 'heat-asc') return a.heatLevel - b.heatLevel || a.name.localeCompare(b.name);
      return (regionOrder[a.region] - regionOrder[b.region]) || a.name.localeCompare(b.name);
    });

    if (resetPage) visibleCount = PAGE_SIZE;
    renderExplore();
  }

  function renderCardHTML(item) {
    const isSaved = state.saved.includes(item.id);
    const isCompared = state.compare.includes(item.id);
    const flavors = item.flavorProfile.slice(0, 3)
      .map((f) => `<span class="flavor-tag">${escapeHtml(f)}</span>`).join('');

    return `
      <article class="spice-card" data-region="${escapeHtml(item.region)}" data-id="${escapeHtml(item.id)}">
        <div class="card-top">
          <div class="badge-row">
            <span class="badge ${regionBadgeClass(item.region)}">${escapeHtml(item.region)}</span>
            <span class="badge badge-cat">${escapeHtml(item.category)}</span>
          </div>
        </div>
        <button class="card-title-btn" type="button" data-open="${escapeHtml(item.id)}">
          <h3 class="card-title">${escapeHtml(item.name)}</h3>
          <div class="card-local">${escapeHtml(item.localName)} • ${escapeHtml(item.origin)}</div>
        </button>
        <p class="card-aroma">${escapeHtml(item.aroma)}</p>
        <div class="flavor-tags">${flavors}</div>
        <div class="heat-row">
          <span>Heat Scale</span>
          <span class="heat-label">${HEAT_LABELS[item.heatLevel] || HEAT_LABELS[0]}</span>
        </div>
        <div class="card-actions">
          <button class="card-btn primary" type="button" data-open="${escapeHtml(item.id)}">Details</button>
          <button class="card-btn ${isSaved ? 'active' : ''}" type="button" data-save="${escapeHtml(item.id)}" aria-pressed="${isSaved}">
            ${isSaved ? '★ Saved' : '☆ Save'}
          </button>
          <button class="card-btn ${isCompared ? 'active' : ''}" type="button" data-compare="${escapeHtml(item.id)}" aria-pressed="${isCompared}">
            ${isCompared ? '✓ Added' : '⇄ Compare'}
          </button>
        </div>
      </article>
    `;
  }

  function renderExplore() {
    const grid = $('#cards-grid');
    const empty = $('#empty-state');
    const loadWrap = $('#load-more-wrap');
    const resetBtn = $('#reset-filters');

    const hasActiveFilter = state.query || state.region !== 'All' || state.category !== 'All' || state.flavor !== 'All' || state.heat !== 'All';
    resetBtn.hidden = !hasActiveFilter;

    $('#results-count').textContent = `Showing ${Math.min(visibleCount, filteredItems.length)} of ${filteredItems.length} matching classes (${ALL_ITEMS.length} total)`;

    if (filteredItems.length === 0) {
      grid.innerHTML = '';
      empty.hidden = false;
      loadWrap.hidden = true;
      return;
    }

    empty.hidden = true;
    const slice = filteredItems.slice(0, visibleCount);
    grid.innerHTML = slice.map(renderCardHTML).join('');
    loadWrap.hidden = visibleCount >= filteredItems.length;
  }

  function renderRegions() {
    const grid = $('#regions-grid');
    grid.innerHTML = REGION_META.map((r) => {
      const items = ALL_ITEMS.filter((i) => i.region === r.key);
      const sample = items.slice(0, 5).map((i) => i.name).join(', ');
      return `
        <article class="region-card">
          <div class="badge-row">
            <span class="badge ${r.badge}">${r.key}</span>
            <span class="badge badge-cat">${items.length} Classes</span>
          </div>
          <h3>${r.key} Pantry</h3>
          <p>${r.desc}</p>
          <p style="font-size:0.86rem;color:var(--text-muted);"><strong>Highlights:</strong> ${escapeHtml(sample)}…</p>
          <button class="card-btn primary" type="button" data-jump-region="${r.key}" style="margin-top:auto;">
            Explore ${items.length} ${r.key} Classes →
          </button>
        </article>
      `;
    }).join('');
  }

  function renderCompare() {
    const grid = $('#compare-grid');
    const empty = $('#compare-empty');
    const clearBtn = $('#clear-compare-btn');
    const items = state.compare.map((id) => ALL_ITEMS.find((i) => i.id === id)).filter(Boolean);

    clearBtn.hidden = items.length === 0;
    if (items.length === 0) {
      grid.innerHTML = '';
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    grid.innerHTML = items.map((item) => `
      <article class="compare-card">
        <div class="card-top">
          <span class="badge ${regionBadgeClass(item.region)}">${escapeHtml(item.region)} • ${escapeHtml(item.category)}</span>
          <button class="reset-btn" type="button" data-compare="${escapeHtml(item.id)}" aria-label="Remove ${escapeHtml(item.name)}">Remove</button>
        </div>
        <h3 class="card-title" style="margin-top:10px;">${escapeHtml(item.name)}</h3>
        <div class="card-local">${escapeHtml(item.localName)}</div>
        <dl class="compare-dl">
          <div><dt>Flavor Profile</dt><dd>${escapeHtml(item.flavorProfile.join(', '))}</dd></div>
          <div><dt>Heat Level</dt><dd>${HEAT_LABELS[item.heatLevel]}</dd></div>
          <div><dt>Aroma</dt><dd>${escapeHtml(item.aroma)}</dd></div>
          <div><dt>Best Pairings</dt><dd>${escapeHtml(item.bestPairings.join(', '))}</dd></div>
          <div><dt>Culinary Uses</dt><dd>${escapeHtml(item.culinaryUses)}</dd></div>
          <div><dt>Substitutes</dt><dd>${escapeHtml(item.substitutes)}</dd></div>
          <div><dt>2026 Trend</dt><dd>${escapeHtml(item.trend2026)}</dd></div>
        </dl>
      </article>
    `).join('');
  }

  function renderSaved() {
    const grid = $('#saved-grid');
    const empty = $('#saved-empty');
    const clearBtn = $('#clear-saved-btn');
    const items = state.saved.map((id) => ALL_ITEMS.find((i) => i.id === id)).filter(Boolean);

    clearBtn.hidden = items.length === 0;
    if (items.length === 0) {
      grid.innerHTML = '';
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    grid.innerHTML = items.map(renderCardHTML).join('');
  }

  function renderTrends() {
    $('#trends-grid').innerHTML = TRENDS_2026.map((t, idx) => `
      <article class="trend-card">
        <h3>${escapeHtml(t.title)}</h3>
        <p>${escapeHtml(t.body)}</p>
        <button class="card-btn primary" type="button" data-trend-idx="${idx}" style="max-width:220px;">
          Explore Matching Classes →
        </button>
      </article>
    `).join('');
  }

  function updateBadges() {
    $$('.saved-count-text').forEach((el) => { el.textContent = state.saved.length; });
    $$('.compare-count-text').forEach((el) => { el.textContent = state.compare.length; });
    $$('.saved-badge').forEach((el) => {
      el.textContent = state.saved.length;
      el.hidden = state.saved.length === 0;
    });
    $$('.compare-badge').forEach((el) => {
      el.textContent = state.compare.length;
      el.hidden = state.compare.length === 0;
    });
  }

  // View Switching
  function switchView(view) {
    activeView = view;
    $$('.view-section').forEach((sec) => { sec.hidden = sec.id !== `view-${view}`; });
    $$('[data-view]').forEach((btn) => {
      if (btn.dataset.view === view) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    if (view === 'compare') renderCompare();
    if (view === 'saved') renderSaved();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // Save & Compare Actions
  function toggleSave(id) {
    const idx = state.saved.indexOf(id);
    if (idx >= 0) {
      state.saved.splice(idx, 1);
      showToast('Removed from Saved Pantry');
    } else {
      state.saved.unshift(id);
      showToast('Added to Saved Pantry');
    }
    saveStorage('spices2026_saved', state.saved);
    updateBadges();
    renderExplore();
    if (activeView === 'saved') renderSaved();
    if (activeModalItem && activeModalItem.id === id) updateModalButtons();
  }

  function toggleCompare(id) {
    const idx = state.compare.indexOf(id);
    if (idx >= 0) {
      state.compare.splice(idx, 1);
      showToast('Removed from comparison');
    } else {
      if (state.compare.length >= 3) {
        showToast('Compare holds up to 3 items — remove one first');
        return;
      }
      state.compare.push(id);
      showToast(`Added to Compare (${state.compare.length}/3)`);
    }
    saveStorage('spices2026_compare', state.compare);
    updateBadges();
    renderExplore();
    if (activeView === 'compare') renderCompare();
    if (activeView === 'saved') renderSaved();
    if (activeModalItem && activeModalItem.id === id) updateModalButtons();
  }

  // Detail Modal & Deep Linking
  function openModal(id, pushHash = true) {
    const item = ALL_ITEMS.find((i) => i.id === id);
    if (!item) return;
    activeModalItem = item;
    const modal = $('#detail-modal');

    $('#modal-badges').innerHTML = `
      <span class="badge ${regionBadgeClass(item.region)}">${escapeHtml(item.region)}</span>
      <span class="badge badge-cat">${escapeHtml(item.category)}</span>
      <span class="badge badge-cat">${HEAT_LABELS[item.heatLevel]}</span>
    `;
    $('#modal-title').textContent = item.name;
    $('#modal-local').textContent = `${item.localName} • Origin: ${item.origin}`;

    $('#modal-body').innerHTML = `
      <div class="detail-block">
        <h4>Flavor Profile</h4>
        <div class="flavor-tags">${item.flavorProfile.map((f) => `<span class="flavor-tag">${escapeHtml(f)}</span>`).join('')}</div>
      </div>
      <div class="detail-block"><h4>Aroma &amp; Sensory Notes</h4><p>${escapeHtml(item.aroma)}</p></div>
      <div class="detail-block"><h4>Signature Culinary Uses</h4><p>${escapeHtml(item.culinaryUses)}</p></div>
      <div class="detail-block"><h4>Best Pairings</h4><p>${escapeHtml(item.bestPairings.join(' • '))}</p></div>
      <div class="detail-block"><h4>Practical Substitutes</h4><p>${escapeHtml(item.substitutes)}</p></div>
      <div class="detail-block"><h4>Storage &amp; Shelf Life</h4><p>${escapeHtml(item.storage)}</p></div>
      <div class="trend-callout"><strong>2026 Culinary Note:</strong> ${escapeHtml(item.trend2026)}</div>
    `;

    updateModalButtons();
    if (!modal.open) modal.showModal();
    if (pushHash && location.hash !== `#${item.id}`) {
      history.pushState(null, '', `#${item.id}`);
    }
  }

  function updateModalButtons() {
    if (!activeModalItem) return;
    const isSaved = state.saved.includes(activeModalItem.id);
    const isCompared = state.compare.includes(activeModalItem.id);
    $('#modal-save-btn').textContent = isSaved ? '★ Saved in Pantry' : '☆ Save to Pantry';
    $('#modal-save-btn').classList.toggle('active', isSaved);
    $('#modal-compare-btn').textContent = isCompared ? '✓ In Compare' : '⇄ Compare';
    $('#modal-compare-btn').classList.toggle('active', isCompared);
  }

  function closeModal() {
    const modal = $('#detail-modal');
    if (modal.open) modal.close();
    activeModalItem = null;
    if (location.hash && location.hash !== '#explore') {
      history.replaceState(null, '', location.pathname + location.search);
    }
  }

  function resetAllFilters() {
    state.query = '';
    state.region = 'All';
    state.category = 'All';
    state.flavor = 'All';
    state.heat = 'All';
    state.sort = 'region';

    $('#search-input').value = '';
    $('#clear-search').hidden = true;
    $('#filter-category').value = 'All';
    $('#filter-flavor').value = 'All';
    $('#filter-heat').value = 'All';
    $('#sort-by').value = 'region';
    $$('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.region === 'All')));
    applyFilters(true);
  }

  // PWA Install, Connectivity & Service Worker
  function initPWA() {
    // Connectivity indicator
    const syncOnline = () => { $('#offline-banner').hidden = navigator.onLine; };
    window.addEventListener('online', () => { syncOnline(); showToast('Back online'); });
    window.addEventListener('offline', () => { syncOnline(); });
    syncOnline();

    // Install prompt (Chromium / Android / Desktop)
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      $('#install-btn').hidden = false;
    });
    $('#install-btn').addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') showToast('App installed to your device!');
      deferredPrompt = null;
      $('#install-btn').hidden = true;
    });
    window.addEventListener('appinstalled', () => {
      $('#install-btn').hidden = true;
      deferredPrompt = null;
    });

    // iOS Add-to-Home-Screen tip (non-aggressive, dismissible)
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (isIOS && !isStandalone && !loadStorage('spices2026_ios_dismissed', false)) {
      $('#ios-install-tip').hidden = false;
    }
    $('#dismiss-ios-tip').addEventListener('click', () => {
      $('#ios-install-tip').hidden = true;
      saveStorage('spices2026_ios_dismissed', true);
    });

    // Service Worker Registration + Update Notification
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              swWaiting = newWorker;
              $('#update-banner').hidden = false;
            }
          });
        });
      }).catch(() => {});

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        window.location.reload();
      });
    }
    $('#reload-sw-btn').addEventListener('click', () => {
      if (swWaiting) swWaiting.postMessage({ type: 'SKIP_WAITING' });
      else window.location.reload();
    });
  }

  // Event Binding
  function bindEvents() {
    // Nav switching
    $$('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $('#brand-home').addEventListener('click', (e) => {
      e.preventDefault();
      switchView('explore');
    });

    // Debounced Search
    let searchTimer = null;
    $('#search-input').addEventListener('input', (e) => {
      const val = e.target.value;
      $('#clear-search').hidden = !val;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.query = val;
        applyFilters(true);
      }, 150);
    });
    $('#clear-search').addEventListener('click', () => {
      $('#search-input').value = '';
      $('#clear-search').hidden = true;
      state.query = '';
      applyFilters(true);
      $('#search-input').focus();
    });

    // Region chips
    $$('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.region = chip.dataset.region;
        $$('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
        applyFilters(true);
      });
    });

    // Selects
    $('#filter-category').addEventListener('change', (e) => { state.category = e.target.value; applyFilters(true); });
    $('#filter-flavor').addEventListener('change', (e) => { state.flavor = e.target.value; applyFilters(true); });
    $('#filter-heat').addEventListener('change', (e) => { state.heat = e.target.value; applyFilters(true); });
    $('#sort-by').addEventListener('change', (e) => { state.sort = e.target.value; applyFilters(false); });

    // Resets & Load More
    $('#reset-filters').addEventListener('click', resetAllFilters);
    $('#empty-reset-btn').addEventListener('click', resetAllFilters);
    $('#load-more-btn').addEventListener('click', () => {
      visibleCount += PAGE_SIZE;
      renderExplore();
    });

    // Delegated clicks on Main
    $('#main-content').addEventListener('click', (e) => {
      const openBtn = e.target.closest('[data-open]');
      if (openBtn) { openModal(openBtn.dataset.open); return; }

      const saveBtn = e.target.closest('[data-save]');
      if (saveBtn) { toggleSave(saveBtn.dataset.save); return; }

      const cmpBtn = e.target.closest('[data-compare]');
      if (cmpBtn) { toggleCompare(cmpBtn.dataset.compare); return; }

      const jumpBtn = e.target.closest('[data-jump-region]');
      if (jumpBtn) {
        resetAllFilters();
        state.region = jumpBtn.dataset.jumpRegion;
        $$('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.region === state.region)));
        applyFilters(true);
        switchView('explore');
        return;
      }

      const gotoBtn = e.target.closest('[data-goto]');
      if (gotoBtn) { switchView(gotoBtn.dataset.goto); return; }

      const trendBtn = e.target.closest('[data-trend-idx]');
      if (trendBtn) {
        const trend = TRENDS_2026[Number(trendBtn.dataset.trendIdx)];
        if (trend) {
          resetAllFilters();
          if (trend.filter.region) {
            state.region = trend.filter.region;
            $$('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.region === state.region)));
          }
          if (trend.filter.category) { state.category = trend.filter.category; $('#filter-category').value = state.category; }
          if (trend.filter.flavor) { state.flavor = trend.filter.flavor; $('#filter-flavor').value = state.flavor; }
          if (trend.filter.heat) { state.heat = trend.filter.heat; $('#filter-heat').value = state.heat; }
          applyFilters(true);
          switchView('explore');
        }
      }
    });

    $('#clear-compare-btn').addEventListener('click', () => {
      state.compare = [];
      saveStorage('spices2026_compare', []);
      updateBadges();
      renderCompare();
      renderExplore();
      showToast('Comparison cleared');
    });

    $('#clear-saved-btn').addEventListener('click', () => {
      state.saved = [];
      saveStorage('spices2026_saved', []);
      updateBadges();
      renderSaved();
      renderExplore();
      showToast('Saved pantry cleared');
    });

    // Modal controls
    const modal = $('#detail-modal');
    $('#modal-close').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    modal.addEventListener('cancel', (e) => { e.preventDefault(); closeModal(); });
    $('#modal-save-btn').addEventListener('click', () => { if (activeModalItem) toggleSave(activeModalItem.id); });
    $('#modal-compare-btn').addEventListener('click', () => { if (activeModalItem) toggleCompare(activeModalItem.id); });
    $('#modal-share-btn').addEventListener('click', async () => {
      if (!activeModalItem) return;
      const shareUrl = `${location.origin}${location.pathname}#${activeModalItem.id}`;
      try {
        if (navigator.share) {
          await navigator.share({ title: activeModalItem.name, text: `${activeModalItem.name} (${activeModalItem.region}) — 2026 Spices Guide`, url: shareUrl });
        } else {
          await navigator.clipboard.writeText(shareUrl);
          showToast('Link copied to clipboard');
        }
      } catch {}
    });

    // Deep link hash navigation
    window.addEventListener('hashchange', () => {
      const id = location.hash.replace(/^#/, '');
      if (id && ALL_ITEMS.some((i) => i.id === id)) openModal(id, false);
      else if ($('#detail-modal').open) $('#detail-modal').close();
    });
  }

  // Bootstrap
  function init() {
    ALL_ITEMS = [
      ...(window.DATA_FILIPINO || []),
      ...(window.DATA_EUROPEAN || []),
      ...(window.DATA_ASIAN || []),
      ...(window.DATA_ARABIAN || [])
    ];

    const filC = (window.DATA_FILIPINO || []).length;
    const eurC = (window.DATA_EUROPEAN || []).length;
    const asiC = (window.DATA_ASIAN || []).length;
    const araC = (window.DATA_ARABIAN || []).length;

    $('#stat-total').textContent = ALL_ITEMS.length;
    $('#stat-fil').textContent = filC;
    $('#stat-eur').textContent = eurC;
    $('#stat-asi-ara').textContent = asiC + araC;

    initTheme();
    initPWA();
    renderRegions();
    renderTrends();
    bindEvents();
    updateBadges();

    // Check URL ?region= shortcut parameter
    const params = new URLSearchParams(location.search);
    const reqRegion = params.get('region');
    if (reqRegion && ['Filipino', 'European', 'Asian', 'Arabian'].includes(reqRegion)) {
      state.region = reqRegion;
      $$('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.region === reqRegion)));
    }

    applyFilters(true);

    // Check deep link hash on initial load
    const initialId = location.hash.replace(/^#/, '');
    if (initialId && ALL_ITEMS.some((i) => i.id === initialId)) {
      openModal(initialId, false);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
