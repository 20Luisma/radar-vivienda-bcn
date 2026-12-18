const BCN_CENTER = [41.39207, 2.15916];

export function initRadarMap(containerId, onSelectPoint) {
  const L = window.L;
  if (!L) {
    return {
      updateView() {},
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

  const layerGroup = L.layerGroup().addTo(map);

  map.on('click', (event) => {
    onSelectPoint(event.latlng.lat, event.latlng.lng, null);
  });

  function bindSafePopup(layer, title, subtitle) {
    const wrap = document.createElement('div');
    const strong = document.createElement('strong');
    strong.textContent = title;
    wrap.appendChild(strong);
    if (subtitle) {
      const br = document.createElement('br');
      const span = document.createElement('span');
      span.textContent = subtitle;
      wrap.appendChild(br);
      wrap.appendChild(span);
    }
    layer.bindPopup(wrap);
  }

  function updateView(data) {
    layerGroup.clearLayers();
    const center = [data.query.lat, data.query.lng];
    map.setView(center, 16, { animate: true });

    L.circle(center, {
      radius: 100,
      color: '#c2410c',
      weight: 1.5,
      fillColor: '#c2410c',
      fillOpacity: 0.08
    }).addTo(layerGroup);

    L.circle(center, {
      radius: 250,
      color: '#0b4f6c',
      weight: 1,
      dashArray: '5, 5',
      fillOpacity: 0.03
    }).addTo(layerGroup);

    const mainPin = L.circleMarker(center, {
      radius: 8,
      color: '#0f172a',
      weight: 2,
      fillColor: '#0b4f6c',
      fillOpacity: 1
    }).addTo(layerGroup);
    bindSafePopup(mainPin, 'Punto analizado', `${data.query.lat.toFixed(5)}, ${data.query.lng.toFixed(5)}`);

    for (const hut of data.huts.nearest) {
      const marker = L.circleMarker([hut.lat, hut.lng], {
        radius: 5,
        color: '#991b1b',
        weight: 1.5,
        fillColor: '#ef4444',
        fillOpacity: 0.85
      }).addTo(layerGroup);
      bindSafePopup(marker, `HUT ${hut.license || ''}`.trim(), `${hut.address} (${hut.distanceMeters} m)`);
    }

    for (const obra of data.obras.nearby) {
      const marker = L.circleMarker([obra.lat, obra.lng], {
        radius: 6,
        color: '#92400e',
        weight: 1.5,
        fillColor: '#f59e0b',
        fillOpacity: 0.9
      }).addTo(layerGroup);
      bindSafePopup(marker, obra.title, `${obra.status} · ${obra.distanceMeters} m`);
    }

    for (const bike of data.bicing.nearby) {
      const marker = L.circleMarker([bike.lat, bike.lng], {
        radius: 5,
        color: '#065f46',
        weight: 1.5,
        fillColor: '#10b981',
        fillOpacity: 0.9
      }).addTo(layerGroup);
      bindSafePopup(
        marker,
        bike.name,
        `${bike.bikesAvailable} bicis · ${bike.docksAvailable} anclajes (${bike.distanceMeters} m)`
      );
    }
  }

  return {
    updateView,
    invalidateSize() {
      map.invalidateSize();
    }
  };
}
