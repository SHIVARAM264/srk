/* ======================================================
   DelayShield AI – Map-Centric Application Logic
   Click-to-select | Real Routes | AI Analysis
   ====================================================== */

// ──────────────────────────────────────────────
// State
// ──────────────────────────────────────────────
let map;
let sourceMarker = null;
let destMarker = null;
let sourceLatLng = null;
let destLatLng = null;
let routeLayers = [];
let routeData = [];
let clickState = 'source'; // 'source' | 'dest' | 'done'

// ──────────────────────────────────────────────
// DOM References
// ──────────────────────────────────────────────
const originText = document.getElementById('originText');
const destText = document.getElementById('destText');
const resetBtn = document.getElementById('resetBtn');
const refreshBtn = document.getElementById('refreshBtn');
const resultsPanel = document.getElementById('resultsPanel');
const routesList = document.getElementById('routesList');
const profileNameEl = document.getElementById('sidebarName');
const profileEmailEl = document.getElementById('sidebarEmail');
const profilePhoneEl = document.getElementById('sidebarPhone');
const sidebarAvatar = document.getElementById('sidebarAvatar');
const historyList = document.getElementById('historyList');
const editProfileBtn = document.getElementById('editProfileBtn');
const sidebarWhatsAppBtn = document.getElementById('sidebarWhatsAppBtn');
const sendWhatsAppBtn = document.getElementById('sendWhatsAppBtn');
const profileModal = document.getElementById('profileModal');
const modalName = document.getElementById('modalName');
const modalPhone = document.getElementById('modalPhone');
const closeProfileModal = document.getElementById('closeProfileModal');
const cancelProfileBtn = document.getElementById('cancelProfileBtn');
const saveProfileBtn = document.getElementById('saveProfileBtn');
const mapHint = document.getElementById('mapHint');
const liveAlertBanner = document.getElementById('liveAlertBanner');
const alertTextEl = document.getElementById('alertText');
const dismissAlert = document.getElementById('dismissAlert');

// Step indicators
const step1Num = document.querySelector('#step1 .step-number');
const step2Num = document.querySelector('#step2 .step-number');
const step3Num = document.querySelector('#step3 .step-number');

// ──────────────────────────────────────────────
// Initialize Map
// ──────────────────────────────────────────────
function initMap() {
    map = L.map('map', {
        center: [12.9716, 77.5946], // Bangalore default
        zoom: 12,
        zoomControl: true,
        attributionControl: true
    });

    // Dark-themed map tiles (CartoDB Dark Matter)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://carto.com/">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>',
        subdomains: 'abcd',
        maxZoom: 19
    }).addTo(map);

    // Click handler
    map.on('click', onMapClick);
}

// ──────────────────────────────────────────────
// Map Click Handler
// ──────────────────────────────────────────────
function onMapClick(e) {
    const { lat, lng } = e.latlng;

    if (clickState === 'source') {
        setSource(lat, lng);
    } else if (clickState === 'dest') {
        setDestination(lat, lng);
    }
    // If 'done', clicks do nothing until reset
}

