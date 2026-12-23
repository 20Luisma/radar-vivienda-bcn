import { DICTIONARIES, t } from './i18n.js';

function formatServiceMetric(item, lang) {
  if (!item) {
    return '—';
  }
  return `${item.distanceMeters} m · ${item.walkMinutes} ${t(lang, 'walkMinShort')}`;
}

function formatServiceDetail(item, lang) {
  const kindLabel = DICTIONARIES[lang].serviceKinds?.[item.kind] || item.kind;
  const addrPart = item.address ? ` (${item.address})` : '';
  const nameLower = item.name.toLowerCase();
  const labelLower = kindLabel.toLowerCase();
  const alreadyPrefixed =
    nameLower.startsWith(`${labelLower} `) ||
    nameLower.startsWith(`${labelLower}-`) ||
    nameLower.startsWith(`${labelLower}(`) ||
    (item.kind === 'tram' && nameLower.startsWith('tram'));
  const title = alreadyPrefixed ? item.name : `${kindLabel}: ${item.name}`;
  return `${title}${addrPart} — ${item.distanceMeters} m · ${item.walkMinutes} ${t(lang, 'walkMinShort')}`;
}

/** Renders the walking-distance essential services card with an optional map-layer toggle. */
export function renderServicesCard(data, source, lang, helpers, options = {}) {
  const { el, createMetric, createCard, appendLayerNotice, appendSourceFooter } = helpers;
  const s = data.services;
  const level = s?.accessLevel || 'unavailable';
  const light =
    level === 'excellent' || level === 'good'
      ? 'green'
      : level === 'moderate'
        ? 'amber'
        : 'neutral';
  const badgeText = DICTIONARIES[lang].servicesLevels?.[level] || level;
  const card = createCard(t(lang, 'cardServicesTitle'), badgeText, light);

  const metrics = el('div', 'metrics-row');
  metrics.appendChild(
    createMetric(formatServiceMetric(s?.nearestTransport, lang), t(lang, 'nearestTransportLabel'))
  );
  metrics.appendChild(
    createMetric(formatServiceMetric(s?.nearestHealth, lang), t(lang, 'nearestHealthLabel'))
  );
  metrics.appendChild(
    createMetric(formatServiceMetric(s?.nearestPark, lang), t(lang, 'nearestParkLabel'))
  );
  card.appendChild(metrics);

  const items = [
    ...(s?.nearbyTransport || []).slice(0, 2),
    ...(s?.nearbyHealth || []).slice(0, 2),
    ...(s?.nearbyParks || []).slice(0, 1)
  ];
  if (items.length > 0) {
    const list = el('ul', 'detail-list');
    for (const item of items) {
      list.appendChild(el('li', '', formatServiceDetail(item, lang)));
    }
    card.appendChild(list);
  } else if (s?.status !== 'unavailable') {
    card.appendChild(el('p', 'card-source-note', t(lang, 'noNearbyItems')));
  }

  if (s && s.status !== 'unavailable' && typeof options.onToggleServices === 'function') {
    const visible = Boolean(options.servicesVisible);
    const btn = el(
      'button',
      'card-map-toggle',
      t(lang, visible ? 'hideFromMapBtn' : 'showOnMapBtn')
    );
    btn.type = 'button';
    btn.setAttribute('data-toggle-services', 'true');
    btn.setAttribute('aria-pressed', visible ? 'true' : 'false');
    btn.addEventListener('click', () => options.onToggleServices());
    card.appendChild(btn);
  }

  if (s) {
    const missingAnyCategory = !s.nearestTransport || !s.nearestHealth || !s.nearestPark;
    if (s.status === 'stale' && missingAnyCategory) {
      card.appendChild(el('p', 'card-source-note', t(lang, 'partialServicesNotice')));
    } else {
      appendLayerNotice(card, s.status, lang);
    }
  }
  if (source) {
    appendSourceFooter(card, source, lang, 'services');
  }
  return card;
}
