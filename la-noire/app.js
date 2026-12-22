/* L.A. Noire map — MapGenie clone.
 * Data:     data/map-data.js   (window.MAP_DATA, snapshot of MapGenie's map)
 * Icons:    data/atlas.js      (window.ATLAS, MapGenie's sprite sheet)
 * Progress: localStorage, seeded once from data/progress-seed.js
 */
(() => {
    'use strict';

    // ---------- Tweakables ----------
    const STORAGE_KEY = 'lanoire-map:v1';
    const MARKER_SIZE = 0.75;          // marker scale (1 = MapGenie's 33×44 px pin)
    const FOUND_MARKER_OPACITY = 0.4;  // opacity of found pins when "Hide found" is off
    const GLYPH_PX = 16;               // sidebar/tracker icon size in px (keep in sync with .glyph in CSS)
    const FOCUS_ZOOM = 14;             // zoom used when jumping to a location (search, links)
    const FLY_DURATION = 900;          // ms for the fly-to animation
    const MAX_SEARCH_RESULTS = 60;
    const MOBILE_BREAKPOINT = 768;     // below this the sidebar starts closed
    const TOAST_MS = 1800;             // how long toasts stay up
    const POPUP_PADDING = 16;          // min gap (px) kept between an open popup and the map edge

    // Guide links shown in every popup. {q} = the search text built by guideQuery().
    // Add, remove or reorder entries freely.
    const GUIDE_SITES = [
        { label: 'Google',  url: 'https://www.google.com/search?q={q}' },
        { label: 'YouTube', url: 'https://www.youtube.com/results?search_query={q}' },
        { label: 'Wiki',    url: 'https://lanoire.fandom.com/wiki/Special:Search?query={q}', wiki: true },
    ];
    // Extra words appended per category so searches land on the right kind of guide.
    const GUIDE_SUFFIX = {
        'Gold Film Reel': 'gold film reel location',
        'Golden Record': 'golden record location',
        'Landmark': 'landmark location',
        'Newspaper': 'newspaper location',
        'Novel': 'novel location',
        'Police Badge': 'police badge location',
        'Vehicle': 'hidden vehicle location',
        'Story Case': 'case walkthrough',
        'Street Crime': 'street crime walkthrough',
        'Clue': 'clue location',
    };

    const DATA = window.MAP_DATA;
    const ATLAS = window.ATLAS;
    const md = window.markdownit({ html: false, linkify: false, breaks: false });

    const locById = new Map(DATA.locations.map((l) => [l.id, l]));
    const catById = new Map(Object.values(DATA.categories).map((c) => [c.id, c]));
    const allCatIds = [...catById.keys()];
    const locsByCat = new Map(allCatIds.map((id) => [id, []]));
    DATA.locations.forEach((l) => locsByCat.get(l.cat)?.push(l));

    // ---------- State ----------
    const state = loadState();

    function loadState() {
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { /* ignore */ }
        if (saved && saved.found) {
            return {
                found: saved.found,
                hidden: new Set(saved.hidden || []),
                hideFound: !!saved.hideFound,
                sidebarClosed: saved.sidebarClosed ?? window.innerWidth < MOBILE_BREAKPOINT,
                panelCollapsed: !!saved.panelCollapsed,
            };
        }
        // First visit: start from the exported MapGenie progress.
        const seed = (window.PROGRESS_SEED && window.PROGRESS_SEED.locations) || {};
        return {
            found: Object.fromEntries(Object.keys(seed).filter((k) => seed[k] && locById.has(+k)).map((k) => [k, true])),
            hidden: new Set(),
            hideFound: false,
            sidebarClosed: window.innerWidth < MOBILE_BREAKPOINT,
            panelCollapsed: window.innerWidth < MOBILE_BREAKPOINT,
        };
    }

    function saveState() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            found: state.found,
            hidden: [...state.hidden],
            hideFound: state.hideFound,
            sidebarClosed: state.sidebarClosed,
            panelCollapsed: state.panelCollapsed,
        }));
    }

    const isFound = (id) => !!state.found[id];
    const foundIn = (catId) => locsByCat.get(catId).filter((l) => isFound(l.id)).length;

    // ---------- Helpers ----------
    const $ = (sel) => document.querySelector(sel);
    function el(tag, attrs = {}, ...kids) {
        const n = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs)) {
            if (k === 'class') n.className = v;
            else if (k === 'style') n.style.cssText = v;
            else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
            else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
        }
        kids.flat().forEach((c) => c != null && n.append(c));
        return n;
    }

    function glyph(cat) {
        const s = ATLAS.sprites[cat.glyph];
        const k = GLYPH_PX / (s.width);          // atlas px -> on-screen px
        const [aw, ah] = [480, 552];             // atlas sheet size
        return el('span', {
            class: 'glyph',
            'aria-hidden': 'true',
            style: `background-size:${aw * k}px ${ah * k}px;background-position:${-s.x * k}px ${-s.y * k}px`,
        });
    }

    let toastTimer;
    function toast(msg) {
        const t = $('#toast');
        t.textContent = msg;
        t.classList.add('is-on');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => t.classList.remove('is-on'), TOAST_MS);
    }

    // ---------- Map ----------
    const cfg = DATA.map;
    const map = new maplibregl.Map({
        container: 'map',
        style: {
            version: 8,
            sources: {
                tiles: {
                    type: 'raster',
                    tiles: [cfg.tiles],
                    tileSize: 256,
                    minzoom: cfg.minZoom,
                    maxzoom: cfg.maxZoom,
                    bounds: [-1.40625, 0, 0, 1.40619],   // the single z8 tile MapGenie serves
                },
            },
            layers: [
                { id: 'bg', type: 'background', paint: { 'background-color': '#070909' } },
                { id: 'tiles', type: 'raster', source: 'tiles' },
            ],
        },
        center: cfg.center,
        zoom: cfg.startZoom,
        minZoom: 10,
        maxZoom: 17,                       // 16–17 overzoom the z15 tiles
        maxBounds: [[-1.75, -0.35], [0.35, 1.75]],
        renderWorldCopies: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        attributionControl: { compact: true, customAttribution: 'Map &amp; data © <a href="https://mapgenie.io" target="_blank" rel="noopener">MapGenie</a>' },
    });
    window.laNoireMap = map;               // handy for poking at it from DevTools
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');

    function featureCollection() {
        return {
            type: 'FeatureCollection',
            features: DATA.locations.map((l) => ({
                type: 'Feature',
                id: l.id,
                geometry: { type: 'Point', coordinates: [l.lng, l.lat] },
                properties: {
                    id: l.id,
                    cat: l.cat,
                    icon: catById.get(l.cat).marker,
                    found: isFound(l.id),
                },
            })),
        };
    }

    function markerFilter() {
        const visible = allCatIds.filter((id) => !state.hidden.has(id));
        const f = ['all', ['in', ['get', 'cat'], ['literal', visible]]];
        if (state.hideFound) f.push(['!', ['get', 'found']]);
        return f;
    }

    function loadAtlasImages() {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                const c = document.createElement('canvas');
                c.width = img.width; c.height = img.height;
                const ctx = c.getContext('2d');
                ctx.drawImage(img, 0, 0);
                for (const [name, s] of Object.entries(ATLAS.sprites)) {
                    if (!name.startsWith('m.')) continue;
                    map.addImage(name, ctx.getImageData(s.x, s.y, s.width, s.height), { pixelRatio: s.pixelRatio });
                }
                resolve();
            };
            img.onerror = reject;
            img.src = ATLAS.png;
        });
    }

    map.on('load', async () => {
        await loadAtlasImages();
        map.addSource('locations', { type: 'geojson', data: featureCollection() });
        map.addLayer({
            id: 'markers',
            type: 'symbol',
            source: 'locations',
            filter: markerFilter(),
            layout: {
                'icon-image': ['get', 'icon'],
                'icon-anchor': 'bottom',
                'icon-size': MARKER_SIZE,
                'icon-allow-overlap': true,
                'icon-ignore-placement': true,
                'symbol-sort-key': ['case', ['get', 'found'], 0, 1],   // unfound pins drawn on top
            },
            paint: {
                'icon-opacity': ['case', ['get', 'found'], FOUND_MARKER_OPACITY, 1],
            },
        });

        map.on('click', 'markers', (e) => openPopup(e.features[0].properties.id));
        map.on('mouseenter', 'markers', () => { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', 'markers', () => { map.getCanvas().style.cursor = ''; });

        // Deep link: ?locationIds=123
        const deep = new URLSearchParams(location.search).get('locationIds');
        if (deep) focusLocation(+deep.split(',')[0], { animate: false });
    });

    function refreshMarkers() {
        const src = map.getSource('locations');
        if (src) src.setData(featureCollection());
        if (map.getLayer('markers')) map.setFilter('markers', markerFilter());
    }

    // ---------- Popup ----------
    const pinH = 44 * MARKER_SIZE;
    const popup = new maplibregl.Popup({
        className: 'mg-popup',
        maxWidth: 'none',
        focusAfterOpen: false,
        offset: {
            top: [0, 0], 'top-left': [0, 0], 'top-right': [0, 0],
            bottom: [0, -pinH - 4], 'bottom-left': [0, -pinH - 4], 'bottom-right': [0, -pinH - 4],
            left: [12, -pinH / 2], right: [-12, -pinH / 2],
        },
    });
    let popupId = null;
    popup.on('close', () => { popupId = null; });

    function renderMarkdown(src) {
        // Rewrite MapGenie cross-links (…?locationIds=123) into in-app jumps.
        const html = md.render(src || '');
        const wrap = el('div', { class: 'info__desc' });
        wrap.innerHTML = html;
        wrap.querySelectorAll('a').forEach((a) => {
            const m = /[?&]locationIds=(\d+)/.exec(a.getAttribute('href') || '');
            if (m && locById.has(+m[1])) {
                a.href = `?locationIds=${m[1]}`;
                a.addEventListener('click', (e) => { e.preventDefault(); focusLocation(+m[1]); });
            } else {
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
            }
        });
        return wrap;
    }

    // e.g. "L.A. Noire Gun Crazy gold film reel location"
    function guideQuery(loc, { wiki = false } = {}) {
        const cat = catById.get(loc.cat);
        if (wiki) return loc.title;                       // wiki search works best on the bare name
        return `L.A. Noire ${loc.title} ${GUIDE_SUFFIX[cat.title] || cat.title}`;
    }

    function guideLinks(loc) {
        return el('div', { class: 'info__guides' },
            el('span', { class: 'info__guides-label' }, 'Guide'),
            GUIDE_SITES.map((s) => el('a', {
                href: s.url.replace('{q}', encodeURIComponent(guideQuery(loc, s))),
                target: '_blank',
                rel: 'noopener noreferrer',
                title: `Search ${s.label} for "${guideQuery(loc, s)}"`,
            }, s.label)));
    }

    function popupContent(loc) {
        const cat = catById.get(loc.cat);
        const check = el('input', { type: 'checkbox', checked: isFound(loc.id) });
        check.addEventListener('change', () => setFound(loc.id, check.checked));

        return el('div', { class: 'info' },
            el('div', { class: 'info__cat' }, glyph(cat), cat.title),
            el('h2', { class: 'info__title' }, loc.title),
            loc.desc ? renderMarkdown(loc.desc) : null,
            loc.media.length ? el('div', { class: 'info__media' },
                loc.media.map((src) => el('img', { src, alt: loc.title, loading: 'lazy', onclick: () => lightbox(src) }))) : null,
            guideLinks(loc),
            el('div', { class: 'info__footer' },
                el('label', {}, check, 'Found'),
                el('button', { type: 'button', onclick: () => copyLink(loc.id) }, 'Copy link'),
            ),
        );
    }

    function openPopup(id) {
        const loc = locById.get(id);
        if (!loc) return;
        popupId = id;
        popup.setLngLat([loc.lng, loc.lat]).setDOMContent(popupContent(loc)).addTo(map);
        if (window.innerWidth < MOBILE_BREAKPOINT && !state.sidebarClosed) setSidebar(false);
        keepPopupOnScreen();
        // images change the popup's height once they load
        popup.getElement().querySelectorAll('img').forEach((img) => img.addEventListener('load', keepPopupOnScreen, { once: true }));
    }

    // Pan just enough that the whole popup sits inside the map view.
    function keepPopupOnScreen() {
        requestAnimationFrame(() => {
            const node = popup.getElement();
            if (!node || !popup.isOpen()) return;
            const r = node.getBoundingClientRect();
            const v = map.getContainer().getBoundingClientRect();
            const pad = POPUP_PADDING;
            let dx = 0, dy = 0;
            if (r.top < v.top + pad) dy = r.top - v.top - pad;
            else if (r.bottom > v.bottom - pad) dy = r.bottom - v.bottom + pad;
            if (r.left < v.left + pad) dx = r.left - v.left - pad;
            else if (r.right > v.right - pad) dx = r.right - v.right + pad;
            if (dx || dy) map.panBy([dx, dy], { duration: 300 });
        });
    }

    function focusLocation(id, { animate = true } = {}) {
        const loc = locById.get(id);
        if (!loc) return;
        if (state.hidden.has(loc.cat)) { state.hidden.delete(loc.cat); afterChange(); }
        const opts = { center: [loc.lng, loc.lat], zoom: Math.max(map.getZoom(), FOCUS_ZOOM) };
        if (animate) {
            map.once('moveend', () => openPopup(id));
            map.flyTo({ ...opts, duration: FLY_DURATION });
        } else {
            map.jumpTo(opts);
            openPopup(id);
        }
    }

    function copyLink(id) {
        const url = `${location.origin}${location.pathname}?locationIds=${id}`;
        (navigator.clipboard?.writeText(url) ?? Promise.reject())
            .then(() => toast('Link copied'))
            .catch(() => prompt('Copy this link:', url));
    }

    function lightbox(src) {
        const box = el('div', { class: 'lightbox', onclick: () => box.remove() }, el('img', { src, alt: '' }));
        document.body.append(box);
    }

    // ---------- Found / visibility ----------
    function setFound(id, on) {
        if (on) state.found[id] = true; else delete state.found[id];
        afterChange();
        toast(on ? 'Marked as found' : 'Marked as not found');
        if (on && state.hideFound && popupId === id) popup.remove();
    }

    function afterChange() {
        saveState();
        refreshMarkers();
        renderCategories();
        renderTracker();
        if ($('#search-input').value.trim()) runSearch();
    }

    // ---------- Sidebar ----------
    function renderCategories() {
        const root = $('#categories');
        root.replaceChildren(...DATA.groups.map((g) =>
            el('section', { class: 'group' },
                el('h3', { class: 'group__title' }, g.title),
                el('div', { class: 'group__grid' }, g.categories.map((cid) => {
                    const cat = catById.get(cid);
                    const total = locsByCat.get(cid).length;
                    const found = foundIn(cid);
                    const hidden = state.hidden.has(cid);
                    return el('button', {
                        type: 'button',
                        class: `cat${hidden ? ' is-hidden' : ''}${found === total ? ' is-complete' : ''}`,
                        'aria-pressed': String(!hidden),
                        title: `${cat.title}: ${found}/${total} found — click to ${hidden ? 'show' : 'hide'}`,
                        onclick: () => {
                            hidden ? state.hidden.delete(cid) : state.hidden.add(cid);
                            afterChange();
                        },
                    }, glyph(cat), el('span', { class: 'cat__name' }, cat.title),
                    el('span', { class: 'cat__count' }, found ? `${found}/${total}` : String(total)));
                })),
            )));
    }

    function setSidebar(open) {
        state.sidebarClosed = !open;
        document.body.classList.toggle('sidebar-closed', !open);
        $('#sidebar-toggle').setAttribute('aria-expanded', String(open));
        saveState();
        // keep the map canvas sized to its (animated) container
        setTimeout(() => map.resize(), 300);
    }

    $('#sidebar-toggle').addEventListener('click', () => setSidebar(state.sidebarClosed));
    $('#show-all').addEventListener('click', () => { state.hidden.clear(); afterChange(); });
    $('#hide-all').addEventListener('click', () => { allCatIds.forEach((id) => state.hidden.add(id)); afterChange(); popup.remove(); });

    // ---------- Search ----------
    const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const searchIndex = DATA.locations.map((l) => ({
        loc: l,
        title: norm(l.title),
        text: norm(`${l.desc} ${catById.get(l.cat).title}`),
    }));

    function runSearch() {
        const q = norm($('#search-input').value.trim());
        const list = $('#search-results');
        if (!q) { list.hidden = true; list.replaceChildren(); return; }
        const hits = searchIndex
            .map((s) => ({ ...s, score: s.title.startsWith(q) ? 0 : s.title.includes(q) ? 1 : s.text.includes(q) ? 2 : -1 }))
            .filter((s) => s.score >= 0)
            .sort((a, b) => a.score - b.score || a.title.localeCompare(b.title))
            .slice(0, MAX_SEARCH_RESULTS);
        list.hidden = false;
        if (!hits.length) {
            list.replaceChildren(el('li', { class: 'search-results__empty' }, 'No results'));
            return;
        }
        list.replaceChildren(...hits.map(({ loc }) => {
            const cat = catById.get(loc.cat);
            return el('li', {}, el('button', {
                type: 'button',
                class: isFound(loc.id) ? 'is-found' : '',
                onclick: () => focusLocation(loc.id),
            }, glyph(cat), el('span', {}, loc.title), el('small', {}, isFound(loc.id) ? '✓ ' + cat.title : cat.title)));
        }));
    }

    $('#search-input').addEventListener('input', runSearch);
    $('#search-form').addEventListener('submit', (e) => {
        e.preventDefault();
        runSearch();
        const first = $('#search-results button');
        if (first) first.click();
    });

    // ---------- Progress panel ----------
    function renderTracker() {
        const total = DATA.locations.length;
        const found = DATA.locations.filter((l) => isFound(l.id)).length;
        $('#total-count').textContent = `${found} / ${total}`;
        $('#total-bar').style.width = `${(found / total) * 100}%`;
        $('#hide-found').checked = state.hideFound;

        $('#tracker').replaceChildren(...DATA.groups.flatMap((g) => g.categories).map((cid) => {
            const cat = catById.get(cid);
            const n = locsByCat.get(cid).length;
            const f = foundIn(cid);
            return el('li', { class: f === n ? 'is-complete' : '' },
                glyph(cat),
                el('span', {}, cat.title),
                el('span', { class: 'tracker__count' }, `${f}/${n}`),
                el('span'),
                el('span', { class: 'tracker__bar' }, el('i', { style: `width:${(f / n) * 100}%` })));
        }));
    }

    function setPanel(collapsed) {
        state.panelCollapsed = collapsed;
        $('#progress-panel').classList.toggle('is-collapsed', collapsed);
        $('#progress-toggle').setAttribute('aria-expanded', String(!collapsed));
        saveState();
    }

    $('#progress-toggle').addEventListener('click', () => setPanel(!state.panelCollapsed));
    $('#hide-found').addEventListener('change', (e) => {
        state.hideFound = e.target.checked;
        afterChange();
        if (state.hideFound && popupId && isFound(popupId)) popup.remove();
    });

    // Export uses MapGenie's own shape ({ locations: { id: true } }) so files are interchangeable.
    $('#export-btn').addEventListener('click', () => {
        const blob = new Blob([JSON.stringify({ locations: state.found }, null, 1)], { type: 'application/json' });
        const a = el('a', { href: URL.createObjectURL(blob), download: `lanoire-progress-${new Date().toISOString().slice(0, 10)}.json` });
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });

    $('#import-input').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        try {
            const json = JSON.parse(await file.text());
            const src = json.locations || json.found || json;
            const next = Object.fromEntries(Object.keys(src).filter((k) => src[k] && locById.has(+k)).map((k) => [k, true]));
            if (!confirm(`Replace current progress with ${Object.keys(next).length} found locations from "${file.name}"?`)) return;
            state.found = next;
            afterChange();
            if (popupId) openPopup(popupId);
            toast('Progress imported');
        } catch (err) {
            alert(`Couldn't read that file: ${err.message}`);
        }
    });

    $('#reset-btn').addEventListener('click', () => {
        if (!confirm('Clear all found markers? Export first if you want a backup.')) return;
        state.found = {};
        afterChange();
        if (popupId) openPopup(popupId);
        toast('Progress cleared');
    });

    // ---------- Init ----------
    document.body.classList.toggle('sidebar-closed', state.sidebarClosed);
    $('#sidebar-toggle').setAttribute('aria-expanded', String(!state.sidebarClosed));
    setPanel(state.panelCollapsed);
    renderCategories();
    renderTracker();
    saveState();
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { document.querySelector('.lightbox')?.remove(); }
    });
})();