function setSource(lat, lng) {
    sourceLatLng = [lat, lng];

    // Remove old marker
    if (sourceMarker) map.removeLayer(sourceMarker);

    // Create custom green marker
    const icon = L.divIcon({
        className: '',
        html: `<div class="marker-pin source"><i class="fas fa-circle" style="font-size:10px"></i></div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 40],
        popupAnchor: [0, -42]
    });

    sourceMarker = L.marker([lat, lng], { icon })
        .addTo(map)
        .bindPopup(`
            <div class="popup-route-name">
                <div class="dot" style="background:var(--green)"></div>
                Origin Point
            </div>
            <div style="font-size:0.78rem;color:#94a3b8;">
                ${lat.toFixed(5)}, ${lng.toFixed(5)}
            </div>
        `)
        .openPopup();

    // Update UI
    originText.textContent = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    originText.classList.add('set');
    clickState = 'dest';

    // Update steps
    step1Num.classList.remove('active');
    step1Num.classList.add('done');
    step1Num.innerHTML = '<i class="fas fa-check" style="font-size:0.6rem"></i>';
    step2Num.classList.add('active');

    // Update hint
    mapHint.innerHTML = '<i class="fas fa-hand-pointer"></i> Now click to set your <strong>destination point</strong>';

    resetBtn.classList.remove('hidden');

    // Reverse geocode for pretty name
    reverseGeocode(lat, lng, 'source');
}

function setDestination(lat, lng) {
    destLatLng = [lat, lng];

    // Remove old marker
    if (destMarker) map.removeLayer(destMarker);

    // Create custom red marker
    const icon = L.divIcon({
        className: '',
        html: `<div class="marker-pin dest"><i class="fas fa-flag-checkered" style="font-size:12px"></i></div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 40],
        popupAnchor: [0, -42]
    });

    destMarker = L.marker([lat, lng], { icon })
        .addTo(map)
        .bindPopup(`
            <div class="popup-route-name">
                <div class="dot" style="background:var(--red)"></div>
                Destination
            </div>
            <div style="font-size:0.78rem;color:#94a3b8;">
                ${lat.toFixed(5)}, ${lng.toFixed(5)}
            </div>
        `);

    // Update UI
    destText.textContent = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    destText.classList.add('set');
    clickState = 'done';

    // Update steps
    step2Num.classList.remove('active');
    step2Num.classList.add('done');
    step2Num.innerHTML = '<i class="fas fa-check" style="font-size:0.6rem"></i>';
    step3Num.classList.add('active');

    // Hide hint and fetch routes
    mapHint.innerHTML = '<i class="fas fa-brain"></i> <strong>Analyzing routes...</strong>';

    // Reverse geocode
    reverseGeocode(lat, lng, 'dest');

    // Fit map to both points
    const bounds = L.latLngBounds([sourceLatLng, destLatLng]);
    map.fitBounds(bounds, { padding: [60, 60] });

    // Fetch and analyze routes
    fetchRoutes();
}

// ──────────────────────────────────────────────
// Reverse Geocoding (Nominatim)
// ──────────────────────────────────────────────
async function reverseGeocode(lat, lng, type) {
    try {
        const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`,
            { headers: { 'Accept-Language': 'en' } }
        );
        const data = await res.json();
        const name = data.display_name
            ? data.display_name.split(',').slice(0, 3).join(', ')
            : `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

        if (type === 'source') {
            originText.textContent = name;
        } else {
            destText.textContent = name;
        }
    } catch (e) {
        // Silently fail — coordinates are already shown
    }
}

// ──────────────────────────────────────────────
// Fetch Routes from OSRM
// ──────────────────────────────────────────────
async function fetchRoutes() {
    // Show loading on map
    const loadingEl = document.createElement('div');
    loadingEl.className = 'loading-overlay';
    loadingEl.id = 'loadingOverlay';
    loadingEl.innerHTML = `
        <div class="loading-spinner"></div>
        <div class="loading-text">AI is analyzing routes...</div>
    `;
    document.querySelector('.map-wrapper').appendChild(loadingEl);

    try {
        const [sLat, sLng] = sourceLatLng;
        const [dLat, dLng] = destLatLng;

        // OSRM expects lng,lat order
        const url = `https://router.project-osrm.org/route/v1/driving/${sLng},${sLat};${dLng},${dLat}?alternatives=true&geometries=geojson&overview=full&steps=false`;

        const res = await fetch(url);
        const data = await res.json();

        if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
            processOSRMRoutes(data.routes);
        } else {
            // Fallback to simulated routes
            processSimulatedRoutes();
        }
    } catch (err) {
        console.warn('OSRM fetch failed, using simulated routes:', err);
        processSimulatedRoutes();
    }

    // Remove loading
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.remove();
}

