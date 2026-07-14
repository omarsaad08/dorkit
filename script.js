const STORAGE_KEY_DOMAIN = 'dorkit-domain';
const STORAGE_KEY_FAVORITES = 'dorkit-favorites';

const state = {
  data: null,
  activeDomain: '',
  favorites: [],
  search: '',
  expandedCategories: new Set(),
  userInteracted: false,
};

const domainInput = document.getElementById('domainInput');
const activeDomainBadge = document.getElementById('activeDomainBadge');
const setTargetBtn = document.getElementById('setTargetBtn');
const searchInput = document.getElementById('searchInput');
const totalCounter = document.getElementById('totalCounter');
const categoriesEl = document.getElementById('categories');
const statusEl = document.getElementById('status');
const toastEl = document.getElementById('toast');

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function normalizeDomain(value) {
  return value.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

function getFinalQuery(rawQuery) {
  return rawQuery.split('target.com').join(state.activeDomain || 'example.com');
}

function saveDomain() {
  localStorage.setItem(STORAGE_KEY_DOMAIN, state.activeDomain);
}

function saveFavorites() {
  localStorage.setItem(STORAGE_KEY_FAVORITES, JSON.stringify(state.favorites));
}

function loadPersistedState() {
  const savedDomain = localStorage.getItem(STORAGE_KEY_DOMAIN);
  state.activeDomain = normalizeDomain(savedDomain || 'example.com');

  try {
    const savedFavorites = JSON.parse(localStorage.getItem(STORAGE_KEY_FAVORITES) || '[]');
    state.favorites = Array.isArray(savedFavorites) ? savedFavorites : [];
  } catch (error) {
    state.favorites = [];
  }
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toastEl.classList.remove('show');
  }, 1400);
}

function setStatus(message, type = '') {
  statusEl.textContent = message;
  statusEl.className = `status ${type}`.trim();
}

function toggleCategory(categoryKey) {
  state.userInteracted = true;
  const willOpen = !state.expandedCategories.has(categoryKey);

  if (willOpen) {
    state.expandedCategories.add(categoryKey);
  } else {
    state.expandedCategories.delete(categoryKey);
  }

  const button = Array.from(categoriesEl.querySelectorAll('.category-toggle')).find((item) => item.dataset.categoryKey === categoryKey);
  const card = button?.closest('.category-card');

  if (card) {
    card.classList.toggle('is-open', willOpen);
  }

  syncAccordionHeights();
}

function expandAll() {
  state.userInteracted = true;
  const categories = Object.keys(state.data || {});
  state.expandedCategories = new Set(categories);
  if (state.favorites.length) {
    state.expandedCategories.add('⭐ Favorites');
  }
  renderCategories();
}

function collapseAll() {
  state.userInteracted = true;
  state.expandedCategories.clear();
  renderCategories();
}

function toggleFavorite(item) {
  const existingIndex = state.favorites.findIndex((fav) => fav.id === item.id);
  if (existingIndex >= 0) {
    state.favorites.splice(existingIndex, 1);
  } else {
    state.favorites.push(item);
  }
  saveFavorites();
  renderCategories();
}

function handleDorkClick(item) {
  const finalQuery = getFinalQuery(item.text);
  const target = `https://www.google.com/search?q=${encodeURIComponent(finalQuery)}`;
  window.open(target, '_blank', 'noopener,noreferrer');
}

function copyDork(item) {
  const finalQuery = getFinalQuery(item.text);
  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(finalQuery);
      showToast('Copied dork to clipboard');
    } catch (error) {
      const textarea = document.createElement('textarea');
      textarea.value = finalQuery;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        showToast('Copied dork to clipboard');
      } catch (fallbackError) {
        showToast('Clipboard unavailable');
      }
      document.body.removeChild(textarea);
    }
  };
  copyText();
}

function buildCategoryEntries() {
  if (!state.data) return [];

  const entries = [];
  const favoritesCategory = {
    key: '⭐ Favorites',
    items: state.favorites.map((fav) => ({
      id: fav.id,
      text: fav.text,
      category: fav.category,
    })),
  };

  entries.push(favoritesCategory);

  Object.entries(state.data).forEach(([categoryName, dorks]) => {
    entries.push({
      key: categoryName,
      items: dorks.map((text) => ({
        id: `${categoryName}:${text}`,
        text,
        category: categoryName,
      })),
    });
  });

  return entries;
}

