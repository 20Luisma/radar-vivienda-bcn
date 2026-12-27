import { DICTIONARIES, getPublisherName, t, translateObraStatus } from './i18n.js';
import { renderEnergyCard } from './renderEnergy.js';
import { renderRentCard } from './renderRent.js';
import { renderServicesCard } from './renderServices.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined && text !== null) {
    node.textContent = String(text);
  }
  return node;
}

function createMetric(value, label) {
  const box = el('div', 'metric-box');
  box.appendChild(el('span', 'metric-value', value));
  box.appendChild(el('span', 'metric-label', label));
  return box;
}

function isNewFeatureActive(untilDate) {
  if (!untilDate) {
    return false;
  }
  return new Date().toISOString().slice(0, 10) <= untilDate;
}

function createCard(title, badgeText, lightClass, options = {}) {
  const showNew = Boolean(options.newBadge && isNewFeatureActive(options.newUntil));
  const card = el('article', showNew ? 'info-card is-new-feature' : 'info-card');
  const head = el('div', 'card-head');
  if (showNew) {
    const titleGroup = el('div', 'card-title-group');
    titleGroup.appendChild(el('h3', '', title));
    titleGroup.appendChild(el('span', 'badge-new', options.newBadge));
    head.appendChild(titleGroup);
  } else {
    head.appendChild(el('h3', '', title));
  }
  head.appendChild(el('span', `badge light-${lightClass}`, badgeText));
  card.appendChild(head);
  return card;
}

function appendLayerNotice(card, status, lang) {
  if (status === 'unavailable') {
    card.appendChild(el('p', 'card-source-note', t(lang, 'unavailableNotice')));
  } else if (status === 'stale') {
    card.appendChild(el('p', 'card-source-note', t(lang, 'staleNotice')));
  }
}

function appendSourceFooter(card, source, lang, publisherKey) {
  const timeText = source.fetchedAt ? source.fetchedAt.slice(0, 16).replace('T', ' ') : '—';
  const badge = DICTIONARIES[lang].statusBadges[source.status] || source.status;
  const publisher = getPublisherName(lang, publisherKey || source.key, source.publisher);
  card.appendChild(
    el('p', 'card-source-note', `${t(lang, 'sourceLabel')}: ${publisher} · ${badge} (${timeText})`)
  );
}

function computeTerraceStatus(data) {
  if (data.noise.status === 'unavailable') {
    return { level: 'unavailable', light: 'neutral' };
  }
  if (data.noise.terracesIn75mCount === 0) {
    return { level: 'none', light: 'green' };
  }
  if (data.noise.terracesIn75mCount >= 4 || data.noise.terraceChairs75m > 30) {
    return { level: 'high', light: 'red' };
  }
  return { level: 'moderate', light: 'amber' };
}

function renderSummaryStrip(data, lang) {
  const strip = el('div', 'summary-strip');
  const terraceStatus = computeTerraceStatus(data);
  const items = [
    [t(lang, 'summaryHuts'), `${data.huts.inRadius100mCount}`, data.summary.huts],
    [t(lang, 'summaryObras'), `${data.obras.inRadius300mCount}`, data.summary.obras],
    [t(lang, 'summaryAir'), DICTIONARIES[lang].levels[data.airQuality.level], data.summary.airQuality],
    [t(lang, 'summaryBicing'), `${data.bicing.bikesAvailable250m}`, data.summary.bicing],
    [t(lang, 'summaryNoise'), data.noise.night || DICTIONARIES[lang].levels[data.noise.noiseLevel], data.summary.noise],
    [t(lang, 'summaryTerraces'), `${data.noise.terracesIn75mCount}`, terraceStatus.light]
  ];
  for (const [label, value, light] of items) {
    const pill = el('div', `summary-pill light-${light}`);
    pill.appendChild(el('strong', '', label));
    pill.appendChild(el('span', '', value));
    strip.appendChild(pill);
  }
  return strip;
}

