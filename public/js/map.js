import { t, translateObraStatus } from './i18n.js';

const BCN_CENTER = [41.39207, 2.15916];

const ICON_SVGS = {
  home: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-6h4v6"/></svg>',
  hut: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M9 12v4M15 12v4"/></svg>',
  obra: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3L2.5 20h19L12 3z"/><path d="M12 10v4"/><circle cx="12" cy="17" r="0.7" fill="currentColor"/></svg>',
  bicing: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="16.5" r="3.5"/><circle cx="18" cy="16.5" r="3.5"/><path d="M6 16.5l4-7h5l3 7M10 9.5L8.5 6H6M14 9.5h2.5"/></svg>',
  terrace: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11a9 9 0 0 1 18 0H3z"/><path d="M12 11v9M8 20h8"/></svg>',
  transport: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="14" rx="2"/><path d="M5 11h14M9 17l-2 4M15 17l2 4"/><circle cx="9" cy="14" r="0.8" fill="currentColor"/><circle cx="15" cy="14" r="0.8" fill="currentColor"/></svg>',
  health: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M9.5 4h5a1 1 0 0 1 1 1v4.5H20a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-4.5V19a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-4.5H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h4.5V5a1 1 0 0 1 1-1z"/></svg>',
  park: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l6 9h-4l3 5H7l3-5H6l6-9z"/><path d="M12 17v4"/></svg>'
};

