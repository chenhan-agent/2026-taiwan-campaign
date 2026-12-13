/**
 * 2026 臺灣地方選舉 | 行程熱點地圖整合 (Leaflet.js + CARTO Tiles)
 */

let leafletMap = null;
let markersGroup = null;
let currentTileLayer = null;

function initMap() {
  const mapContainer = document.getElementById('leaflet-map');
  if (!mapContainer || leafletMap || typeof L === 'undefined') return;

  leafletMap = L.map('leaflet-map', {
    zoomControl: true,
    scrollWheelZoom: false
  }).setView([23.975, 120.973], 7.5);

  updateTileLayer();
  markersGroup = L.layerGroup().addTo(leafletMap);
}

function updateTileLayer() {
  if (!leafletMap || typeof L === 'undefined') return;

  const isDark = document.documentElement.classList.contains('dark');
  const tileUrl = isDark
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

  if (currentTileLayer) {
    leafletMap.removeLayer(currentTileLayer);
  }

  currentTileLayer = L.tileLayer(tileUrl, {
    maxZoom: 19,
    subdomains: 'abcd',
    attribution: '&copy; <a href="https://carto.com/">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
  }).addTo(leafletMap);
}

function updateMapMarkers(events) {
  if (typeof L === 'undefined') return;
  if (!leafletMap) {
    initMap();
  }

  if (!markersGroup) return;

  markersGroup.clearLayers();

  const bounds = L.latLngBounds();
  const taiwanBounds = L.latLngBounds();
  let hasValidCoords = false;
  let hasTaiwanCoords = false;

  events.forEach(evt => {
    if (evt.lat && evt.lng) {
      hasValidCoords = true;
      const partyStyle = PARTY_COLORS[evt.party] || PARTY_COLORS['無黨籍'];
      const partyColor = partyStyle.hex || '#3b82f6';
      const gradient = partyStyle.gradient || `linear-gradient(135deg, ${partyColor}, #60a5fa)`;
      const partyCls = typeof getPartyClass === 'function' ? getPartyClass(evt.party) : 'party-ind';
      const safeName = typeof escapeHTML === 'function' ? escapeHTML(evt.candidateName) : evt.candidateName;
      const safeTitle = typeof escapeHTML === 'function' ? escapeHTML(evt.title) : evt.title;
      const safeParty = typeof escapeHTML === 'function' ? escapeHTML(evt.party) : evt.party;
      const safeType = typeof escapeHTML === 'function' ? escapeHTML(evt.type) : evt.type;
      const safeDate = typeof escapeHTML === 'function' ? escapeHTML(evt.date) : evt.date;
      const safeTime = typeof escapeHTML === 'function' ? escapeHTML(evt.time) : evt.time;
      const safeLoc = typeof escapeHTML === 'function' ? escapeHTML(evt.locationName) : evt.locationName;
      const safeId = typeof escapeHTML === 'function' ? escapeHTML(evt.id) : evt.id;

      const customIcon = L.divIcon({
        className: 'custom-map-pin',
        html: `
          <div style="
            background: ${gradient};
            width: 32px;
            height: 32px;
            border-radius: 50% 50% 50% 0;
            transform: rotate(-45deg);
            display: flex;
            align-items: center;
            justify-content: center;
            border: 2px solid #ffffff;
            box-shadow: 0 4px 12px rgba(0,0,0,0.35);
            cursor: pointer;
          ">
            <span style="
              transform: rotate(45deg);
              color: #ffffff;
              font-size: 13px;
              font-weight: 900;
              font-family: var(--font-heading), 'Noto Sans TC', sans-serif;
              text-shadow: 0 1px 2px rgba(0,0,0,0.5);
            ">${safeName.substring(0, 1)}</span>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -32]
      });

      const marker = L.marker([evt.lat, evt.lng], {
        icon: customIcon,
        title: `${evt.candidateName} - ${evt.title}`
      });

      const popupContent = `
        <div class="map-popup-card">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:6px;">
            <span class="party-badge ${partyCls}">${safeParty}</span>
            <span class="type-badge">${safeType}</span>
          </div>
          <h4>${safeName}｜${safeTitle}</h4>
          <p><i data-lucide="calendar" aria-hidden="true"></i> ${safeDate} (${getWeekday(evt.date)}) ${safeTime}</p>
          <p><i data-lucide="map-pin" aria-hidden="true"></i> ${safeLoc}</p>
          <button type="button" class="btn btn-primary" style="width: 100%; justify-content: center;" data-open-event="${safeId}">
            <i data-lucide="eye" aria-hidden="true"></i> 看行程詳情與加行事曆
          </button>
        </div>
      `;

      marker.bindPopup(popupContent);
      marker.on('popupopen', () => {
        if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
      });
      markersGroup.addLayer(marker);
      bounds.extend([evt.lat, evt.lng]);

      if (evt.lat >= 21.0 && evt.lat <= 26.5 && evt.lng >= 118.0 && evt.lng <= 122.5) {
        taiwanBounds.extend([evt.lat, evt.lng]);
        hasTaiwanCoords = true;
      }
    }
  });

  if (hasTaiwanCoords) {
    leafletMap.fitBounds(taiwanBounds, { padding: [40, 40], maxZoom: 12 });
  } else if (hasValidCoords && events.length > 0) {
    leafletMap.fitBounds(bounds, { padding: [40, 40], maxZoom: 12 });
  }

  setTimeout(() => {
    if (typeof refreshLucideIcons === 'function') refreshLucideIcons();
  }, 100);
}

function resizeMap() {
  if (leafletMap) {
    setTimeout(() => {
      leafletMap.invalidateSize();
    }, 200);
  }
}