// ──────────────────────────────────────────────
// Process OSRM Route Data
// ──────────────────────────────────────────────
function processOSRMRoutes(osrmRoutes) {
    clearRoutes();
    routeData = [];

    const routeNames = ['Route A', 'Route B', 'Route C'];
    const CONGESTION = ['low', 'medium', 'high'];
    const TRENDS = ['decreasing', 'stable', 'increasing'];

    // Process up to 3 routes
    const routesToProcess = osrmRoutes.slice(0, 3);

    // If OSRM returned fewer than 3, generate additional variations
    while (routesToProcess.length < 3) {
        const base = osrmRoutes[0];
        const variation = JSON.parse(JSON.stringify(base));
        // Modify duration for variety
        variation.duration = base.duration * (1.1 + Math.random() * 0.4);
        variation.distance = base.distance * (1 + Math.random() * 0.2);
        // Offset geometry slightly
        variation.geometry = offsetGeometry(base.geometry, (routesToProcess.length) * 0.002);
        variation._isSimulated = true;
        routesToProcess.push(variation);
    }

    routesToProcess.forEach((route, i) => {
        const durationMin = Math.round(route.duration / 60);
        const distanceKm = (route.distance / 1000).toFixed(1);
        const speed = Math.round(parseFloat(distanceKm) / (durationMin / 60));

        // Simulate traffic conditions
        const congestion = CONGESTION[Math.min(i, 2)];
        const trend = TRENDS[randInt(0, 2)];

        // Add delay based on simulated conditions
        let delay = randInt(1, 5);
        if (congestion === 'medium') delay = randInt(4, 12);
        if (congestion === 'high') delay = randInt(8, 22);
        if (trend === 'increasing') delay += randInt(2, 6);
        if (trend === 'decreasing') delay = Math.max(1, delay - randInt(2, 4));

        const eta = durationMin + delay;

        routeData.push({
            name: routeNames[i],
            geometry: route.geometry,
            duration: durationMin,
            distance: distanceKm,
            speed: Math.max(10, speed),
            congestion,
            delayTrend: trend,
            delay,
            eta,
            isSimulated: route._isSimulated || false,
        });
    });

    // AI scoring and ranking
    scoreAndRankRoutes();
    drawRoutesOnMap();
    updateSidebar();
    showAlerts();
    saveRouteHistory(buildHistoryEntry());

    // Update UI
    step3Num.classList.remove('active');
    step3Num.classList.add('done');
    step3Num.innerHTML = '<i class="fas fa-check" style="font-size:0.6rem"></i>';
    mapHint.classList.add('hidden');
}

// ──────────────────────────────────────────────
// Fallback: Simulated Routes
// ──────────────────────────────────────────────
function processSimulatedRoutes() {
    clearRoutes();
    routeData = [];

    const routeNames = ['Route A', 'Route B', 'Route C'];
    const CONGESTION = ['low', 'medium', 'high'];
    const TRENDS = ['decreasing', 'stable', 'increasing'];

    // Generate 3 curved paths between source and dest
    const paths = generateCurvedPaths(sourceLatLng, destLatLng, 3);

    paths.forEach((path, i) => {
        const congestion = CONGESTION[randInt(0, 2)];
        const trend = TRENDS[randInt(0, 2)];
        const speed = randInt(20, 75);
        const distance = randInt(8, 30);
        const baseDuration = Math.round((distance / speed) * 60);

        let delay = randInt(2, 6);
        if (congestion === 'medium') delay = randInt(5, 12);
        if (congestion === 'high') delay = randInt(10, 20);
        if (trend === 'increasing') delay += randInt(3, 7);

        routeData.push({
            name: routeNames[i],
            geometry: { type: 'LineString', coordinates: path },
            duration: baseDuration,
            distance: distance.toFixed(1),
            speed,
            congestion,
            delayTrend: trend,
            delay,
            eta: baseDuration + delay,
        });
    });

    scoreAndRankRoutes();
    drawRoutesOnMap();
    updateSidebar();
    showAlerts();
    saveRouteHistory(buildHistoryEntry());

    step3Num.classList.remove('active');
    step3Num.classList.add('done');
    step3Num.innerHTML = '<i class="fas fa-check" style="font-size:0.6rem"></i>';
    mapHint.classList.add('hidden');
}

// ──────────────────────────────────────────────
// Generate Curved Paths (fallback)
// ──────────────────────────────────────────────
function generateCurvedPaths(start, end, count) {
    const paths = [];
    const offsets = [-0.015, 0, 0.015];

    for (let c = 0; c < count; c++) {
        const points = [];
        const steps = 30;
        const offset = offsets[c] || (c * 0.008);

        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const lat = start[0] + (end[0] - start[0]) * t;
            const lng = start[1] + (end[1] - start[1]) * t;

            // Add curve via sine wave perpendicular to the line
            const perpLat = -(end[1] - start[1]);
            const perpLng = (end[0] - start[0]);
            const len = Math.sqrt(perpLat * perpLat + perpLng * perpLng) || 1;
            const curveFactor = Math.sin(t * Math.PI) * offset;

            points.push([
                lng + (perpLng / len) * curveFactor + (Math.random() - 0.5) * 0.001,
                lat + (perpLat / len) * curveFactor + (Math.random() - 0.5) * 0.001
            ]);
        }
        paths.push(points);
    }
    return paths;
}

