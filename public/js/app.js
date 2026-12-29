import { trapModalTabKey } from './focusTrap.js';
import { applyStaticTranslations, t } from './i18n.js';
import { initRadarMap } from './map.js';
import { renderRadiografia, renderSourcesModalBody } from './render.js';

const BCN_BOUNDS = { minLat: 41.315, maxLat: 41.475, minLng: 2.05, maxLng: 2.235 };

const SERVICE_LAYER_KEYS = ['transport', 'health', 'parks'];

const state = {
  lang: 'ca',
  lastData: null,
  lastLabel: null,
  suggestions: [],
  activeIndex: -1,
  debounceTimer: null,
  searchRequestId: 0,
  layers: {
    huts: true,
    obras: true,
    bicing: true,
    terraces: true,
    transport: false,
    health: false,
    parks: false
  }
};

const els = {
  searchForm: document.getElementById('search-form'),
  searchInput: document.getElementById('address-search'),
  suggestionsList: document.getElementById('search-suggestions'),
  reportPanel: document.getElementById('report-panel'),
  printHeader: document.getElementById('print-header'),
  emptyState: document.getElementById('empty-state'),
  loadingState: document.getElementById('loading-state'),
  errorState: document.getElementById('error-state'),
  reportContent: document.getElementById('report-content'),
  langCa: document.getElementById('lang-ca'),
  langEs: document.getElementById('lang-es'),
  btnGeolocate: document.getElementById('btn-geolocate'),
  btnSources: document.getElementById('btn-sources'),
  btnPrint: document.getElementById('btn-print'),
  sourcesModal: document.getElementById('sources-modal'),
  sourcesModalBody: document.getElementById('sources-modal-body'),
  btnCloseModal: document.getElementById('btn-close-modal')
};

function isInBcn(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= BCN_BOUNDS.minLat &&
    lat <= BCN_BOUNDS.maxLat &&
    lng >= BCN_BOUNDS.minLng &&
    lng <= BCN_BOUNDS.maxLng
  );
}

function setViewState(mode, errorMessage = '') {
  els.emptyState.hidden = mode !== 'empty';
  els.loadingState.hidden = mode !== 'loading';
  els.errorState.hidden = mode !== 'error';
  els.reportContent.hidden = mode !== 'ready';
  els.reportPanel.setAttribute('aria-busy', mode === 'loading' ? 'true' : 'false');
  if (mode === 'error') {
    els.errorState.textContent = errorMessage;
  }
}

function hideSuggestions() {
  clearTimeout(state.debounceTimer);
  state.searchRequestId += 1;
  state.suggestions = [];
  state.activeIndex = -1;
  els.suggestionsList.hidden = true;
  els.suggestionsList.replaceChildren();
  els.searchInput.setAttribute('aria-expanded', 'false');
  els.searchInput.setAttribute('aria-activedescendant', '');
}

function syncUrl(lat, lng, lang, label = null) {
  const url = new URL(window.location.href);
  if (lat !== null && lng !== null) {
    url.searchParams.set('lat', lat.toFixed(5));
    url.searchParams.set('lng', lng.toFixed(5));
  }
  const cleanLabel = typeof label === 'string' ? label.trim().slice(0, 120) : '';
  if (cleanLabel) {
    url.searchParams.set('q', cleanLabel);
  } else if (lat !== null && lng !== null) {
    url.searchParams.delete('q');
  }
  url.searchParams.set('lang', lang);
  window.history.replaceState({}, '', url);
}

async function copyCurrentUrl(button, liveRegion) {
  const shareUrl = window.location.href;
  let copied = false;
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(shareUrl);
      copied = true;
    } catch {
      copied = false;
    }
  }
  if (!copied) {
    try {
      const area = document.createElement('textarea');
      area.value = shareUrl;
      area.setAttribute('readonly', '');
      area.className = 'sr-only';
      document.body.appendChild(area);
      area.select();
      copied = document.execCommand('copy');
      document.body.removeChild(area);
    } catch {
      copied = false;
    }
  }
  if (copied) {
    const copiedText = t(state.lang, 'copyLinkCopied');
    button.textContent = copiedText;
    button.setAttribute('data-copied', 'true');
    liveRegion.textContent = copiedText;
    setTimeout(() => {
      if (button.isConnected) {
        button.textContent = t(state.lang, 'copyLinkBtn');
        button.removeAttribute('data-copied');
      }
    }, 2200);
  } else {
    liveRegion.textContent = t(state.lang, 'copyLinkError');
  }
}

const mapController = initRadarMap('map', (lat, lng, label) => {
  void loadPoint(lat, lng, label);
});