function highlightMatch(text) {
  if (!state.search.trim()) return escapeHtml(text);
  const pattern = new RegExp(`(${escapeRegExp(state.search.trim())})`, 'ig');
  return escapeHtml(text).replace(pattern, '<mark>$1</mark>');
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function syncAccordionHeights() {
  requestAnimationFrame(() => {
    document.querySelectorAll('.category-body').forEach((body) => {
      const card = body.closest('.category-card');
      const isOpen = card?.classList.contains('is-open');
      body.style.setProperty('--body-height', `${isOpen ? body.scrollHeight : 0}px`);
    });
  });
}

function renderCategories() {
  if (!state.data) {
    categoriesEl.innerHTML = '';
    return;
  }

  const totalCount = Object.values(state.data).reduce((sum, arr) => sum + arr.length, 0);
  totalCounter.textContent = `${totalCount} dorks loaded`;

  const entries = buildCategoryEntries();
  const firstCategory = Object.keys(state.data)[0] || '';

  const filteredEntries = entries
    .map((entry) => {
      const filteredItems = entry.items.filter((item) => {
        if (!state.search.trim()) return true;
        return item.text.toLowerCase().includes(state.search.trim().toLowerCase());
      });
      return { ...entry, items: filteredItems };
    })
    .filter((entry) => entry.items.length > 0);

  const cards = filteredEntries.map((entry) => {
    const isOpen = state.expandedCategories.has(entry.key);

    return `
      <section class="category-card ${isOpen ? 'is-open' : ''}">
        <button class="category-toggle" type="button" data-category-key="${escapeHtml(entry.key)}">
          <span class="category-title">
            <span class="category-name">${escapeHtml(entry.key)}</span>
            <span class="category-count">${entry.items.length}</span>
          </span>
          <span class="chevron">⌄</span>
        </button>
        <div class="category-body">
          <div class="dork-list">
            ${entry.items
              .map((item) => {
                const isFavorite = state.favorites.some((fav) => fav.id === item.id);
                const finalQuery = getFinalQuery(item.text);
                return `
                  <div class="dork-row" data-item-id="${escapeHtml(item.id)}">
                    <button class="dork-main" type="button" data-action="open" title="${escapeHtml(finalQuery)}">
                      <div class="dork-text">${highlightMatch(item.text)}</div>
                    </button>
                    <div class="row-actions">
                      <button class="icon-btn ${isFavorite ? 'is-favorite' : ''}" type="button" data-action="favorite" aria-label="Toggle favorite">
                        ${isFavorite ? '★' : '☆'}
                      </button>
                      <button class="icon-btn" type="button" data-action="copy" aria-label="Copy dork">
                        ⧉
                      </button>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      </section>
    `;
  });

  categoriesEl.innerHTML = cards.join('');
  syncAccordionHeights();

  for (const button of document.querySelectorAll('.category-toggle')) {
    button.addEventListener('click', () => {
      toggleCategory(button.dataset.categoryKey);
    });
  }

  for (const row of document.querySelectorAll('.dork-row')) {
    row.addEventListener('click', (event) => {
      const target = event.target.closest('button');
      if (!target) return;
      const action = target.dataset.action;
      const itemId = row.dataset.itemId;
      const item = filteredEntries.flatMap((entry) => entry.items).find((dork) => dork.id === itemId);
      if (!item) return;
      if (action === 'favorite') {
        event.stopPropagation();
        toggleFavorite(item);
      } else if (action === 'copy') {
        event.stopPropagation();
        copyDork(item);
      } else {
        handleDorkClick(item);
      }
    });
  }
}

function applyDomain() {
  const nextDomain = normalizeDomain(domainInput.value);
  if (!nextDomain) {
    setStatus('Please enter a domain to continue.', 'error');
    domainInput.focus();
    return;
  }
  state.activeDomain = nextDomain;
  activeDomainBadge.textContent = state.activeDomain;
  saveDomain();
  setStatus(`Target set to ${state.activeDomain}`, 'success');
  renderCategories();
}

function initEventListeners() {
  setTargetBtn.addEventListener('click', applyDomain);

  domainInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      applyDomain();
    }
  });

  searchInput.addEventListener('input', (event) => {
    state.search = event.target.value;
    renderCategories();
  });

  document.getElementById('expandAllBtn').addEventListener('click', expandAll);
  document.getElementById('collapseAllBtn').addEventListener('click', collapseAll);

  document.addEventListener('keydown', (event) => {
    const isSearchField = document.activeElement === searchInput || document.activeElement === domainInput;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
    if (event.key === 'Escape') {
      state.search = '';
      searchInput.value = '';
      renderCategories();
      if (!isSearchField) {
        searchInput.blur();
      }
    }
  });
}

async function init() {
  loadPersistedState();
  domainInput.value = state.activeDomain;
  activeDomainBadge.textContent = state.activeDomain;
  initEventListeners();

  try {
    const response = await fetch('google_dorks.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    state.data = await response.json();
    setStatus('Loaded dork library successfully.', 'success');
    renderCategories();
  } catch (error) {
    console.error(error);
    setStatus('Unable to load google_dorks.json. Ensure it is in the same directory.', 'error');
  }
}

init();