// Offset existing geometry for generating route variants
function offsetGeometry(geometry, amount) {
    const coords = geometry.coordinates.map(([lng, lat]) => {
        const angle = Math.random() * Math.PI * 2;
        return [
            lng + Math.cos(angle) * amount,
            lat + Math.sin(angle) * amount
        ];
    });
    return { type: 'LineString', coordinates: coords };
}

// ──────────────────────────────────────────────
// AI Scoring
// ──────────────────────────────────────────────
function scoreAndRankRoutes() {
    routeData.forEach(route => {
        let score = 0;

        // Speed (40 pts max)
        score += Math.min(40, (route.speed / 80) * 40);

        // Congestion (30 pts max)
        const congestionPts = { low: 30, medium: 15, high: 0 };
        score += congestionPts[route.congestion] || 0;

        // Delay trend (20 pts max)
        const trendPts = { decreasing: 20, stable: 12, increasing: 0 };
        score += trendPts[route.delayTrend] || 0;

        // ETA bonus (10 pts max)
        score += Math.max(0, 10 - (route.eta / 10));

        route.score = Math.round(Math.min(100, Math.max(0, score)));
        route.reason = generateReason(route);
    });

    // Sort by score descending
    routeData.sort((a, b) => b.score - a.score);

    // Assign ranks
    routeData[0].rank = 'best';
    if (routeData[1]) routeData[1].rank = 'moderate';
    if (routeData[2]) routeData[2].rank = 'worst';
}

function generateReason(route) {
    const parts = [];
    if (route.congestion === 'low') parts.push('Clear traffic');
    else if (route.congestion === 'medium') parts.push('Moderate congestion');
    else parts.push('Heavy congestion');

    if (route.speed >= 55) parts.push('high speed');
    else if (route.speed >= 30) parts.push('moderate speed');
    else parts.push('slow traffic');

    if (route.delayTrend === 'decreasing') parts.push('delays easing');
    else if (route.delayTrend === 'increasing') parts.push('delays rising');
    else parts.push('stable conditions');

    return parts.join(' · ');
}

// ──────────────────────────────────────────────
// Draw Routes on Map
// ──────────────────────────────────────────────
function drawRoutesOnMap() {
    const colors = { best: '#22c55e', moderate: '#f59e0b', worst: '#ef4444' };
    const weights = { best: 6, moderate: 4, worst: 4 };
    const opacities = { best: 0.9, moderate: 0.7, worst: 0.5 };
    const dashArrays = { best: null, moderate: '10, 6', worst: '6, 8' };

    // Draw worst first so best is on top
    const drawOrder = [...routeData].reverse();

    drawOrder.forEach(route => {
        const coords = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
        const color = colors[route.rank];

        const polyline = L.polyline(coords, {
            color: color,
            weight: weights[route.rank],
            opacity: opacities[route.rank],
            dashArray: dashArrays[route.rank],
            lineCap: 'round',
            lineJoin: 'round',
        }).addTo(map);

        // Hover effect
        polyline.on('mouseover', function () {
            this.setStyle({ weight: this.options.weight + 3, opacity: 1 });
            this.bringToFront();
        });

        polyline.on('mouseout', function () {
            this.setStyle({ weight: weights[route.rank], opacity: opacities[route.rank] });
        });

        // Click popup with route details
        const popupContent = buildRoutePopup(route);
        polyline.bindPopup(popupContent, { maxWidth: 280 });

        routeLayers.push(polyline);

        // Add route label at midpoint
        const mid = coords[Math.floor(coords.length / 2)];
        if (mid) {
            const labelIcon = L.divIcon({
                className: '',
                html: `<div style="
                    background:${color};
                    color:white;
                    padding:4px 10px;
                    border-radius:6px;
                    font-size:0.7rem;
                    font-weight:700;
                    font-family:Inter,sans-serif;
                    white-space:nowrap;
                    box-shadow:0 2px 8px rgba(0,0,0,0.3);
                    display:flex;align-items:center;gap:4px;
                ">${route.rank === 'best' ? '★ ' : ''}${route.name} · ${route.eta} min</div>`,
                iconSize: [0, 0],
                iconAnchor: [0, 0],
            });

            const labelMarker = L.marker(mid, { icon: labelIcon, interactive: false }).addTo(map);
            routeLayers.push(labelMarker);
        }
    });

    // Bring best route to front
    const bestPolyline = routeLayers.find((_, i) => i === routeLayers.length - (routeData.length * 2) + 1);
}