function renderCatastroCard(data, source, lang) {
  const c = data.catastro;
  const band = c.ageBand || 'unavailable';
  const light =
    band === 'ite_required' ? 'amber' : band === 'new' || band === 'mid' ? 'green' : 'neutral';
  const badgeText = DICTIONARIES[lang].catastroBands[band] || band;
  const card = createCard(t(lang, 'cardCatastroTitle'), badgeText, light);

  if (c.cadastralRef) {
    const metrics = el('div', 'metrics-row');
    const yearValue =
      c.yearBuilt !== null
        ? `${c.yearBuilt}${c.buildingAgeYears !== null ? ` (${c.buildingAgeYears} ${t(lang, 'yearsOldShort')})` : ''}`
        : '—';
    metrics.appendChild(createMetric(yearValue, t(lang, 'yearBuiltLabel')));
    metrics.appendChild(createMetric(c.residentialUnits, t(lang, 'residentialUnitsLabel')));
    metrics.appendChild(
      createMetric(c.commercialUnits || Math.max(0, c.totalUnits - c.residentialUnits), t(lang, 'commercialUnitsLabel'))
    );
    if (c.avgResidentialAreaM2 !== null) {
      metrics.appendChild(createMetric(`${c.avgResidentialAreaM2} m²`, t(lang, 'avgAreaLabel')));
    } else if (c.builtAreaM2 !== null) {
      metrics.appendChild(createMetric(`${c.builtAreaM2} m²`, t(lang, 'builtAreaLabel')));
    }
    card.appendChild(metrics);

    if (c.hutsSharePct !== null && data.huts.inBuildingCount > 0) {
      const shareText = `${t(lang, 'hutsBuildingShare')} ${data.huts.inBuildingCount} / ${c.residentialUnits} ${t(lang, 'residentialUnitsLabel').toLowerCase()} (${c.hutsSharePct} %)`;
      card.appendChild(el('p', 'catastro-share-note', shareText));
    }

    const meta = el('p', 'catastro-meta');
    const details = [`${t(lang, 'cadastralRefLabel')}: ${c.cadastralRef}`];
    if (c.primaryUse) {
      details.push(`${t(lang, 'primaryUseLabel')}: ${c.primaryUse}`);
    }
    if (c.builtAreaM2 !== null) {
      details.push(`${c.builtAreaM2} m²`);
    }
    if (c.address) {
      details.push(c.address);
    }
    meta.appendChild(document.createTextNode(details.join(' · ')));
    if (c.sedeUrl) {
      meta.appendChild(document.createTextNode(' · '));
      const link = el('a', 'catastro-link', t(lang, 'catastroSedeLink'));
      link.href = c.sedeUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      meta.appendChild(link);
    }
    card.appendChild(meta);
  } else if (c.status !== 'unavailable') {
    card.appendChild(el('p', 'card-source-note', t(lang, 'catastroNoBuilding')));
  }

  appendLayerNotice(card, c.status, lang);
  appendSourceFooter(card, source, lang, 'catastro');
  return card;
}

function renderHutsCard(data, source, lang) {
  const levelLabel = DICTIONARIES[lang].levels[data.huts.pressureLevel] || data.huts.pressureLevel;
  const card = createCard(t(lang, 'cardHutsTitle'), levelLabel, data.summary.huts);
  const metrics = el('div', 'metrics-row');
  metrics.appendChild(createMetric(data.huts.inBuildingCount, t(lang, 'inBuilding')));
  metrics.appendChild(createMetric(data.huts.inRadius100mCount, t(lang, 'in100m')));
  metrics.appendChild(createMetric(data.huts.totalPlaces100m, t(lang, 'places100m')));
  if (data.huts.neighborhoodName) {
    metrics.appendChild(createMetric(data.huts.neighborhoodTotalCount, `${t(lang, 'barrioTotal')} (${data.huts.neighborhoodName})`));
  }
  card.appendChild(metrics);

  if (data.huts.nearest.length > 0) {
    const list = el('ul', 'detail-list');
    for (const item of data.huts.nearest.slice(0, 4)) {
      list.appendChild(
        el('li', '', `${item.address} · ${item.license} · ${item.places} ${t(lang, 'placesLabel')} (${item.distanceMeters} m)`)
      );
    }
    card.appendChild(list);
  } else if (data.huts.status !== 'unavailable') {
    card.appendChild(el('p', 'card-source-note', t(lang, 'noNearbyItems')));
  }
  appendLayerNotice(card, data.huts.status, lang);
  appendSourceFooter(card, source, lang);
  return card;
}

