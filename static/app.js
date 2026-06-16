// ── i18n ──

const translations = {
    uk: {
        appTitle: "Планувальник подорожей",
        appSubtitle: "Сплануйте свою ідеальну пішу прогулянку",
        searchPlaceholder: "Пошук міста...",
        myTrips: "Мої подорожі",
        noTrips: "Збережених подорожей ще немає. Знайдіть місто, щоб почати!",
        stopsAdded: (n) => `${n} ${n === 1 ? "місце" : n < 5 ? "місця" : "місць"} обрано`,
        filterCategories: "Категорії",
        recommendedPlaces: "Рекомендовані місця",
        refresh: "Оновити",
        reviewSave: "Переглянути та зберегти",
        findingPlaces: "Шукаємо цікаві місця...",
        noMorePlaces: "Більше місць поблизу не знайдено. Спробуйте інші категорії або натисніть Оновити.",
        addToTrip: "+ Додати",
        addToTripFull: "+ Додати до маршруту",
        yourTrip: "Ваш маршрут",
        addMoreStops: "+ Додати ще місця",
        namePlaceholder: "Назва подорожі...",
        save: "Зберегти",
        stops: "місць",
        minTotal: "хв загалом",
        kmWalking: "км пішки",
        walkMin: (min, m) => `🚶 ${min} хв · ${m}м`,
        min: "хв",
        deleteTrip: "Видалити",
        back: "Назад",
        open: "Відкрито",
        closed: "Зачинено",
        wikipedia: "Вікіпедія",
        website: "Сайт",
        langSwitch: "EN",
        categories: {
            culture: "Музеї та культура",
            history: "Історичні пам'ятки",
            nature: "Парки та природа",
            food: "Ресторани та кав'ярні",
            nightlife: "Бари та нічне життя",
            entertainment: "Розваги",
            religion: "Храми та святині",
            shopping: "Шопінг",
        },
    },
    en: {
        appTitle: "Trip Planner",
        appSubtitle: "Plan your perfect walking tour",
        searchPlaceholder: "Search for a city...",
        myTrips: "My Trips",
        noTrips: "No saved trips yet. Search a city to start planning!",
        stopsAdded: (n) => `${n} place${n !== 1 ? "s" : ""} selected`,
        filterCategories: "Filter categories",
        recommendedPlaces: "Recommended Places",
        refresh: "Refresh",
        reviewSave: "Review & Save Trip",
        findingPlaces: "Finding places...",
        noMorePlaces: "No more places found nearby. Try different categories or press Refresh.",
        addToTrip: "+",
        addToTripFull: "+ Add to trip",
        yourTrip: "Your Trip",
        addMoreStops: "+ Add More Places",
        namePlaceholder: "Name your trip...",
        save: "Save",
        stops: "places",
        minTotal: "min total",
        kmWalking: "km walking",
        walkMin: (min, m) => `🚶 ${min} min · ${m}m`,
        min: "min",
        deleteTrip: "Delete",
        back: "Back",
        open: "Open",
        closed: "Closed",
        wikipedia: "Wikipedia",
        website: "Website",
        langSwitch: "UK",
        categories: {
            culture: "Museums & Culture",
            history: "Historic Sites",
            nature: "Parks & Nature",
            food: "Restaurants & Cafes",
            nightlife: "Bars & Nightlife",
            entertainment: "Entertainment",
            religion: "Religious Sites",
            shopping: "Shopping",
        },
    },
};

let currentLang = localStorage.getItem("planner_lang") || "uk";

function t(key) {
    return translations[currentLang]?.[key] ?? translations.en[key] ?? key;
}

function tCat(catId) {
    return translations[currentLang]?.categories?.[catId] ?? catId;
}

function setLang(lang) {
    currentLang = lang;
    localStorage.setItem("planner_lang", lang);
    applyTranslations();
}

