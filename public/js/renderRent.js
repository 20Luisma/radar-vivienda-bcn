import { DICTIONARIES, t } from './i18n.js';

function getLocale(lang) {
  return lang === 'ca' ? 'ca-ES' : 'es-ES';
}

function formatEur(value, lang, suffix) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const formatted = new Intl.NumberFormat(getLocale(lang), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(value);
  return `${formatted} ${suffix}`;
}

function formatCount(value, lang) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return new Intl.NumberFormat(getLocale(lang), {
    maximumFractionDigits: 0
  }).format(value);
}

function formatSignedPct(value, lang) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const abs = new Intl.NumberFormat(getLocale(lang), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  }).format(Math.abs(value));
  if (value > 0) {
    return `+${abs} %`;
  }
  if (value < 0) {
    return `−${abs} %`;
  }
  return `0,0 %`;
}

function formatPeriod(rent, lang) {
  if (!rent.year || !rent.quarter) {
    return '—';
  }
  return `${rent.quarter}${t(lang, 'rentQuarterPrefix')} ${rent.year}`;
}

function bandLight(priceBand) {
  if (priceBand === 'below_city') {
    return 'green';
  }
  if (priceBand === 'near_city') {
    return 'amber';
  }
  if (priceBand === 'above_city') {
    return 'red';
  }
  return 'neutral';
}

/** Renders the official Incasòl average rent card by neighborhood using safe DOM operations. */
export function renderRentCard(data, source, lang, helpers) {
  const { el, createMetric, createCard, appendLayerNotice, appendSourceFooter } = helpers;
  const r = data.rent;
  const scope = r?.scope || 'unavailable';
  const band = r?.priceBand || 'unavailable';
  const dict = DICTIONARIES[lang];
  const badgeText = dict.rentBands?.[band] || band;
  const card = createCard(t(lang, 'cardRentTitle'), badgeText, bandLight(band), {
    newBadge: t(lang, 'newBadge'),
    newUntil: '2027-01-31'
  });

  if (!r || scope === 'unavailable') {
    card.appendChild(el('p', 'rent-note', t(lang, 'rentUnavailableText')));
  } else {
    const metrics = el('div', 'metrics-row');
    metrics.appendChild(
      createMetric(formatEur(r.monthlyEur, lang, '€/mes'), t(lang, 'rentMonthlyLabel'))
    );
    metrics.appendChild(
      createMetric(formatEur(r.eurPerM2, lang, '€/m²'), t(lang, 'rentEurM2Label'))
    );
    metrics.appendChild(
      createMetric(formatSignedPct(r.yoyMonthlyPct, lang), t(lang, 'rentYoyLabel'))
    );
    metrics.appendChild(
      createMetric(formatCount(r.contractsCount, lang), t(lang, 'rentContractsLabel'))
    );
    card.appendChild(metrics);

    const context = el('div', 'rent-context-box');
    const scopeLabel = dict.rentScopeLabels?.[scope] || scope;
    const scopeLine = el('p', 'rent-context-line');
    scopeLine.appendChild(el('strong', '', `${scopeLabel}: `));
    scopeLine.appendChild(
      document.createTextNode(`${r.territoryName || '—'} · ${t(lang, 'rentPeriodLabel')}: ${formatPeriod(r, lang)}`)
    );
    context.appendChild(scopeLine);

    if (scope !== 'city' && r.cityAverageMonthlyEur !== null) {
      const compareLine = el('p', 'rent-compare-line');
      const citySqmText =
        r.cityAverageEurPerM2 !== null ? ` (${formatEur(r.cityAverageEurPerM2, lang, '€/m²')})` : '';
      compareLine.appendChild(
        document.createTextNode(
          `${t(lang, 'rentCityAvgLabel')}: ${formatEur(r.cityAverageMonthlyEur, lang, '€/mes')}${citySqmText}`
        )
      );
      if (r.vsCityPct !== null) {
        compareLine.appendChild(document.createTextNode(' · '));
        const deltaClass = r.vsCityPct > 0 ? 'rent-delta-up' : r.vsCityPct < 0 ? 'rent-delta-down' : '';
        compareLine.appendChild(
          el('span', deltaClass, `${formatSignedPct(r.vsCityPct, lang)} ${t(lang, 'rentVsCityLabel')}`)
        );
      }
      context.appendChild(compareLine);
    }
    card.appendChild(context);

    card.appendChild(el('p', 'rent-note', t(lang, 'rentLegalNote')));
    if (r.datasetUrl) {
      const link = el('a', 'rent-dataset-link', t(lang, 'rentDatasetLink'));
      link.href = r.datasetUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      card.appendChild(link);
    }
  }

  appendLayerNotice(card, r?.status || 'unavailable', lang);
  if (source) {
    appendSourceFooter(card, source, lang, 'rent');
  }
  return card;
}