function renderObrasCard(data, source, lang) {
  const levelLabel = DICTIONARIES[lang].obrasLevels[data.obras.level] || data.obras.level;
  const card = createCard(t(lang, 'cardObrasTitle'), levelLabel, data.summary.obras);
  const metrics = el('div', 'metrics-row');
  metrics.appendChild(createMetric(data.obras.inRadius150mCount, t(lang, 'in150m')));
  metrics.appendChild(createMetric(data.obras.inRadius300mCount, t(lang, 'in300m')));
  card.appendChild(metrics);

  if (data.obras.nearby.length > 0) {
    const list = el('ul', 'detail-list');
    for (const item of data.obras.nearby.slice(0, 4)) {
      const endText = item.endDate ? ` · ${item.endDate}` : '';
      const statusText = translateObraStatus(item.status, lang);
      list.appendChild(el('li', '', `${item.title} (${statusText}${endText}) — ${item.distanceMeters} m`));
    }
    card.appendChild(list);
  } else if (data.obras.status !== 'unavailable') {
    card.appendChild(el('p', 'card-source-note', t(lang, 'noNearbyItems')));
  }
  appendLayerNotice(card, data.obras.status, lang);
  appendSourceFooter(card, source, lang);
  return card;
}

function renderAirCard(data, source, lang) {
  const levelLabel = DICTIONARIES[lang].levels[data.airQuality.level] || data.airQuality.level;
  const card = createCard(t(lang, 'cardAirTitle'), levelLabel, data.summary.airQuality);
  if (data.airQuality.stationName) {
    card.appendChild(
      el('p', 'card-source-note', `${t(lang, 'stationLabel')}: ${data.airQuality.stationName} (${data.airQuality.stationDistanceMeters} m)`)
    );
  }
  const metrics = el('div', 'metrics-row');
  const pollutants = [data.airQuality.no2, data.airQuality.pm10, data.airQuality.pm25, data.airQuality.o3];
  for (const p of pollutants) {
    if (p) {
      metrics.appendChild(createMetric(`${p.value} ${p.unit}`, `${p.label} (${p.measuredAt})`));
    }
  }
  if (metrics.childElementCount > 0) {
    card.appendChild(metrics);
  }
  appendLayerNotice(card, data.airQuality.status, lang);
  appendSourceFooter(card, source, lang);
  return card;
}

function renderBicingCard(data, source, lang) {
  const levelLabel = `${data.bicing.bikesAvailable250m} ${t(lang, 'bikes250m').toLowerCase()}`;
  const card = createCard(t(lang, 'cardBicingTitle'), levelLabel, data.summary.bicing);
  const metrics = el('div', 'metrics-row');
  metrics.appendChild(createMetric(data.bicing.bikesAvailable250m, t(lang, 'bikes250m')));
  metrics.appendChild(createMetric(data.bicing.ebikes250m, t(lang, 'ebikes250m')));
  metrics.appendChild(createMetric(data.bicing.docksAvailable250m, t(lang, 'docks250m')));
  card.appendChild(metrics);

  if (data.bicing.nearby.length > 0) {
    const list = el('ul', 'detail-list');
    for (const st of data.bicing.nearby.slice(0, 4)) {
      list.appendChild(
        el(
          'li',
          '',
          `${st.name} — ${st.bikesAvailable} ${t(lang, 'bikesLabel')} (${st.ebikes} ${t(lang, 'ebikesShort')}) · ${st.docksAvailable} ${t(lang, 'docksShort')} (${st.distanceMeters} m)`
        )
      );
    }
    card.appendChild(list);
  } else if (data.bicing.nearestStation) {
    const st = data.bicing.nearestStation;
    card.appendChild(el('p', 'card-source-note', `${t(lang, 'stationLabel')}: ${st.name} (${st.distanceMeters} m)`));
  }
  appendLayerNotice(card, data.bicing.status, lang);
  appendSourceFooter(card, source, lang);
  return card;
}