function makePinIcon(L, kind) {
  const isHome = kind === 'home';
  const size = isHome ? 34 : 28;
  return L.divIcon({
    className: 'radar-pin-wrapper',
    html: `<span class="radar-pin radar-pin-${kind}">${ICON_SVGS[kind]}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2)]
  });
}

function bindSafePopup(layer, title, subtitle) {
  const wrap = document.createElement('div');
  const strong = document.createElement('strong');
  strong.textContent = title;
  wrap.appendChild(strong);
  if (subtitle) {
    wrap.appendChild(document.createElement('br'));
    const span = document.createElement('span');
    span.textContent = subtitle;
    wrap.appendChild(span);
  }
  layer.bindPopup(wrap);
}

export function initRadarMap(containerId, onSelectPoint) {
  const L = window.L;
  if (!L) {
    return {
      updateView() {},
      setLayerVisible() {},
      getLayerVisibility() {
        return {
          huts: true,
          obras: true,
          bicing: true,
          terraces: true,
          transport: false,
          health: false,
          parks: false
        };
      },
      invalidateSize() {}
    };
  }

  const map = L.map(containerId, {
    center: BCN_CENTER,
    zoom: 13,
    minZoom: 12,
    maxZoom: 19
  });

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
  }).addTo(map);

  const baseLayerGroup = L.layerGroup().addTo(map);
  const layerGroups = {
    huts: L.layerGroup(),
    obras: L.layerGroup(),
    bicing: L.layerGroup(),
    terraces: L.layerGroup(),
    transport: L.layerGroup(),
    health: L.layerGroup(),
    parks: L.layerGroup()
  };
  const visibility = {
    huts: true,
    obras: true,
    bicing: true,
    terraces: true,
    transport: false,
    health: false,
    parks: false
  };
  for (const [key, visible] of Object.entries(visibility)) {
    if (visible) {
      layerGroups[key].addTo(map);
    }
  }

  const icons = {
    home: makePinIcon(L, 'home'),
    hut: makePinIcon(L, 'hut'),
    obra: makePinIcon(L, 'obra'),
    bicing: makePinIcon(L, 'bicing'),
    terrace: makePinIcon(L, 'terrace'),
    transport: makePinIcon(L, 'transport'),
    health: makePinIcon(L, 'health'),
    park: makePinIcon(L, 'park')
  };

  function setLayerVisible(key, visible) {
    if (!(key in layerGroups)) {
      return;
    }
    const next = Boolean(visible);
    visibility[key] = next;
    if (next) {
      layerGroups[key].addTo(map);
    } else {
      map.removeLayer(layerGroups[key]);
    }
  }

  function addServicePin(groupKey, item, icon, fallbackLabel, lang) {
    if (!item || !Number.isFinite(item.lat) || !Number.isFinite(item.lng)) {
      return;
    }
    const marker = L.marker([item.lat, item.lng], {
      icon,
      title: `${fallbackLabel}: ${item.name}`
    }).addTo(layerGroups[groupKey]);
    marker.bindTooltip(`${item.name} · ${item.distanceMeters} m`, { direction: 'top' });
    const details = [
      item.address,
      `${item.distanceMeters} m · ${item.walkMinutes} ${t(lang, 'walkMinShort')}`
    ]
      .filter(Boolean)
      .join(' — ');
    bindSafePopup(marker, `${fallbackLabel} — ${item.name}`, details);
  }

  map.on('click', (event) => {
    onSelectPoint(event.latlng.lat, event.latlng.lng, null);
  });

  function updateView(data, lang = 'ca') {
    baseLayerGroup.clearLayers();
    for (const group of Object.values(layerGroups)) {
      group.clearLayers();
    }
    const center = [data.query.lat, data.query.lng];
    map.setView(center, 16, { animate: true });

    L.circle(center, {
      radius: 100,
      color: '#dc2626',
      weight: 1.5,
      fillColor: '#dc2626',
      fillOpacity: 0.06
    }).addTo(baseLayerGroup);

    L.circle(center, {
      radius: 250,
      color: '#0b4f6c',
      weight: 1,
      dashArray: '5, 5',
      fillOpacity: 0.02
    }).addTo(baseLayerGroup);

    for (const terrace of data.noise.nearbyTerraces || []) {
      const marker = L.marker([terrace.lat, terrace.lng], {
        icon: icons.terrace,
        title: t(lang, 'popupTerrace')
      }).addTo(layerGroups.terraces);
      marker.bindTooltip(`${t(lang, 'popupTerrace')} · ${terrace.distanceMeters} m`, { direction: 'top' });
      bindSafePopup(
        marker,
        t(lang, 'popupTerrace'),
        `${terrace.address} · ${terrace.tables} ${t(lang, 'tablesLabel')} / ${terrace.chairs} ${t(lang, 'chairsLabel')} (${terrace.distanceMeters} m)`
      );
    }

    for (const hut of data.huts.nearest) {
      const label = hut.license ? `${t(lang, 'popupHut')} (${hut.license})` : t(lang, 'popupHut');
      const marker = L.marker([hut.lat, hut.lng], {
        icon: icons.hut,
        title: label
      }).addTo(layerGroups.huts);
      marker.bindTooltip(`${t(lang, 'popupHut')} · ${hut.distanceMeters} m`, { direction: 'top' });
      bindSafePopup(marker, label, `${hut.address} · ${hut.places} ${t(lang, 'placesLabel')} (${hut.distanceMeters} m)`);
    }

    for (const obra of data.obras.nearby) {
      const marker = L.marker([obra.lat, obra.lng], {
        icon: icons.obra,
        title: t(lang, 'popupObra')
      }).addTo(layerGroups.obras);
      marker.bindTooltip(`${t(lang, 'popupObra')} · ${obra.distanceMeters} m`, { direction: 'top' });
      bindSafePopup(
        marker,
        obra.title,
        `${translateObraStatus(obra.status, lang)} · ${obra.distanceMeters} m`
      );
    }

    for (const bike of data.bicing.nearby) {
      const marker = L.marker([bike.lat, bike.lng], {
        icon: icons.bicing,
        title: `${t(lang, 'popupBicing')}: ${bike.name}`
      }).addTo(layerGroups.bicing);
      marker.bindTooltip(`${t(lang, 'popupBicing')} · ${bike.bikesAvailable} ${t(lang, 'bikesLabel')}`, {
        direction: 'top'
      });
      bindSafePopup(
        marker,
        `${t(lang, 'popupBicing')} — ${bike.name}`,
        `${bike.bikesAvailable} ${t(lang, 'bikesLabel')} · ${bike.docksAvailable} ${t(lang, 'docksLabel')} (${bike.distanceMeters} m)`
      );
    }

    for (const stop of (data.services?.nearbyTransport || []).slice(0, 2)) {
      addServicePin('transport', stop, icons.transport, t(lang, 'popupServiceTransport'), lang);
    }
    for (const centerItem of (data.services?.nearbyHealth || []).slice(0, 2)) {
      addServicePin('health', centerItem, icons.health, t(lang, 'popupServiceHealth'), lang);
    }
    for (const park of (data.services?.nearbyParks || []).slice(0, 1)) {
      addServicePin('parks', park, icons.park, t(lang, 'popupServicePark'), lang);
    }

    const mainPin = L.marker(center, {
      icon: icons.home,
      zIndexOffset: 1000,
      title: t(lang, 'popupPoint')
    }).addTo(baseLayerGroup);
    mainPin.bindTooltip(t(lang, 'popupPoint'), { direction: 'top' });
    bindSafePopup(mainPin, t(lang, 'popupPoint'), `${data.query.lat.toFixed(5)}, ${data.query.lng.toFixed(5)}`);
  }

  return {
    updateView,
    setLayerVisible,
    getLayerVisibility() {
      return { ...visibility };
    },
    invalidateSize() {
      map.invalidateSize();
    }
  };
}