function areAnyServicesVisible() {
  return SERVICE_LAYER_KEYS.some((key) => state.layers[key]);
}

function setLayerVisibility(key, visible) {
  if (!(key in state.layers)) {
    return;
  }
  const next = Boolean(visible);
  state.layers[key] = next;
  mapController.setLayerVisible(key, next);
  const legendBtn = document.querySelector(`.legend-toggle[data-layer="${key}"]`);
  if (legendBtn) {
    legendBtn.setAttribute('aria-pressed', next ? 'true' : 'false');
  }
  if (SERVICE_LAYER_KEYS.includes(key)) {
    const anyVisible = areAnyServicesVisible();
    const cardBtn = document.querySelector('[data-toggle-services]');
    if (cardBtn) {
      cardBtn.setAttribute('aria-pressed', anyVisible ? 'true' : 'false');
      cardBtn.textContent = t(state.lang, anyVisible ? 'hideFromMapBtn' : 'showOnMapBtn');
    }
  }
}

function getRenderUiOptions() {
  return {
    servicesVisible: areAnyServicesVisible(),
    onToggleServices: () => {
      const next = !areAnyServicesVisible();
      for (const key of SERVICE_LAYER_KEYS) {
        setLayerVisibility(key, next);
      }
    },
    onCopyLink: (button, liveRegion) => {
      void copyCurrentUrl(button, liveRegion);
    }
  };
}

for (const btn of document.querySelectorAll('.legend-toggle[data-layer]')) {
  btn.addEventListener('click', () => {
    const key = btn.getAttribute('data-layer');
    if (key) {
      setLayerVisibility(key, !state.layers[key]);
    }
  });
}