function renderNoiseCard(data, source, lang) {
  const levelLabel = DICTIONARIES[lang].levels[data.noise.noiseLevel] || data.noise.noiseLevel;
  const card = createCard(t(lang, 'cardNoiseTitle'), levelLabel, data.summary.noise);
  const metrics = el('div', 'metrics-row');
  metrics.appendChild(createMetric(data.noise.day || '—', t(lang, 'dayNoise')));
  metrics.appendChild(createMetric(data.noise.night || '—', t(lang, 'nightNoise')));
  metrics.appendChild(createMetric(data.noise.lden || '—', t(lang, 'ldenNoise')));
  if (data.noise.nightlife) {
    metrics.appendChild(createMetric(data.noise.nightlife, t(lang, 'nightlifeNoise')));
  }
  card.appendChild(metrics);
  appendLayerNotice(card, data.noise.status, lang);
  appendSourceFooter(card, source, lang, 'noise');
  return card;
}

function renderTerracesCard(data, source, lang) {
  const status = computeTerraceStatus(data);
  const levelLabel = DICTIONARIES[lang].terraceLevels[status.level] || status.level;
  const card = createCard(t(lang, 'cardTerracesTitle'), levelLabel, status.light);
  const metrics = el('div', 'metrics-row');
  metrics.appendChild(createMetric(data.noise.terracesIn75mCount, t(lang, 'terraces75m')));
  metrics.appendChild(createMetric(data.noise.terraceTables75m, t(lang, 'tablesCount')));
  metrics.appendChild(createMetric(data.noise.terraceChairs75m, t(lang, 'chairsCount')));
  card.appendChild(metrics);

  if (data.noise.nearbyTerraces.length > 0) {
    const list = el('ul', 'detail-list');
    for (const item of data.noise.nearbyTerraces.slice(0, 4)) {
      list.appendChild(
        el(
          'li',
          '',
          `${item.address} (${item.tables} ${t(lang, 'tablesLabel')} / ${item.chairs} ${t(lang, 'chairsLabel')}) — ${item.distanceMeters} m`
        )
      );
    }
    card.appendChild(list);
  } else if (data.noise.status !== 'unavailable') {
    card.appendChild(el('p', 'card-source-note', t(lang, 'noNearbyItems')));
  }
  appendLayerNotice(card, data.noise.status, lang);
  appendSourceFooter(card, source, lang, 'terraces');
  return card;
}