function buildRoutePopup(route) {
    const rankLabel = { best: 'BEST ROUTE', moderate: 'MODERATE', worst: 'AVOID' };
    const rankColor = { best: '#22c55e', moderate: '#f59e0b', worst: '#ef4444' };
    const congestionEmoji = { low: '🟢', medium: '🟡', high: '🔴' };
    const trendEmoji = { decreasing: '📉', stable: '➡️', increasing: '📈' };

    return `
        <div class="popup-route-name">
            <div class="dot" style="background:${rankColor[route.rank]}"></div>
            ${route.name}
            <span class="popup-tag ${route.rank}">${rankLabel[route.rank]}</span>
        </div>
        <div class="popup-stat-grid">
            <div class="popup-stat">
                <span class="popup-stat-val" style="color:${rankColor[route.rank]}">${route.eta} min</span>
                <span class="popup-stat-lbl">ETA</span>
            </div>
            <div class="popup-stat">
                <span class="popup-stat-val">${route.delay} min</span>
                <span class="popup-stat-lbl">Delay</span>
            </div>
            <div class="popup-stat">
                <span class="popup-stat-val">${route.speed} km/h</span>
                <span class="popup-stat-lbl">Speed</span>
            </div>
            <div class="popup-stat">
                <span class="popup-stat-val">${route.distance} km</span>
                <span class="popup-stat-lbl">Distance</span>
            </div>
        </div>
        <div style="font-size:0.72rem;color:#94a3b8;margin-bottom:8px;display:flex;gap:12px;">
            <span>${congestionEmoji[route.congestion]} ${route.congestion} traffic</span>
            <span>${trendEmoji[route.delayTrend]} ${route.delayTrend}</span>
        </div>
        <div class="popup-reason">
            <i class="fas fa-lightbulb"></i>
            <span>${route.reason}</span>
        </div>
    `;
}

