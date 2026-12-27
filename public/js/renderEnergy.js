import { DICTIONARIES, t } from './i18n.js';

const ENERGY_SCALE = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

function formatUnit(value, unit) {
  return value !== null && value !== undefined ? `${value} ${unit}` : '—';
}

function formatRange(min, max, unit) {
  const hasMin = min !== null && min !== undefined;
  const hasMax = max !== null && max !== undefined;
  if (!hasMin && !hasMax) {
    return '—';
  }
  if (!hasMin) {
    return `${max} ${unit}`;
  }
  if (!hasMax || min === max) {
    return `${min} ${unit}`;
  }
  return `${min} – ${max} ${unit}`;
}

function formatCteComparison(value, cteRef, cteLabel) {
  if (value === null || value === undefined) {
    return '—';
  }
  if (cteRef !== null && cteRef !== undefined) {
    return `${value} (${cteLabel} ${cteRef})`;
  }
  return String(value);
}

function scopeBadgeLight(scope) {
  if (scope === 'building') {
    return 'green';
  }
  if (scope === 'dwelling_summary') {
    return 'amber';
  }
  return 'neutral';
}

function validityLight(validityStatus) {
  if (validityStatus === 'valid') {
    return 'green';
  }
  if (validityStatus === 'expired') {
    return 'red';
  }
  return 'neutral';
}

function buildRatingRow(el, label, rating, metricText) {
  const row = el('div', 'energy-rating-row');
  const header = el('div', 'energy-rating-head');
  header.appendChild(el('span', 'energy-rating-label', label));
  header.appendChild(el('strong', 'energy-rating-value', metricText));
  row.appendChild(header);

  const scale = el('div', 'energy-scale');
  scale.setAttribute('role', 'img');
  scale.setAttribute('aria-label', `${label}: ${rating || '—'}`);
  for (const letter of ENERGY_SCALE) {
    const isActive = letter === rating;
    const chip = el(
      'span',
      isActive ? `energy-letter energy-letter-${letter.toLowerCase()} is-active` : 'energy-letter',
      letter
    );
    scale.appendChild(chip);
  }
  row.appendChild(scale);
  return row;
}

function buildDistributionBlock(el, e, lang, forceShow = false) {
  const dist = e.ratingDistribution || {};
  const entries = ENERGY_SCALE.filter((letter) => Number(dist[letter]) > 0);
  if ((!forceShow && e.certificatesCount <= 1) || entries.length === 0) {
    return null;
  }

  const parts = [];
  const bCount = Number(e.buildingCertificatesCount) || 0;
  const dCount = Number(e.dwellingCertificatesCount) || 0;
  if (bCount > 0) {
    parts.push(`${bCount} ${t(lang, bCount === 1 ? 'energyBuildingWord' : 'energyBuildingPlural')}`);
  }
  if (dCount > 0) {
    parts.push(`${dCount} ${t(lang, dCount === 1 ? 'energyDwellingSingular' : 'energyDwellingWord')}`);
  }

  const detail =
    parts.length > 1
      ? ` (${e.certificatesCount}: ${parts.join(', ')})`
      : parts.length === 1
        ? ` (${parts[0]})`
        : ` (${e.certificatesCount})`;
  const wrap = el('div', 'energy-distribution');
  wrap.appendChild(el('p', 'energy-dist-title', `${t(lang, 'energyDistributionTitle')}${detail}:`));

  const list = el('div', 'energy-dist-list');
  for (const letter of entries) {
    list.appendChild(
      el(
        'span',
        `energy-dist-chip energy-letter-${letter.toLowerCase()} is-active`,
        `${letter} ×${dist[letter]}`
      )
    );
  }
  wrap.appendChild(list);
  return wrap;
}