export function renderRadiografia(container, printHeader, data, addressLabel, lang, uiOptions = {}) {
  container.replaceChildren();
  printHeader.replaceChildren();

  const titleText = addressLabel || `${t(lang, 'reportHeading')} · ${data.query.lat.toFixed(5)}, ${data.query.lng.toFixed(5)}`;
  const printTitle = el('p', 'print-title', titleText);
  const printSub = el('p', '', `${t(lang, 'printHeaderSub')} · ${data.generatedAt.slice(0, 16).replace('T', ' ')}`);
  printHeader.appendChild(printTitle);
  printHeader.appendChild(printSub);
  printHeader.hidden = false;

  const headerCard = el('div', 'report-header-card');
  const headerTop = el('div', 'report-header-top');
  const headerInfo = el('div', 'report-header-info');
  headerInfo.appendChild(el('h2', 'report-header-title', titleText));
  headerInfo.appendChild(
    el(
      'p',
      'report-header-coords',
      `${t(lang, 'coordsLabel')}: ${data.query.lat.toFixed(5)}, ${data.query.lng.toFixed(5)} · ${t(lang, 'generatedLabel')}: ${data.generatedAt.slice(0, 16).replace('T', ' ')}`
    )
  );
  headerTop.appendChild(headerInfo);

  if (typeof uiOptions.onCopyLink === 'function') {
    const shareWrap = el('div', 'report-share-actions');
    const copyBtn = el('button', 'btn btn-secondary report-copy-btn', t(lang, 'copyLinkBtn'));
    copyBtn.type = 'button';
    copyBtn.id = 'btn-copy-link';
    const statusLive = el('span', 'sr-only', '');
    statusLive.setAttribute('aria-live', 'polite');
    copyBtn.addEventListener('click', () => uiOptions.onCopyLink(copyBtn, statusLive));
    shareWrap.appendChild(copyBtn);
    shareWrap.appendChild(statusLive);
    headerTop.appendChild(shareWrap);
  }

  headerCard.appendChild(headerTop);
  container.appendChild(headerCard);
  container.appendChild(renderSummaryStrip(data, lang));

  const sourceByKey = Object.fromEntries(data.sources.map((s) => [s.key, s]));
  const grid = el('div', 'cards-grid');
  const cardHelpers = {
    el,
    createMetric,
    createCard,
    appendLayerNotice,
    appendSourceFooter
  };
  grid.appendChild(renderCatastroCard(data, sourceByKey.catastro, lang));
  grid.appendChild(renderEnergyCard(data, sourceByKey.energy, lang, cardHelpers));
  grid.appendChild(renderRentCard(data, sourceByKey.rent, lang, cardHelpers));
  grid.appendChild(renderHutsCard(data, sourceByKey.huts, lang));
  grid.appendChild(renderObrasCard(data, sourceByKey.obras, lang));
  grid.appendChild(renderAirCard(data, sourceByKey.airQuality, lang));
  grid.appendChild(renderBicingCard(data, sourceByKey.bicing, lang));
  grid.appendChild(
    renderServicesCard(data, sourceByKey.services, lang, cardHelpers, uiOptions)
  );
  grid.appendChild(renderNoiseCard(data, sourceByKey.noiseTerraces, lang));
  grid.appendChild(renderTerracesCard(data, sourceByKey.noiseTerraces, lang));
  container.appendChild(grid);
  container.appendChild(el('p', 'report-disclaimer', t(lang, 'reportDisclaimer')));
}

export function renderSourcesModalBody(container, lang, lastData) {
  container.replaceChildren();
  container.appendChild(el('p', '', t(lang, 'modalIntro')));
  const disclaimer = el('div', 'disclaimer-box');
  disclaimer.appendChild(el('strong', '', t(lang, 'modalDisclaimerTitle')));
  disclaimer.appendChild(el('p', '', t(lang, 'modalDisclaimerBody')));
  container.appendChild(disclaimer);
  if (lastData?.sources) {
    const list = el('ul', 'detail-list');
    for (const src of lastData.sources) {
      const statusText = DICTIONARIES[lang].statusBadges[src.status] || src.status;
      if (src.extraDatasets?.length > 0) {
        for (const sub of src.extraDatasets) {
          const li = el('li');
          const link = el('a', '', getPublisherName(lang, sub.key, sub.key));
          link.href = sub.url;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          li.appendChild(link);
          li.appendChild(document.createTextNode(` — ${statusText}`));
          list.appendChild(li);
        }
        continue;
      }
      const li = el('li');
      const publisher = getPublisherName(
        lang,
        src.key === 'noiseTerraces' ? 'noise' : src.key,
        src.publisher
      );
      const link = el('a', '', publisher);
      link.href = src.datasetUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      li.appendChild(link);
      li.appendChild(document.createTextNode(` — ${statusText}`));
      list.appendChild(li);
    }
    container.appendChild(list);
  }
}