function applyTranslations() {
    $(".home-title").textContent = t("appTitle");
    $(".home-subtitle").textContent = t("appSubtitle");
    $("#city-search").placeholder = t("searchPlaceholder");
    $(".trips-header h2").textContent = t("myTrips");
    $("#no-trips").textContent = t("noTrips");
    $(".category-section .section-label").textContent = t("filterCategories");
    $("#suggestions-header h3").textContent = t("recommendedPlaces");
    $("#load-more-btn").textContent = t("refresh");
    $("#finish-btn").textContent = t("reviewSave");
    $("#suggestions-loading p").textContent = t("findingPlaces");
    $("#suggestions-empty p").textContent = t("noMorePlaces");
    $("#trip-name-display").textContent = t("yourTrip");
    $("#add-more-btn").textContent = t("addMoreStops");
    $("#trip-name-input").placeholder = t("namePlaceholder");
    $("#save-trip-btn").textContent = t("save");
    $("#lang-toggle").textContent = t("langSwitch");
    document.title = t("appTitle");
    renderCategoryFilters();
    if (state.currentTrip) updateTripCount();
    renderHome();
}

// ── State ──

const state = {
    view: "home",
    trips: [],
    currentTrip: null,
    explorePois: [],
    cityLat: null,
    cityLon: null,
    cityName: "",
    categories: {},
    maps: {},
    routeLayer: null,
    poiMarkers: [],
    tripMarkers: [],
    shownPoiIds: [],
};

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const show = (el) => el?.classList.remove("hidden");
const hide = (el) => el?.classList.add("hidden");

// ── Persistence ──

function loadTrips() {
    try { state.trips = JSON.parse(localStorage.getItem("planner_trips") || "[]"); } catch { state.trips = []; }
}

function saveTrips() {
    localStorage.setItem("planner_trips", JSON.stringify(state.trips));
}

function getPrefs() {
    try { return JSON.parse(localStorage.getItem("planner_prefs") || "{}"); } catch { return {}; }
}

function genId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ── Views ──

function switchView(name) {
    state.view = name;
    ["home", "explore", "trip"].forEach((v) => {
        const el = $(`#view-${v}`);
        if (v === name) show(el); else hide(el);
    });

    if (name === "explore" && state.maps.explore) {
        setTimeout(() => state.maps.explore.invalidateSize(), 100);
    }
    if (name === "trip" && state.maps.trip) {
        setTimeout(() => state.maps.trip.invalidateSize(), 100);
    }
}

// ── HOME ──

function renderHome() {
    loadTrips();
    const list = $("#trips-list");
    const empty = $("#no-trips");

    if (state.trips.length === 0) {
        list.innerHTML = "";
        show(empty);
        return;
    }

    hide(empty);
    list.innerHTML = state.trips.map((trip) => `
        <div class="trip-card" data-id="${trip.id}">
            <div class="trip-card-info" data-id="${trip.id}">
                <div class="trip-card-name">${trip.name}</div>
                <div class="trip-card-city">${trip.city}</div>
                <div class="trip-card-meta">${trip.stops.length} ${t("stops")} · ${new Date(trip.updatedAt).toLocaleDateString()}</div>
            </div>
            <div class="trip-card-actions">
                <button class="btn-icon btn-delete-trip" data-id="${trip.id}" title="${t("deleteTrip")}">🗑</button>
            </div>
        </div>
    `).join("");

    list.querySelectorAll(".trip-card-info").forEach((el) => {
        el.addEventListener("click", () => openSavedTrip(el.dataset.id));
    });
    list.querySelectorAll(".btn-delete-trip").forEach((el) => {
        el.addEventListener("click", (e) => {
            e.stopPropagation();
            deleteTrip(el.dataset.id);
        });
    });
}

function deleteTrip(id) {
    state.trips = state.trips.filter((t) => t.id !== id);
    saveTrips();
    renderHome();
}

function openSavedTrip(id) {
    const trip = state.trips.find((t) => t.id === id);
    if (!trip) return;
    state.currentTrip = { ...trip, stops: [...trip.stops] };
    state.cityLat = trip.cityLat;
    state.cityLon = trip.cityLon;
    state.cityName = trip.city;
    state.cameFromHome = true;
    switchView("trip");
    renderTripReview();
}

// ── SEARCH ──

let searchTimeout = null;