/** Renders the official ICAEN energy efficiency card using safe DOM operations. */
export function renderEnergyCard(data, source, lang, helpers) {
  const { el, createMetric, createCard, appendLayerNotice, appendSourceFooter } = helpers;
  const e = data.energy;
  const scope = e?.scope || 'unavailable';
  const badgeText = DICTIONARIES[lang].energyScopes?.[scope] || scope;
  const card = createCard(t(lang, 'cardEnergyTitle'), badgeText, scopeBadgeLight(scope), {
    newBadge: t(lang, 'newBadge'),
    newUntil: '2027-01-31'
  });

  if (e && scope === 'not_found') {
    card.appendChild(el('p', 'energy-empty-note', t(lang, 'energyNotFoundText')));
  } else if (scope === 'building') {
    const ratingsWrap = el('div', 'energy-ratings');
    if (e.consumptionRating || e.primaryEnergyKwhM2 !== null) {
      ratingsWrap.appendChild(
        buildRatingRow(
          el,
          t(lang, 'energyConsumptionLabel'),
          e.consumptionRating,
          formatUnit(e.primaryEnergyKwhM2, 'kWh/m²·a')
        )
      );
    }
    if (e.emissionsRating || e.co2EmissionsKgM2 !== null) {
      ratingsWrap.appendChild(
        buildRatingRow(
          el,
          t(lang, 'energyEmissionsLabel'),
          e.emissionsRating,
          formatUnit(e.co2EmissionsKgM2, 'kg CO₂/m²·a')
        )
      );
    }
    card.appendChild(ratingsWrap);

    const metrics = el('div', 'metrics-row');
    metrics.appendChild(
      createMetric(formatUnit(e.heatingDemandKwhM2, 'kWh/m²'), t(lang, 'energyHeatingLabel'))
    );
    metrics.appendChild(
      createMetric(formatUnit(e.coolingDemandKwhM2, 'kWh/m²'), t(lang, 'energyCoolingLabel'))
    );
    metrics.appendChild(
      createMetric(
        formatCteComparison(e.insulationValue, e.insulationCteRef, t(lang, 'energyCteRef')),
        t(lang, 'energyInsulationLabel')
      )
    );
    metrics.appendChild(
      createMetric(
        formatCteComparison(e.windowsValue, e.windowsCteRef, t(lang, 'energyCteRef')),
        t(lang, 'energyWindowsLabel')
      )
    );
    card.appendChild(metrics);

    const metaRow = el('div', 'energy-meta-row');
    if (e.registeredDate) {
      metaRow.appendChild(el('span', '', `${t(lang, 'energyDateLabel')}: ${e.registeredDate}`));
    }
    if (e.expiresDate) {
      metaRow.appendChild(el('span', '', `${t(lang, 'energyExpiresLabel')}: ${e.expiresDate}`));
    }
    const validityLabel =
      DICTIONARIES[lang].energyValidityLabels?.[e.validityStatus] || e.validityStatus;
    metaRow.appendChild(
      el('span', `badge light-${validityLight(e.validityStatus)}`, validityLabel)
    );
    if (e.certificatesCount > 0) {
      metaRow.appendChild(
        el('span', '', `${t(lang, 'energyCertsCountLabel')}: ${e.certificatesCount}`)
      );
    }
    card.appendChild(metaRow);

    const distributionBlock = buildDistributionBlock(el, e, lang, false);
    if (distributionBlock) {
      card.appendChild(distributionBlock);
    }

    if (e.solarThermal || e.solarPv || e.energyRehab) {
      const chipsWrap = el('div', 'energy-chips');
      chipsWrap.appendChild(el('span', 'energy-chips-label', t(lang, 'energyRenewablesLabel')));
      if (e.solarThermal) {
        chipsWrap.appendChild(el('span', 'energy-chip', t(lang, 'energySolarThermal')));
      }
      if (e.solarPv) {
        chipsWrap.appendChild(el('span', 'energy-chip', t(lang, 'energySolarPv')));
      }
      if (e.energyRehab) {
        chipsWrap.appendChild(el('span', 'energy-chip', t(lang, 'energyRehab')));
      }
      card.appendChild(chipsWrap);
    }

    card.appendChild(el('p', 'energy-scope-note', t(lang, 'energyBuildingNote')));
    card.appendChild(el('p', 'card-source-note', t(lang, 'energyNoDataNote')));
  } else if (scope === 'dwelling_summary') {
    const distributionBlock = buildDistributionBlock(el, e, lang, true);
    if (distributionBlock) {
      card.appendChild(distributionBlock);
    }

    const metrics = el('div', 'metrics-row');
    metrics.appendChild(
      createMetric(
        formatRange(e.primaryEnergyMinKwhM2, e.primaryEnergyMaxKwhM2, 'kWh/m²·a'),
        t(lang, 'energyObservedConsumptionLabel')
      )
    );
    metrics.appendChild(
      createMetric(
        formatRange(e.co2EmissionsMinKgM2, e.co2EmissionsMaxKgM2, 'kg CO₂/m²·a'),
        t(lang, 'energyObservedEmissionsLabel')
      )
    );
    card.appendChild(metrics);

    const metaRow = el('div', 'energy-meta-row');
    if (e.registeredDate) {
      metaRow.appendChild(el('span', '', `${t(lang, 'energyLatestDateLabel')}: ${e.registeredDate}`));
    }
    if (e.certificatesCount > 0) {
      metaRow.appendChild(
        el('span', '', `${t(lang, 'energyCertsCountLabel')}: ${e.certificatesCount}`)
      );
    }
    card.appendChild(metaRow);

    card.appendChild(el('p', 'energy-scope-note', t(lang, 'energyDwellingSummaryNote')));
  }

  if (e?.datasetUrl) {
    const linkRow = el('p', 'catastro-meta');
    const link = el('a', 'catastro-link', t(lang, 'energyDatasetLink'));
    link.href = e.datasetUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    linkRow.appendChild(link);
    card.appendChild(linkRow);
  }

  appendLayerNotice(card, e?.status || 'unavailable', lang);
  if (source) {
    appendSourceFooter(card, source, lang, 'energy');
  }
  return card;
}