// ──────────────────────────────────────────────
// Update Sidebar
// ──────────────────────────────────────────────
function updateSidebar() {
    resultsPanel.classList.remove('hidden');

    const best = routeData[0];

    // Update recommended card
    document.getElementById('recName').textContent = best.name;
    document.getElementById('recETA').textContent = best.eta + ' min';
    document.getElementById('recDelay').textContent = best.delay + ' min';
    document.getElementById('recSpeed').textContent = best.speed + ' km/h';
    document.getElementById('recReason').querySelector('span').textContent = best.reason;
    document.getElementById('aiBadge').textContent = best.score + '/100';

    // Build routes list
    routesList.innerHTML = '';
    routeData.forEach(route => {
        const item = document.createElement('div');
        item.className = `route-item ${route.rank}`;
        item.innerHTML = `
            <div class="route-color-dot"></div>
            <div class="route-item-info">
                <div class="route-item-name">${route.name} ${route.rank === 'best' ? '★' : ''}</div>
                <div class="route-item-detail">${route.distance} km · ${route.congestion} traffic · ${route.delayTrend}</div>
            </div>
            <div class="route-item-eta">${route.eta} min</div>
        `;

        // Click to zoom to route and open popup
        item.addEventListener('click', () => {
            const idx = routeData.indexOf(route);
            // Find the polyline layer (drawn in reverse, so index mapping)
            const polylineIdx = (routeData.length - 1 - idx) * 2; // *2 because of labels
            if (routeLayers[polylineIdx]) {
                map.fitBounds(routeLayers[polylineIdx].getBounds(), { padding: [40, 40] });
                routeLayers[polylineIdx].openPopup();
            }
        });

        routesList.appendChild(item);
    });

    // Scroll sidebar to results
    resultsPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ──────────────────────────────────────────────
// Alerts
// ──────────────────────────────────────────────
let alertTimer = null;

function showAlerts() {
    const alerts = [];

    routeData.forEach(route => {
        if (route.delayTrend === 'increasing' && route.congestion === 'high') {
            alerts.push(`⚠ ${route.name} delay increasing rapidly – switch recommended`);
        }
        if (route.congestion === 'high' && route.delay > 15) {
            alerts.push(`🚨 ${route.name}: ${route.delay} min delay – heavy congestion detected`);
        }
    });

    const best = routeData[0];
    const worst = routeData[routeData.length - 1];
    if (best && worst && best.eta < worst.eta - 8) {
        alerts.push(`⚡ ${best.name} saves ${worst.eta - best.eta} min vs ${worst.name}`);
    }

    if (alerts.length === 0) {
        liveAlertBanner.classList.add('hidden');
        return;
    }

    let idx = 0;
    function showNext() {
        alertTextEl.textContent = alerts[idx];
        liveAlertBanner.classList.remove('hidden');
        idx = (idx + 1) % alerts.length;
        if (alerts.length > 1) {
            alertTimer = setTimeout(showNext, 5000);
        }
    }

    if (alertTimer) clearTimeout(alertTimer);
    showNext();
}

dismissAlert.addEventListener('click', () => {
    liveAlertBanner.classList.add('hidden');
    if (alertTimer) clearTimeout(alertTimer);
});

// ──────────────────────────────────────────────
// Profile / History / WhatsApp
// ──────────────────────────────────────────────
const historyKey = 'ds_route_history';

function initApp() {
    const session = getSession();
    if (session) {
        updateProfileUI(session);
        renderHistory();
    }
    bindProfileEvents();
}

function bindProfileEvents() {
    if (editProfileBtn) editProfileBtn.addEventListener('click', openProfileModal);
    if (sidebarWhatsAppBtn) sidebarWhatsAppBtn.addEventListener('click', sendWhatsAppNotification);
    if (sendWhatsAppBtn) sendWhatsAppBtn.addEventListener('click', sendWhatsAppNotification);
    if (closeProfileModal) closeProfileModal.addEventListener('click', closeProfileModalFn);
    if (cancelProfileBtn) cancelProfileBtn.addEventListener('click', closeProfileModalFn);
    if (saveProfileBtn) saveProfileBtn.addEventListener('click', saveProfileChanges);
    if (profileModal) profileModal.addEventListener('click', (event) => {
        if (event.target === profileModal) closeProfileModalFn();
    });
}

function updateProfileUI(session) {
    if (!session) return;
    if (profileNameEl) profileNameEl.textContent = session.name;
    if (profileEmailEl) profileEmailEl.textContent = session.email;
    if (profilePhoneEl) profilePhoneEl.textContent = session.phone ? `+91 ${session.phone}` : 'No phone set';
    if (sidebarAvatar) sidebarAvatar.textContent = session.avatar || session.name.split(' ').map(part => part[0]).join('').toUpperCase().slice(0, 2);
}

function getRouteHistory() {
    try {
        return JSON.parse(localStorage.getItem(historyKey) || '[]');
    } catch (error) {
        return [];
    }
}

function saveRouteHistory(entry) {
    if (!entry) return;
    const history = getRouteHistory();
    history.unshift(entry);
    localStorage.setItem(historyKey, JSON.stringify(history.slice(0, 10)));
    renderHistory();
}

function renderHistory() {
    if (!historyList) return;
    const entries = getRouteHistory();
    historyList.innerHTML = '';
    if (entries.length === 0) {
        historyList.innerHTML = '<div class="history-empty">No previous route analyses yet. Analyze a route to save your history.</div>';
        return;
    }
    entries.forEach(entry => {
        const item = document.createElement('div');
        item.className = 'history-entry';
        item.innerHTML = `
            <div class="history-summary"><strong>${entry.bestRoute}</strong> · ETA ${entry.eta} min · +${entry.delay} min</div>
            <div class="history-route">${entry.origin} → ${entry.destination}</div>
            <div class="history-time">${entry.timestamp}</div>
        `;
        historyList.appendChild(item);
    });
}

function buildHistoryEntry() {
    if (!routeData.length) return null;
    return {
        id: Date.now(),
        timestamp: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
        origin: originText.textContent,
        destination: destText.textContent,
        bestRoute: routeData[0].name,
        eta: routeData[0].eta,
        delay: routeData[0].delay,
        distance: routeData[0].distance,
        score: routeData[0].score,
        reason: routeData[0].reason,
    };
}

function sendWhatsAppNotification() {
    const session = getSession();
    if (!session) {
        alert('Please log in first to use WhatsApp sharing.');
        return;
    }
    if (!session.phone) {
        alert('Add your WhatsApp number in profile settings first.');
        return;
    }
    if (!routeData.length) {
        alert('Analyze a route first to share your optimal recommendation.');
        return;
    }

    const best = routeData[0];
    const message = `🛡️ DelayShield AI Smart Route Summary\n\n` +
        `Hi ${session.name.split(' ')[0]}!\n` +
        `Recommended route: ${best.name}\n` +
        `ETA: ${best.eta} min\n` +
        `Delay saved: ${best.delay} min\n` +
        `Distance: ${best.distance} km\n` +
        `Reason: ${best.reason}\n\n` +
        `Origin: ${originText.textContent}\n` +
        `Destination: ${destText.textContent}\n\n` +
        `Stay ahead with DelayShield AI.`;

    window.open(`https://api.whatsapp.com/send?phone=91${session.phone}&text=${encodeURIComponent(message)}`, '_blank');
}

function openProfileModal() {
    const session = getSession();
    if (!session || !profileModal) return;
    modalName.value = session.name || '';
    modalPhone.value = session.phone || '';
    profileModal.classList.remove('hidden');
}

function closeProfileModalFn() {
    if (profileModal) profileModal.classList.add('hidden');
}

function saveProfileChanges() {
    const nameValue = modalName.value.trim();
    const phoneValue = modalPhone.value.trim();
    if (!nameValue || nameValue.length < 2) {
        alert('Please enter a valid name.');
        return;
    }
    const result = updateProfile(nameValue, phoneValue);
    if (result.success) {
        updateProfileUI(getSession());
        closeProfileModalFn();
        renderHistory();
        alert('Profile updated successfully.');
    } else {
        alert('Unable to update your profile.');
    }
}

// ──────────────────────────────────────────────
// Reset
// ──────────────────────────────────────────────
resetBtn.addEventListener('click', resetAll);

function resetAll() {
    // Clear markers
    if (sourceMarker) { map.removeLayer(sourceMarker); sourceMarker = null; }
    if (destMarker) { map.removeLayer(destMarker); destMarker = null; }
    sourceLatLng = null;
    destLatLng = null;

    // Clear routes
    clearRoutes();
    routeData = [];

    // Reset state
    clickState = 'source';

    // Reset UI
    originText.textContent = 'Click on map...';
    originText.classList.remove('set');
    destText.textContent = 'Click on map...';
    destText.classList.remove('set');

    resultsPanel.classList.add('hidden');
    resetBtn.classList.add('hidden');
    liveAlertBanner.classList.add('hidden');
    if (alertTimer) clearTimeout(alertTimer);

    // Reset steps
    step1Num.className = 'step-number active';
    step1Num.innerHTML = '1';
    step2Num.className = 'step-number';
    step2Num.innerHTML = '2';
    step3Num.className = 'step-number';
    step3Num.innerHTML = '3';

    // Show hint
    mapHint.classList.remove('hidden');
    mapHint.innerHTML = '<i class="fas fa-hand-pointer"></i> Click anywhere on the map to set your <strong>origin point</strong>';

    // Reset map view
    map.setView([12.9716, 77.5946], 12);
}

function clearRoutes() {
    routeLayers.forEach(layer => map.removeLayer(layer));
    routeLayers = [];
}

// ──────────────────────────────────────────────
// Refresh / Re-analyze
// ──────────────────────────────────────────────
refreshBtn.addEventListener('click', () => {
    if (sourceLatLng && destLatLng) {
        refreshBtn.querySelector('i').style.animation = 'spin 0.6s ease-in-out';
        setTimeout(() => {
            refreshBtn.querySelector('i').style.animation = '';
        }, 600);
        fetchRoutes();
    }
});

// ──────────────────────────────────────────────
// Clock
// ──────────────────────────────────────────────
function updateClock() {
    const now = new Date();
    document.getElementById('liveClock').textContent =
        now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
setInterval(updateClock, 1000);
updateClock();

// ──────────────────────────────────────────────
// Utility
// ──────────────────────────────────────────────
function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

// ──────────────────────────────────────────────
// Boot
// ──────────────────────────────────────────────
initMap();
initApp();