function setupSearch() {
    const input = $("#city-search");
    const results = $("#search-results");

    input.addEventListener("input", () => {
        clearTimeout(searchTimeout);
        const q = input.value.trim();
        if (q.length < 2) { hide(results); return; }

        searchTimeout = setTimeout(async () => {
            try {
                const resp = await fetch(
                    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=10&addressdetails=1&accept-language=${currentLang}`
                );
                const data = await resp.json();
                const cities = data.filter((r) => {
                    return r.address?.city || r.address?.town || r.address?.village;
                }).slice(0, 5);
                if (cities.length === 0) { hide(results); return; }

                results.innerHTML = cities.map((r) => {
                    const name = r.address?.city || r.address?.town || r.address?.village || r.name;
                    const region = r.address?.state || r.address?.county || "";
                    const country = r.address?.country || "";
                    const subtitle = [region, country].filter(Boolean).join(", ");
                    return `<div class="search-result-item" data-lat="${r.lat}" data-lon="${r.lon}" data-name="${name}, ${country}">
                        <span class="search-result-city">${name}</span>
                        <span class="search-result-country">${subtitle}</span>
                    </div>`;
                }).join("");

                show(results);

                results.querySelectorAll(".search-result-item").forEach((el) => {
                    el.addEventListener("click", () => {
                        hide(results);
                        input.value = "";
                        startExploring(parseFloat(el.dataset.lat), parseFloat(el.dataset.lon), el.dataset.name);
                    });
                });
            } catch { hide(results); }
        }, 300);
    });

    input.addEventListener("blur", () => setTimeout(() => hide(results), 200));
}

// ── EXPLORE ──

function startExploring(lat, lon, cityName) {
    state.cityLat = lat;
    state.cityLon = lon;
    state.cityName = cityName;
    state.shownPoiIds = [];
    state.cameFromHome = false;
    state.currentTrip = {
        id: genId(), name: "", city: cityName,
        cityLat: lat, cityLon: lon, stops: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };

    switchView("explore");
    $("#explore-city-name").textContent = cityName;
    updateTripCount();

    if (!state.maps.explore) {
        state.maps.explore = L.map("explore-map", { zoomControl: true }).setView([lat, lon], 14);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OSM", maxZoom: 19,
        }).addTo(state.maps.explore);
        setTimeout(() => state.maps.explore.invalidateSize(), 200);
    } else {
        state.maps.explore.setView([lat, lon], 14);
        setTimeout(() => state.maps.explore.invalidateSize(), 100);
    }

    renderCategoryFilters();
    clearExploreMarkers();
    loadExplorePois();
}

function renderCategoryFilters() {
    const grid = $("#category-filters");
    if (!grid) return;
    grid.innerHTML = "";
    for (const [id] of Object.entries(state.categories)) {
        const label = document.createElement("label");
        label.className = "cat-toggle active";
        label.innerHTML = `<input type="checkbox" value="${id}" checked /><span class="cat-icon">${state.categories[id].icon}</span><span>${tCat(id)}</span>`;
        const cb = label.querySelector("input");
        cb.addEventListener("change", () => {
            label.classList.toggle("active", cb.checked);
            loadExplorePois();
        });
        grid.appendChild(label);
    }
}

function getSelectedCategories() {
    return $$("#category-filters input:checked").map((c) => c.value);
}

async function loadExplorePois() {
    const list = $("#suggestions-list");
    const loading = $("#suggestions-loading");
    const empty = $("#suggestions-empty");
    hide(empty);
    show(loading);
    list.innerHTML = "";

    const stops = state.currentTrip?.stops || [];
    const lastStop = stops[stops.length - 1];
    const isNearby = stops.length > 0 && lastStop;

    const lat = isNearby ? lastStop.lat : state.cityLat;
    const lon = isNearby ? lastStop.lon : state.cityLon;
    const radius = isNearby ? 1.5 : 3.0;
    const endpoint = isNearby ? "/api/pois/nearby" : "/api/pois/explore";

    const body = {
        lat, lon, radius_km: radius,
        categories: getSelectedCategories(),
        category_weights: getPrefs(),
        shown_osm_ids: state.shownPoiIds,
    };
    if (isNearby) body.excluded_osm_ids = stops.map((s) => s.osm_id);

    try {
        const resp = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
        if (!resp.ok) {
            if (resp.status === 404) { hide(loading); show(empty); return; }
            const err = await resp.json().catch(() => ({}));
            throw new Error(err.detail || "Failed");
        }
        const data = await resp.json();
        state.explorePois = data.pois;
        data.pois.forEach((p) => { if (!state.shownPoiIds.includes(p.osm_id)) state.shownPoiIds.push(p.osm_id); });
        renderSuggestions(data.pois);
        renderExploreMarkers(data.pois);
    } catch (err) {
        list.innerHTML = `<div class="error-inline">
            <p>${currentLang === "uk" ? "Не вдалося завантажити місця. Сервер перевантажений." : "Could not load places. Server is busy."}</p>
            <button class="btn-secondary btn-sm" onclick="loadExplorePois()" style="margin-top:8px">${t("refresh")}</button>
        </div>`;
    } finally {
        hide(loading);
    }
}

function renderSuggestions(pois) {
    const list = $("#suggestions-list");
    list.innerHTML = "";

    pois.forEach((poi) => {
        const card = document.createElement("div");
        card.className = "suggestion-item";

        const openBadge = poi.is_open === true ? `<span class="badge-open">${t("open")}</span>`
            : poi.is_open === false ? `<span class="badge-closed">${t("closed")}</span>` : "";

        const dist = state.currentTrip?.stops.length > 0
            ? calcDistance(state.currentTrip.stops[state.currentTrip.stops.length - 1], poi) : null;

        card.innerHTML = `
            <div class="suggestion-row">
                ${poi.image_url ? `<img class="suggestion-thumb" src="${poi.image_url}" alt="" loading="lazy" />` : '<div class="suggestion-thumb-empty"></div>'}
                <div class="suggestion-info">
                    <div class="suggestion-name">${poi.name}</div>
                    <div class="suggestion-meta">
                        <span>${poi.icon || ""} ${tCat(poi.category)}</span>
                        ${poi.visit_minutes ? `<span class="tag">~${poi.visit_minutes} ${t("min")}</span>` : ""}
                        ${openBadge}
                        ${dist ? `<span class="tag">${dist}</span>` : ""}
                    </div>
                    ${poi.excerpt ? `<p class="suggestion-excerpt">${poi.excerpt}</p>` : ""}
                </div>
                <button class="btn-add-circle" title="${t("addToTripFull")}">+</button>
            </div>
        `;

        card.querySelector(".btn-add-circle").addEventListener("click", (e) => {
            e.stopPropagation();
            addStopFromPoi(poi);
        });

        card.addEventListener("click", () => {
            state.maps.explore?.flyTo([poi.lat, poi.lon], 16, { duration: 0.5 });
            state.poiMarkers.forEach((m) => { if (m._poiId === poi.osm_id) m.openPopup(); });
        });

        list.appendChild(card);
    });
}

function calcDistance(from, to) {
    const R = 6371;
    const dLat = (to.lat - from.lat) * Math.PI / 180;
    const dLon = (to.lon - from.lon) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(from.lat * Math.PI / 180) * Math.cos(to.lat * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    const d = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return d < 1 ? `${Math.round(d * 1000)}m` : `${d.toFixed(1)}km`;
}

function addStopFromPoi(poi) {
    if (!state.currentTrip) return;
    if (state.currentTrip.stops.some((s) => s.osm_id === poi.osm_id)) return;
    state.currentTrip.stops.push({ ...poi });
    updateTripCount();
    renderTripStops();
    updateExploreRoute();
    state.maps.explore?.flyTo([poi.lat, poi.lon], 15, { duration: 0.6 });
    loadExplorePois();
}

function removeStop(osmId) {
    if (!state.currentTrip) return;
    state.currentTrip.stops = state.currentTrip.stops.filter((s) => s.osm_id !== osmId);
    updateTripCount();
    renderTripStops();
    updateExploreRoute();
    loadExplorePois();
}

function updateTripCount() {
    const n = state.currentTrip?.stops.length || 0;
    $("#trip-count").textContent = t("stopsAdded")(n);
    const finishBar = $("#finish-bar");
    if (n > 0) show(finishBar); else hide(finishBar);
}

function renderTripStops() {
    const list = $("#trip-stops-list");
    const stops = state.currentTrip?.stops || [];
    if (stops.length === 0) { list.innerHTML = ""; return; }

    list.innerHTML = stops.map((s, i) => `
        <div class="trip-stop-chip">
            <span class="trip-stop-number">${i + 1}</span>
            <span class="trip-stop-name">${s.icon || ""} ${s.name}</span>
            <button class="trip-stop-remove" data-id="${s.osm_id}">✕</button>
        </div>
    `).join("");

    list.querySelectorAll(".trip-stop-remove").forEach((btn) => {
        btn.addEventListener("click", () => removeStop(parseInt(btn.dataset.id)));
    });
}

// ── Explore Map ──

function clearExploreMarkers() {
    state.poiMarkers.forEach((m) => state.maps.explore?.removeLayer(m));
    state.poiMarkers = [];
    state.tripMarkers.forEach((m) => state.maps.explore?.removeLayer(m));
    state.tripMarkers = [];
    if (state.routeLayer) { state.maps.explore?.removeLayer(state.routeLayer); state.routeLayer = null; }
}

function buildPopupHtml(poi, options = {}) {
    const { showAddBtn = true, stopNumber = null } = options;
    const openBadge = poi.is_open === true ? `<span class="badge-open" style="font-size:11px">${t("open")}</span>`
        : poi.is_open === false ? `<span class="badge-closed" style="font-size:11px">${t("closed")}</span>` : "";
    const hours = poi.opening_hours ? `<div style="font-size:11px;color:#64748b;margin-top:4px">🕐 ${poi.opening_hours}</div>` : "";
    const links = [];
    if (poi.wiki_url) links.push(`<a href="${poi.wiki_url}" target="_blank" style="font-size:11px;color:#3b82f6">${t("wikipedia")}</a>`);
    if (poi.website) links.push(`<a href="${poi.website}" target="_blank" style="font-size:11px;color:#3b82f6">${t("website")}</a>`);
    const title = stopNumber !== null ? `${stopNumber}. ${poi.name}` : poi.name;

    return `
        <div style="max-width:280px;font-family:system-ui,sans-serif">
            ${poi.image_url ? `<img src="${poi.image_url}" style="width:calc(100% + 28px);height:120px;object-fit:cover;border-radius:8px 8px 0 0;margin:-14px -14px 8px -14px" />` : ""}
            <div style="font-weight:700;font-size:14px;line-height:1.3;margin-bottom:4px">${title}</div>
            <div style="font-size:12px;color:#64748b;display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                <span>${poi.icon || ""} ${tCat(poi.category)}</span>
                ${poi.visit_minutes ? `<span style="background:#f1f5f9;padding:1px 5px;border-radius:4px">~${poi.visit_minutes} ${t("min")}</span>` : ""}
                ${openBadge}
            </div>
            ${hours}
            ${poi.excerpt ? `<p style="font-size:12px;color:#475569;margin-top:6px;line-height:1.4">${poi.excerpt}</p>` : ""}
            ${links.length ? `<div style="margin-top:6px;display:flex;gap:10px">${links.join("")}</div>` : ""}
            ${showAddBtn ? `<button onclick="window._addPoiFromPopup(${poi.osm_id})" style="margin-top:8px;width:100%;padding:8px;background:#22c55e;color:#fff;border:none;border-radius:8px;font-weight:700;font-size:13px;cursor:pointer">${t("addToTripFull")}</button>` : ""}
        </div>
    `;
}

function renderExploreMarkers(pois) {
    state.poiMarkers.forEach((m) => state.maps.explore?.removeLayer(m));
    state.poiMarkers = [];

    window._addPoiFromPopup = (osmId) => {
        const poi = state.explorePois.find((p) => p.osm_id === osmId);
        if (poi) addStopFromPoi(poi);
    };

    const pickedIds = new Set((state.currentTrip?.stops || []).map((s) => s.osm_id));

    pois.forEach((poi) => {
        if (pickedIds.has(poi.osm_id)) return;
        const m = L.marker([poi.lat, poi.lon], {
            icon: L.divIcon({
                className: "poi-suggestion-icon",
                html: `<div class="marker-suggestion">${poi.icon || "?"}</div>`,
                iconSize: [30, 30],
                iconAnchor: [15, 15],
            }),
        })
            .bindPopup(buildPopupHtml(poi), { maxWidth: 300, minWidth: 220 })
            .addTo(state.maps.explore);
        m._poiId = poi.osm_id;
        state.poiMarkers.push(m);
    });

    renderTripMarkersOnExplore();
}

function renderTripMarkersOnExplore() {
    state.tripMarkers.forEach((m) => state.maps.explore?.removeLayer(m));
    state.tripMarkers = [];

    (state.currentTrip?.stops || []).forEach((s, i) => {
        const m = L.marker([s.lat, s.lon], {
            icon: L.divIcon({
                className: "poi-icon",
                html: `<div class="marker-poi">${i + 1}</div>`,
                iconSize: [30, 30], iconAnchor: [15, 15],
            }),
        }).bindPopup(buildPopupHtml(s, { showAddBtn: false, stopNumber: i + 1 }), { maxWidth: 300, minWidth: 220 }).addTo(state.maps.explore);
        state.tripMarkers.push(m);
    });
}

async function updateExploreRoute() {
    if (state.routeLayer) { state.maps.explore?.removeLayer(state.routeLayer); state.routeLayer = null; }
    const stops = state.currentTrip?.stops || [];
    if (stops.length < 2) { renderTripMarkersOnExplore(); return; }
    renderTripMarkersOnExplore();
    try {
        const resp = await fetch("/api/route", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ points: stops.map((s) => [s.lat, s.lon]) }),
        });
        const data = await resp.json();
        if (data.geometry?.length > 0) {
            state.routeLayer = L.polyline(data.geometry, { color: "#3b82f6", weight: 4, opacity: 0.7 }).addTo(state.maps.explore);
        }
    } catch {}
}

// ── TRIP REVIEW ──

function renderTripReview() {
    switchView("trip");
    const trip = state.currentTrip;
    if (!trip) return;

    if (!state.maps.trip) {
        state.maps.trip = L.map("trip-map", { zoomControl: true }).setView([trip.cityLat, trip.cityLon], 14);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OSM", maxZoom: 19,
        }).addTo(state.maps.trip);
    }
    setTimeout(() => state.maps.trip.invalidateSize(), 150);

    $("#trip-name-input").value = trip.name || "";
    renderReviewStops();
    renderTripRoute();
}

async function renderReviewStops() {
    const list = $("#review-stops-list");
    const stops = state.currentTrip?.stops || [];
    let routeData = null;

    if (stops.length >= 2) {
        try {
            const resp = await fetch("/api/route", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ points: stops.map((s) => [s.lat, s.lon]) }),
            });
            routeData = await resp.json();
        } catch {}
    }

    let html = "";
    stops.forEach((s, i) => {
        const walkTime = routeData?.legs?.[i - 1] ? Math.round(routeData.legs[i - 1].duration_seconds / 60) : 0;
        const walkDist = routeData?.legs?.[i - 1] ? Math.round(routeData.legs[i - 1].distance_meters) : 0;

        if (i > 0 && walkTime > 0) {
            html += `<div class="walk-segment">${t("walkMin")(walkTime, walkDist)}</div>`;
        }

        html += `
            <div class="review-stop" data-idx="${i}" draggable="true">
                <span class="drag-handle">⋮⋮</span>
                <span class="review-stop-number">${i + 1}</span>
                <div class="review-stop-info">
                    <div class="review-stop-name">${s.icon || ""} ${s.name}</div>
                    <div class="review-stop-meta">${tCat(s.category)} · ${s.visit_minutes} ${t("min")}</div>
                </div>
                <button class="review-stop-remove" data-idx="${i}">✕</button>
            </div>
        `;
    });

    list.innerHTML = html;

    const totalWalk = routeData ? Math.round(routeData.total_seconds / 60) : 0;
    const totalDist = routeData ? (routeData.total_meters / 1000).toFixed(1) : 0;
    const totalVisit = stops.reduce((sum, s) => sum + (s.visit_minutes || 0), 0);
    $("#trip-summary").textContent = `${stops.length} ${t("stops")} · ${totalWalk + totalVisit} ${t("minTotal")} · ${totalDist} ${t("kmWalking")}`;

    list.querySelectorAll(".review-stop-remove").forEach((btn) => {
        btn.addEventListener("click", () => {
            state.currentTrip.stops.splice(parseInt(btn.dataset.idx), 1);
            renderReviewStops();
            renderTripRoute();
        });
    });

    setupDragReorder(list);
}

function setupDragReorder(list) {
    let dragIdx = null;
    list.querySelectorAll(".review-stop").forEach((el) => {
        el.addEventListener("dragstart", (e) => { dragIdx = parseInt(el.dataset.idx); el.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; });
        el.addEventListener("dragend", () => { el.classList.remove("dragging"); dragIdx = null; });
        el.addEventListener("dragover", (e) => { e.preventDefault(); });
        el.addEventListener("drop", (e) => {
            e.preventDefault();
            const dropIdx = parseInt(el.dataset.idx);
            if (dragIdx === null || dragIdx === dropIdx) return;
            const [moved] = state.currentTrip.stops.splice(dragIdx, 1);
            state.currentTrip.stops.splice(dropIdx, 0, moved);
            renderReviewStops();
            renderTripRoute();
        });
    });
}

async function renderTripRoute() {
    const map = state.maps.trip;
    if (!map) return;
    map.eachLayer((l) => { if (l instanceof L.Marker || l instanceof L.Polyline) map.removeLayer(l); });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OSM", maxZoom: 19 }).addTo(map);

    const stops = state.currentTrip?.stops || [];
    if (stops.length === 0) return;

    stops.forEach((s, i) => {
        L.marker([s.lat, s.lon], {
            icon: L.divIcon({ className: "poi-icon", html: `<div class="marker-poi">${i + 1}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] }),
        }).bindPopup(buildPopupHtml(s, { showAddBtn: false, stopNumber: i + 1 }), { maxWidth: 300, minWidth: 220 }).addTo(map);
    });

    if (stops.length >= 2) {
        try {
            const resp = await fetch("/api/route", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ points: stops.map((s) => [s.lat, s.lon]) }) });
            const data = await resp.json();
            if (data.geometry?.length > 0) {
                const line = L.polyline(data.geometry, { color: "#3b82f6", weight: 4, opacity: 0.7 }).addTo(map);
                map.fitBounds(line.getBounds().pad(0.15));
                return;
            }
        } catch {}
    }
    map.fitBounds(L.latLngBounds(stops.map((s) => [s.lat, s.lon])).pad(0.2));
}