async function loadPoint(lat, lng, label) {
  if (!isInBcn(lat, lng)) {
    setViewState('error', t(state.lang, 'errorOutsideBcn'));
    return;
  }

  hideSuggestions();
  setViewState('loading');

  try {
    const res = await fetch(`/api/radiografia?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      throw new Error(errBody?.message || t(state.lang, 'errorNetwork'));
    }
    const data = await res.json();
    state.lastData = data;
    state.lastLabel = label || data.huts.neighborhoodName || null;
    renderRadiografia(
      els.reportContent,
      els.printHeader,
      data,
      state.lastLabel,
      state.lang,
      getRenderUiOptions()
    );
    setViewState('ready');
    mapController.updateView(data, state.lang);
    syncUrl(lat, lng, state.lang, state.lastLabel);
  } catch (err) {
    setViewState('error', err instanceof Error ? err.message : t(state.lang, 'errorNetwork'));
  }
}

function renderSuggestions(items) {
  els.suggestionsList.replaceChildren();
  state.suggestions = items;
  state.activeIndex = -1;
  if (items.length === 0) {
    hideSuggestions();
    return;
  }

  items.forEach((item, index) => {
    const li = document.createElement('li');
    li.id = `suggestion-opt-${index}`;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', 'false');
    li.textContent = item.label;
    li.addEventListener('click', () => {
      els.searchInput.value = item.label;
      void loadPoint(item.lat, item.lng, item.label);
    });
    els.suggestionsList.appendChild(li);
  });

  els.suggestionsList.hidden = false;
  els.searchInput.setAttribute('aria-expanded', 'true');
}

async function fetchSuggestions(query) {
  const clean = query.trim();
  if (clean.length < 2) {
    hideSuggestions();
    return [];
  }
  const res = await fetch(`/api/search?q=${encodeURIComponent(clean)}`);
  if (!res.ok) {
    return [];
  }
  const payload = await res.json();
  return Array.isArray(payload.suggestions) ? payload.suggestions : [];
}

function hideExpiredNewBadges() {
  const today = new Date().toISOString().slice(0, 10);
  for (const badge of document.querySelectorAll('[data-new-until]')) {
    const until = badge.getAttribute('data-new-until');
    if (until && today > until) {
      badge.hidden = true;
    }
  }
}

function setLanguage(lang) {
  state.lang = lang === 'es' ? 'es' : 'ca';
  els.langCa.setAttribute('aria-pressed', state.lang === 'ca' ? 'true' : 'false');
  els.langEs.setAttribute('aria-pressed', state.lang === 'es' ? 'true' : 'false');
  applyStaticTranslations(state.lang);
  hideExpiredNewBadges();
  if (state.lastData) {
    renderRadiografia(
      els.reportContent,
      els.printHeader,
      state.lastData,
      state.lastLabel,
      state.lang,
      getRenderUiOptions()
    );
    mapController.updateView(state.lastData, state.lang);
    syncUrl(state.lastData.query.lat, state.lastData.query.lng, state.lang, state.lastLabel);
  } else {
    syncUrl(null, null, state.lang, null);
  }
}

function openModal() {
  renderSourcesModalBody(els.sourcesModalBody, state.lang, state.lastData);
  els.sourcesModal.hidden = false;
  els.btnCloseModal.focus();
}

function closeModal() {
  els.sourcesModal.hidden = true;
  els.btnSources.focus();
}

els.searchInput.addEventListener('input', () => {
  clearTimeout(state.debounceTimer);
  const reqId = ++state.searchRequestId;
  state.debounceTimer = setTimeout(async () => {
    const items = await fetchSuggestions(els.searchInput.value).catch(() => []);
    if (reqId !== state.searchRequestId) {
      return;
    }
    renderSuggestions(items);
  }, 240);
});

els.searchInput.addEventListener('keydown', (event) => {
  if (els.suggestionsList.hidden || state.suggestions.length === 0) {
    return;
  }
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    state.activeIndex = (state.activeIndex + 1) % state.suggestions.length;
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    state.activeIndex = (state.activeIndex - 1 + state.suggestions.length) % state.suggestions.length;
  } else if (event.key === 'Escape') {
    hideSuggestions();
    return;
  } else if (event.key === 'Enter' && state.activeIndex >= 0) {
    event.preventDefault();
    const chosen = state.suggestions[state.activeIndex];
    if (chosen) {
      els.searchInput.value = chosen.label;
      void loadPoint(chosen.lat, chosen.lng, chosen.label);
    }
    return;
  } else {
    return;
  }

  for (let i = 0; i < els.suggestionsList.children.length; i += 1) {
    const child = els.suggestionsList.children[i];
    const active = i === state.activeIndex;
    child.setAttribute('aria-selected', active ? 'true' : 'false');
    if (active) {
      els.searchInput.setAttribute('aria-activedescendant', child.id);
    }
  }
});

els.searchForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const q = els.searchInput.value.trim();
  if (q.length < 2) {
    setViewState('error', t(state.lang, 'errorSearchEmpty'));
    return;
  }
  const items = state.suggestions.length > 0 ? state.suggestions : await fetchSuggestions(q).catch(() => []);
  const first = items[0];
  if (first) {
    els.searchInput.value = first.label;
    await loadPoint(first.lat, first.lng, first.label);
  } else {
    setViewState('error', t(state.lang, 'errorSearchEmpty'));
  }
});

for (const btn of document.querySelectorAll('.preset-chip')) {
  btn.addEventListener('click', () => {
    const lat = Number(btn.getAttribute('data-lat'));
    const lng = Number(btn.getAttribute('data-lng'));
    const label = btn.getAttribute('data-label');
    void loadPoint(lat, lng, label);
  });
}

els.langCa.addEventListener('click', () => setLanguage('ca'));
els.langEs.addEventListener('click', () => setLanguage('es'));
els.btnPrint.addEventListener('click', () => window.print());
els.btnSources.addEventListener('click', openModal);
els.btnCloseModal.addEventListener('click', closeModal);
els.sourcesModal.addEventListener('click', (event) => {
  if (event.target === els.sourcesModal) {
    closeModal();
  }
});
document.addEventListener('click', (event) => {
  if (!els.searchForm.contains(event.target)) {
    hideSuggestions();
  }
});
document.addEventListener('keydown', (event) => {
  if (els.sourcesModal.hidden) return;
  if (event.key === 'Escape') closeModal();
  else trapModalTabKey(event, els.sourcesModal);
});

els.btnGeolocate.addEventListener('click', () => {
  if (!navigator.geolocation) {
    setViewState('error', t(state.lang, 'errorGeoUnsupported'));
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      void loadPoint(pos.coords.latitude, pos.coords.longitude, t(state.lang, 'geolocateBtn'));
    },
    () => {
      setViewState('error', t(state.lang, 'errorGeoUnsupported'));
    },
    { timeout: 6000 }
  );
});

(function bootstrapFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const urlLang = params.get('lang');
  setLanguage(urlLang === 'es' ? 'es' : 'ca');
  const lat = Number(params.get('lat'));
  const lng = Number(params.get('lng'));
  const urlQuery = params.get('q')?.trim().slice(0, 120) || null;
  if (params.has('lat') && params.has('lng') && isInBcn(lat, lng)) {
    if (urlQuery) {
      els.searchInput.value = urlQuery;
    }
    void loadPoint(lat, lng, urlQuery);
  }
})();