// ── SAVE ──

function saveCurrentTrip() {
    const trip = state.currentTrip;
    if (!trip || trip.stops.length === 0) return;
    trip.name = $("#trip-name-input").value.trim() || `${trip.city} Trip`;
    trip.updatedAt = new Date().toISOString();
    const idx = state.trips.findIndex((t) => t.id === trip.id);
    if (idx >= 0) state.trips[idx] = { ...trip };
    else state.trips.unshift({ ...trip });
    saveTrips();
    switchView("home");
    renderHome();
}

// ── Event Listeners ──

function setupListeners() {
    $("#finish-btn").addEventListener("click", () => renderTripReview());
    $("#back-home-btn").addEventListener("click", () => { switchView("home"); renderHome(); });
    $("#back-explore-btn").addEventListener("click", () => {
        if (state.cameFromHome) {
            state.cameFromHome = false;
            switchView("home");
            renderHome();
        } else {
            switchView("explore");
            setTimeout(() => state.maps.explore?.invalidateSize(), 100);
            renderTripStops(); updateTripCount(); updateExploreRoute(); loadExplorePois();
        }
    });
    $("#add-more-btn").addEventListener("click", () => {
        switchView("explore");
        setTimeout(() => state.maps.explore?.invalidateSize(), 100);
        renderTripStops(); updateTripCount(); updateExploreRoute(); loadExplorePois();
    });
    $("#save-trip-btn").addEventListener("click", saveCurrentTrip);
    $("#load-more-btn").addEventListener("click", loadExplorePois);
    $("#lang-toggle").addEventListener("click", () => {
        setLang(currentLang === "uk" ? "en" : "uk");
    });
}

// ── Init ──

async function init() {
    const resp = await fetch("/api/categories");
    state.categories = await resp.json();
    loadTrips();
    renderHome();
    setupSearch();
    setupListeners();
    applyTranslations();
}

init();
