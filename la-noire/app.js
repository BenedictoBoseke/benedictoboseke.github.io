(() => {
'use strict';

// ---------- Tweakables ----------
const STORAGE_KEY = 'lanoire-map:v1';            // don't rename: everyone's saved progress is under this key
const BACKUP_KEY = 'lockhart:backups';
const ONLINE_KEY = 'lockhart:online';
const SAVE_URL = 'https://vuln.clutchone.uk/lockhart/v1/save';      // online saves: the small service on the WYSE PC (project lockhart-saves)
const KEEP_BACKUPS = 12;          // how many earlier saves to keep
const LIVE_URL = 'https://benedictoboseke.github.io/la-noire/';
const PIN_W = 32;                 // pin width in px (height follows)
const SELECTED_SCALE = 1.35;      // how much bigger the selected pin is
const CLUSTER_MAX_ZOOM = 12;      // pins stop grouping above this zoom
const CLUSTER_RADIUS = 34;        // px: how close pins must be to group
const MAP_BRIGHTNESS = 0.8;       // 1 = original tiles, lower = darker
const ZOOM_OUT_EXTRA = 0;         // how far past "whole city fits" you can zoom out (0.5 = a bit further)
const ZOOM_IN_MAX = 16;           // closest zoom; the map images get very blurry past this, and every pin is already separate
const FOCUS_ZOOM = 14;            // zoom used when jumping to a location
const FLY_MS = 900;               // ms for the fly-to
const TOAST_MS = 5000;            // ms a message with Undo stays up
const MAX_RESULTS = 60;           // search results shown
const SHEET = { peek: 132, half: 0.52, top: 120 };  // phone sheet: lowest height in px, middle as a share of the screen, and px left free above it when fully open (clears the filter bar)
const PHONE = matchMedia('(max-width: 719px)');
const CALM = matchMedia('(prefers-reduced-motion: reduce)');
const TOUCH = matchMedia('(pointer: coarse)').matches;      // phones and tablets: lighter effects, see BEND_ON_TOUCH and MAX_SHARPNESS
const BEND_ON_TOUCH = false;      // only for the older CSS glass on phones (GLASS_IN_MAP = false): bend the edges there too. Costs smoothness
const GLASS_IN_MAP = true;        // phones and tablets: draw the glass on the graphics chip. false = the older CSS glass. Add ?glass=old to the address to compare
const MAX_SHARPNESS = 2;          // phones: pixels drawn per point. 3 = sharper map on newer phones, but over twice the work

const GUIDE_SITES = [
    { label: 'Google',  url: 'https://www.google.com/search?q={q}' },
    { label: 'YouTube', url: 'https://www.youtube.com/results?search_query={q}' },
    { label: 'Wiki',    url: 'https://lanoire.fandom.com/wiki/Special:Search?query={q}', wiki: true },
];
const GUIDE_SUFFIX = {
    'Gold Film Reel': 'gold film reel location', 'Golden Record': 'golden record location', 'Landmark': 'landmark location',
    'Newspaper': 'newspaper location', 'Novel': 'novel location', 'Police Badge': 'police badge location',
    'Vehicle': 'hidden vehicle location', 'Story Case': 'case walkthrough', 'Street Crime': 'street crime walkthrough', 'Clue': 'clue location',
};
// Plural names for list headings
const PLURAL = {
    'Point of Interest': 'Points of interest', 'Police Station': 'Police stations', 'Gold Film Reel': 'Gold film reels',
    'Golden Record': 'Golden records', 'Landmark': 'Landmarks', 'Newspaper': 'Newspapers', 'Novel': 'Novels',
    'Police Badge': 'Police badges', 'Vehicle': 'Vehicles', 'Story Case': 'Story cases', 'Street Crime': 'Street crimes',
    'Character': 'Characters', 'Clue': 'Clues',
};

// One colour per category: map pins, list icons, rings and thumbnail dots all use it.
const COLORS = {
    'Point of Interest': '#c9d1da', 'Police Station': '#4c8dff',
    'Gold Film Reel': '#ffd52e', 'Golden Record': '#ff8a3d', 'Landmark': '#2fd17c', 'Newspaper': '#d8b48c',
    'Novel': '#b07bff', 'Police Badge': '#2fd0ea', 'Vehicle': '#ff5a5a',
    'Story Case': '#ff6fc0', 'Street Crime': '#b5ea3a', 'Character': '#a8f5dc', 'Clue': '#8fa2ff',
};
const colorOf = (cat) => COLORS[cat.title] || '#ffffff';

// Colored glass (switch in the menu). [top left, bottom right] for each filter in the top bar.
// Inside a category or location the first colour is that category's own, from COLORS above.
const COLORED_GLASS = true;       // is it on for first-time visitors?
const GLASS_COLORS = {
    'All': ['#ff9a3d', '#2b6cb0'], 'Locations': ['#2fd0ea', '#3a6cf0'], 'Collectibles': ['#ffd52e', '#2fae6b'],
    'Cases': ['#ff6fc0', '#7a4bd6'], 'Other': ['#a8f5dc', '#8a7dff'],
};
const GLASS_SECOND = '#2b6cb0';   // bottom right colour inside a category

// Liquid glass: the top bar and the list panel
const GLASS = {
    rim: 15,            // px: width of the curved edge that bends the map
    bend: 44,           // how far the rim bends what's behind it (0 = flat glass)
    fringe: 5,          // colour split at the rim, like a prism (0 = none)
    blur: 1.6,          // frosting; higher = milkier, less see-through
    panelBlur: 11,      // px: frosting of the list panel. Lower = clearer glass, but the text gets harder to read
    panelRim: 20,       // px: curved edge of the panel (at most --r-panel)
    panelBend: 64,      // how far that edge bends the map
    panelFill: .13,     // glow under the cursor inside the panel (kept low, it sits behind text)
    panelReach: 280,    // px: how far that glow spreads
    // Liquid light: follows the cursor or finger
    fillReach: 170,     // px: how far the glow reaches inside the glass
    fillLight: .28,     // glow brightness (0 to 1)
    rimReach: 260,      // px: how far away the light starts to catch the edge
    rimLight: 1,        // edge brightness (0 to 1)
    rimRest: .42,       // edge brightness with no light nearby
    rimColor: .75,      // colored glass: how much colour the edge light takes (0 = white)
    fillColor: .6,      // colored glass: how much colour the glow takes
    chase: 130,         // how eagerly the light follows the cursor; lower = heavier, lags more
    chaseDamp: 15,      // lower = the light swings past the cursor before settling
    rise: 16,           // how fast the edge lights up (per second)
    drain: 3.6,         // how fast it fades after the light moves on; lower = longer trail
    flow: 1100,         // how quickly light spreads along the edge
    flex: 3,            // px the glass leans toward the light (0 = rigid)
    flexReach: 80,      // px: how near the light must be to pull on the glass
    flexSpring: 190,    // higher = firmer gel
    flexDamp: 11,       // lower = more wobble
    lensRim: 17,        // the same, for the sliding selection lens
    lensBend: 14,       // keep below lensRim, or letters under the edge break up
    lensFringe: 0,      // keep at 0: letters under the lens break into rainbow specks otherwise
    lift: 0.16,         // how much the lens grows while it moves
    stretch: 0.22,      // most it can stretch at speed
    stiffness: 330,     // higher = faster slide
    damping: 25,        // lower = more wobble at the end
};

// ---------- Data ----------
const DATA = window.MAP_DATA, ATLAS = window.ATLAS;
const md = window.markdownit({ html: false });
const locById = new Map(DATA.locations.map((l) => [l.id, l]));
const catById = new Map(Object.values(DATA.categories).map((c) => [c.id, c]));
const groupById = new Map(DATA.groups.map((g) => [g.id, g]));
const locsByCat = new Map([...catById.keys()].map((id) => [id, []]));
DATA.locations.forEach((l) => locsByCat.get(l.cat).push(l));
const PHOTOS = window.PHOTOS || {};      // id -> picture from the L.A. Noire Wiki (made by photos.py)
const plural = (cat) => PLURAL[cat.title] || cat.title;

// ---------- State ----------
const stored = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };      // null = nothing there, damaged or blocked
const toFound = (ids) => Object.fromEntries(ids.filter((id) => locById.has(+id)).map((id) => [id, true]));
let backups = stored(BACKUP_KEY) || [];                     // newest first: { at, why, ids }
const hadState = !!stored(STORAGE_KEY)?.found;
const state = (() => {
    const s = stored(STORAGE_KEY);
    const seed = window.PROGRESS_SEED?.locations || {};
    return {
        found: s?.found || (backups[0] && toFound(backups[0].ids)) || Object.fromEntries(Object.keys(seed).filter((k) => seed[k] && locById.has(+k)).map((k) => [k, true])),
        hidden: new Set(s?.hidden || []),
        hideFound: !!s?.hideFound,
        group: groupById.has(s?.group) ? s.group : 0,      // 0 = All
        closed: !!s?.closed,
        tint: s?.tint ?? COLORED_GLASS,
        savedAt: s?.savedAt || 0,                          // when progress last changed
        day: s?.day || '',                                 // last day an automatic earlier save was made
    };
})();
let onlineState = 'new';                                    // new, busy, ok, wait (can't reach the server)
let saveFailed = false;
const save = () => {
    let failed = false;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, hidden: [...state.hidden] })); } catch { failed = true; }
    if (failed && !saveFailed) toast("This browser isn't saving. Export a copy from the menu");
    saveFailed = failed; renderSaved();
};
const isFound = (id) => !!state.found[id];
const countFound = (list) => list.reduce((n, l) => n + isFound(l.id), 0);

// View stack: home > category > detail
let stack = [{ name: 'home', scroll: 0 }];
let query = '';
const view = () => stack[stack.length - 1];

// ---------- Helpers ----------
const $ = (s) => document.querySelector(s);
function el(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (k === 'class') n.className = v;
        else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
        else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...kids.flat().filter((c) => c != null && c !== false));
    return n;
}
const NS = 'http://www.w3.org/2000/svg';
function icon(name, size = 20) {
    const s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use');
    s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true');
    u.setAttribute('href', `#i-${name}`); s.append(u);
    return s;
}
function ring(size, share, color) {
    const s = document.createElementNS(NS, 'svg'), r = size / 2 - 2, len = 2 * Math.PI * r;
    s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true');
    s.setAttribute('class', `ring${share ? '' : ' is-zero'}`);
    for (const c of ['bg', 'fg']) {
        const o = document.createElementNS(NS, 'circle');
        o.setAttribute('class', c); o.setAttribute('cx', size / 2); o.setAttribute('cy', size / 2); o.setAttribute('r', r);
        if (c === 'fg') { o.setAttribute('stroke-dasharray', len); o.setAttribute('stroke-dashoffset', len * (1 - share)); if (color) o.style.stroke = color; }
        s.append(o);
    }
    return s;
}
const SHEET_W = 480;               // icon sheet width in px
document.head.append(el('style', {}, `.glyph{-webkit-mask-image:url("${ATLAS.png}");mask-image:url("${ATLAS.png}")}`));
function glyph(cat, px = 20) {
    const s = ATLAS.sprites[cat.glyph], k = px / s.width;
    const n = el('span', { class: 'glyph', 'aria-hidden': 'true' });
    const size = `${SHEET_W * k}px auto`, at = `${-s.x * k}px ${-s.y * k}px`;
    n.style.cssText = `width:${px}px;height:${px}px;color:${colorOf(cat)};-webkit-mask-size:${size};mask-size:${size};-webkit-mask-position:${at};mask-position:${at}`;
    return n;
}
const roundBtn = (name, label, onclick, cls = '') => el('button', { type: 'button', class: `round ${cls}`, 'aria-label': label, title: label, onclick }, icon(name));

// One-line hint under a title: the "Location:" part of the notes when there is one
const plain = (s) => s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_\\]/g, '').replace(/\s+/g, ' ').trim();
function hint(loc) {
    const m = /\*\*Location:?\*\*:?\s*([^\n]+(?:\n(?!\s*\n|\*\*)[^\n]+)*)/.exec(loc.desc || '');
    return plain(m ? m[1] : (loc.desc || ''));
}

// ---------- Thumbnails: the photo if there is one, otherwise the street around the pin ----------
const TZ = 15, TILE = 128, BOX = 60;     // tile zoom, tile size on screen, thumb size (match --thumb)
function thumb(loc) {
    const src = PHOTOS[loc.id] ? `img/${loc.id}-s.webp` : loc.media[0];
    if (!src) return streetThumb(loc);
    const box = el('span', { class: 'thumb thumb--photo' }, el('img', { src, alt: '', loading: 'lazy', decoding: 'async', onerror: () => box.replaceWith(streetThumb(loc)) }));
    return box;
}
function streetThumb(loc) {
    const n = 2 ** TZ, rad = loc.lat * Math.PI / 180;
    const fx = (loc.lng + 180) / 360 * n, fy = (1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2 * n;
    const x = Math.floor(fx), y = Math.floor(fy);
    const px = (fx - x) * TILE, py = (fy - y) * TILE;
    const clamp = (v) => Math.max(0, Math.min(TILE - BOX, v - BOX / 2));
    const ox = clamp(px), oy = clamp(py);
    const img = el('img', { src: DATA.map.tiles.replace('{z}', TZ).replace('{x}', x).replace('{y}', y), alt: '', loading: 'lazy', width: TILE, height: TILE });
    img.style.cssText = `left:${-ox}px;top:${-oy}px`;
    const dot = el('i'); dot.style.cssText = `left:${px - ox}px;top:${py - oy}px;background:${colorOf(catById.get(loc.cat))}`;
    return el('span', { class: 'thumb' }, img, dot);
}

// ---------- City map: where in Los Angeles this is ----------
const CITY = { west: -1.046, east: -.366, south: .445, north: .955, zoom: 10 };      // the part of the map shown, in map degrees
const worldX = (lng) => (lng + 180) / 360, worldY = (lat) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2;
const cityBox = { x: worldX(CITY.west), y: worldY(CITY.north), w: worldX(CITY.east) - worldX(CITY.west), h: worldY(CITY.south) - worldY(CITY.north) };
const inCity = (l) => ({ x: (worldX(l.lng) - cityBox.x) / cityBox.w * 100, y: (worldY(l.lat) - cityBox.y) / cityBox.h * 100 });      // in %
const landmarks = DATA.locations.filter((l) => catById.get(l.cat).title === 'Landmark');
function cityMap(loc, tall) {
    const cat = catById.get(loc.cat), at = inCity(loc), n = 2 ** CITY.zoom, put = (node, p) => { node.style.left = `${p.x}%`; node.style.top = `${p.y}%`; return node; };
    const inner = el('span', { class: 'city__in' });
    for (let x = Math.floor(cityBox.x * n); x < (cityBox.x + cityBox.w) * n; x++) for (let y = Math.floor(cityBox.y * n); y < (cityBox.y + cityBox.h) * n; y++) {
        const t = put(el('img', { src: DATA.map.tiles.replace('{z}', CITY.zoom).replace('{x}', x).replace('{y}', y), alt: '' }), { x: (x / n - cityBox.x) / cityBox.w * 100, y: (y / n - cityBox.y) / cityBox.h * 100 });
        t.style.width = `${100 / n / cityBox.w + .15}%`; t.style.height = `${100 / n / cityBox.h + .15}%`;      // .15 % overlap hides seams
        inner.append(t);
    }
    for (const l of locsByCat.get(loc.cat)) if (l !== loc) { const d = put(el('i', { class: isFound(l.id) ? 'is-found' : '' }), inCity(l)); d.style.background = colorOf(cat); inner.append(d); }
    const icon = glyph(cat, 17), pin = put(el('span', { class: 'city__pin' }, icon), at);
    icon.style.color = '#000'; pin.style.background = colorOf(cat); inner.append(pin);
    const near = landmarks.filter((l) => l !== loc).reduce((a, b) => (Math.hypot(b.lng - loc.lng, b.lat - loc.lat) < Math.hypot(a.lng - loc.lng, a.lat - loc.lat) ? b : a));
    const box = el('button', { type: 'button', 'aria-label': `Where it is in the city. Closest landmark: ${near.title}. Zoom the map out or back in`, title: 'Zoom the map out or back in',
        onclick: () => { const out = Math.max(11.3, map.getMinZoom()); flyTo(loc, map.getZoom() > out + .5 ? out : FOCUS_ZOOM); } }, inner, el('span', { class: 'city__near' }, `Closest landmark: ${near.title}`));
    // the short version shows two thirds of the height, slid so the pin is as central as possible
    const shift = tall ? 0 : Math.max(0, Math.min(100 / 3, at.y - 100 / 3)), seen = tall ? at.y : (at.y - shift) * 1.5;
    inner.style.top = `${-shift * (tall ? 1 : 1.5)}%`;
    box.className = `city${tall ? ' is-tall' : ''}${seen > 68 ? ' pin-low' : ''}`;
    return box;
}

// ---------- Toast (tap or swipe closes it) ----------
let toastTimer;
function toast(msg, undo, label = 'Undo') {
    const t = $('#toast');
    t.style.transform = '';
    t.replaceChildren(el('span', {}, msg), ...(undo ? [el('button', { type: 'button', onclick: () => { closeToast(); undo(); } }, label)] : []));
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(closeToast, TOAST_MS);
}
function closeToast() { clearTimeout(toastTimer); $('#toast').classList.remove('is-on'); $('#toast').style.transform = ''; }
{
    const t = $('#toast'); let x0 = null, moved = 0;
    t.addEventListener('pointerdown', (e) => { x0 = e.clientX; moved = 0; });
    window.addEventListener('pointermove', (e) => { if (x0 === null) return; moved = e.clientX - x0; if (Math.abs(moved) > 6) t.style.transform = `translate(calc(-50% + ${moved}px), 0)`; });
    window.addEventListener('pointerup', () => { if (x0 === null) return; x0 = null; if (Math.abs(moved) > 40) closeToast(); else t.style.transform = ''; });
    window.addEventListener('pointercancel', () => { x0 = null; t.style.transform = ''; });
    t.addEventListener('click', (e) => { if (Math.abs(moved) > 6) { e.stopPropagation(); e.preventDefault(); return; } if (!e.target.closest('button')) closeToast(); }, true);
}

// ---------- Which locations are in play ----------
const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const index = DATA.locations.map((loc) => ({ loc, title: norm(loc.title), text: norm(`${plain(loc.desc || '')} ${catById.get(loc.cat).title}`) }));
function searchHits() {
    const q = norm(query.trim());
    return index.map((s) => ({ ...s, score: s.title.startsWith(q) ? 0 : s.title.includes(q) ? 1 : s.text.includes(q) ? 2 : -1 }))
        .filter((s) => s.score >= 0 && !(state.hideFound && isFound(s.loc.id)))
        .sort((a, b) => a.score - b.score || a.title.localeCompare(b.title)).map((s) => s.loc);
}
const groupCats = () => (state.group ? groupById.get(state.group).categories : [...catById.keys()]);
function shownOnMap() {
    const cat = stack.find((v) => v.name === 'cat');
    let list;
    if (cat) list = locsByCat.get(cat.cat);                       // an open category shows only its own pins
    else if (query.trim()) list = searchHits();
    else { const ok = new Set(groupCats().filter((c) => !state.hidden.has(c))); list = DATA.locations.filter((l) => ok.has(l.cat)); }
    return state.hideFound ? list.filter((l) => !isFound(l.id)) : list;
}

// ---------- Map ----------
const cfg = DATA.map;
const map = new maplibregl.Map({
    container: 'map',
    style: {
        version: 8,
        sources: { tiles: { type: 'raster', tiles: [cfg.tiles], tileSize: 256, minzoom: cfg.minZoom, maxzoom: cfg.maxZoom, bounds: [-1.406, 0.001, -0.001, 1.405] } },
        layers: [
            { id: 'bg', type: 'background', paint: { 'background-color': '#000000' } },
            { id: 'tiles', type: 'raster', source: 'tiles', paint: { 'raster-saturation': -1, 'raster-brightness-max': MAP_BRIGHTNESS } },
        ],
    },
    center: cfg.center, zoom: PHONE.matches ? 11.5 : 12.6, minZoom: 8, maxZoom: ZOOM_IN_MAX,      // minZoom is replaced by limitZoom() below
    maxBounds: [[-2.4, -0.9], [0.9, 2.2]], renderWorldCopies: false,
    ...(TOUCH && { pixelRatio: Math.min(devicePixelRatio || 1, MAX_SHARPNESS) }),
    dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: false,
});
map.touchZoomRotate.disableRotation();
map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: 'Map and data © <a href="https://mapgenie.io" target="_blank" rel="noopener">MapGenie</a>' }), 'bottom-right');

// Pins are drawn here, so colours and size are easy to change
const RATIO = 3, PIN_H = Math.round(PIN_W * 1.25);
let sheetImg;
function drawPin({ fill, edge, ink, cat, number, tick, scale = 1 }) {
    const w = Math.round((PIN_W + 4) * scale * RATIO), h = Math.round((PIN_H + 4) * scale * RATIO);
    const c = el('canvas', { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true });
    x.scale(scale * RATIO, scale * RATIO); x.translate(2, 2);
    const r = PIN_W / 2 - 1, cx = PIN_W / 2, cy = r + 1;
    x.beginPath(); x.arc(cx, cy, r, Math.PI * 0.82, Math.PI * 0.18);
    x.quadraticCurveTo(cx + r * 0.45, cy + r * 1.05, cx, PIN_H - 1);
    x.quadraticCurveTo(cx - r * 0.45, cy + r * 1.05, cx + Math.cos(Math.PI * 0.82) * r, cy + Math.sin(Math.PI * 0.82) * r);
    x.closePath(); x.fillStyle = fill; x.fill();
    x.lineWidth = 1.5; x.strokeStyle = edge; x.stroke();
    if (cat) {
        const s = ATLAS.sprites[cat.glyph], g = PIN_W * 0.56, t = el('canvas', { width: s.width, height: s.height }), tx = t.getContext('2d');
        tx.drawImage(sheetImg, s.x, s.y, s.width, s.height, 0, 0, s.width, s.height);
        tx.globalCompositeOperation = 'source-in'; tx.fillStyle = ink; tx.fillRect(0, 0, s.width, s.height);
        x.drawImage(t, cx - g / 2, cy - g / 2, g, g);
    } else {
        x.beginPath(); x.arc(cx, cy, r * 0.74, 0, 7); x.fillStyle = ink; x.fill();
        x.fillStyle = x.strokeStyle = fill;
        if (tick) { x.lineWidth = 2.2; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(cx - 5, cy); x.lineTo(cx - 1.5, cy + 3.8); x.lineTo(cx + 5, cy - 3.6); x.stroke(); }
        else { x.font = `600 ${number > 99 ? 10.5 : 12.5}px Figtree, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(number, cx, cy + 0.8); }
    }
    return x.getImageData(0, 0, w, h);
}
const mix = (hex, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');   // k: 0 = black, 1 = same colour
// Pin names: todo:<category>, done:<category>, sel:<category>, group:<left to find>:<category, or 0 when mixed>
function pinLook(id) {
    const [kind, v, only] = id.split(':');
    if (kind === 'group') {
        const c = +only ? colorOf(catById.get(+only)) : '#ffffff';
        return +v ? { fill: c, edge: '#000000', ink: '#000000', number: +v } : { fill: '#202020', edge: mix(c, .6), ink: mix(c, .75), tick: true };
    }
    const cat = catById.get(+v), c = colorOf(cat);
    if (kind === 'done') return { fill: mix(c, .16), edge: mix(c, .55), ink: mix(c, .75), cat };       // found: dark, colour only hinted
    if (kind === 'sel') return { fill: '#ffffff', edge: '#000000', ink: '#000000', cat, scale: SELECTED_SCALE };   // open: big and white
    return { fill: c, edge: '#000000', ink: '#000000', cat };
}
map.on('styleimagemissing', ({ id }) => {
    if (sheetImg && !map.hasImage(id)) map.addImage(id, drawPin(pinLook(id)), { pixelRatio: RATIO });
});
const point = (l) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [l.lng, l.lat] }, properties: { id: l.id, cat: l.cat, found: isFound(l.id) } });
const selectedId = () => (view().name === 'detail' ? view().id : null);
function refreshPins() {
    $('#note').hidden = !(view().name === 'home' && !query.trim() && !shownOnMap().length);
    const src = map.getSource('pins');
    if (!src) return;
    const sel = selectedId();
    src.setData({ type: 'FeatureCollection', features: shownOnMap().filter((l) => l.id !== sel).map(point) });
    map.getSource('sel').setData({ type: 'FeatureCollection', features: sel ? [point(locById.get(sel))] : [] });
}
// 'style.load', not 'load': 'load' waits for every street tile, so one stuck tile would mean no pins at all
map.on('style.load', async () => {
    sheetImg = new Image(); sheetImg.src = ATLAS.png;
    await sheetImg.decode();
    // Group numbers use the web font. If it arrives late, redraw them instead of holding up the pins.
    document.fonts.load('600 12px Figtree').then(() => map.listImages().filter((id) => id.startsWith('group:'))
        .forEach((id) => map.updateImage(id, drawPin(pinLook(id))))).catch(() => {});
    map.addSource('pins', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: CLUSTER_RADIUS, clusterMaxZoom: CLUSTER_MAX_ZOOM,
        clusterProperties: { left: ['+', ['case', ['get', 'found'], 0, 1]], lo: ['min', ['get', 'cat']], hi: ['max', ['get', 'cat']] } });       // number on a group = still to find
    map.addSource('sel', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    const layout = { 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-ignore-placement': true };
    map.addLayer({ id: 'pins', type: 'symbol', source: 'pins', layout: { ...layout,
        'icon-image': ['case', ['has', 'point_count'], ['concat', 'group:', ['get', 'left'], ':', ['case', ['==', ['get', 'lo'], ['get', 'hi']], ['get', 'lo'], 0]], ['concat', ['case', ['get', 'found'], 'done:', 'todo:'], ['get', 'cat']]],
        'symbol-sort-key': ['case', ['boolean', ['get', 'found'], false], 0, 1] } });
    map.addLayer({ id: 'sel', type: 'symbol', source: 'sel', layout: { ...layout, 'icon-image': ['concat', 'sel:', ['get', 'cat']] } });
    if (WANT_GL) map.addLayer(glassLayer);                  // last, so it sees the finished map with its pins
    map.on('click', 'pins', async (e) => {
        const p = e.features[0].properties, at = e.features[0].geometry.coordinates;
        if (p.cluster_id == null) return openDetail(p.id, { fromMap: true });
        const z = await map.getSource('pins').getClusterExpansionZoom(p.cluster_id);
        map.easeTo({ center: at, zoom: Math.min(z + 0.3, 15), padding: pad(), duration: 500 });
    });
    map.on('mouseenter', 'pins', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'pins', () => { map.getCanvas().style.cursor = ''; });
    refreshPins();
    const credit = $('.maplibregl-ctrl-attrib');                 // start as just the (i) button
    credit.classList.remove('maplibregl-compact-show'); credit.removeAttribute('open');
    const deep = +(new URLSearchParams(location.search).get('locationIds') || '').split(',')[0];
    if (locById.has(deep)) openDetail(deep);
    document.body.dataset.ready = '1';
});

// Space covered by the panel, so "centred" means centred in what you can see
function pad() {
    const none = { top: 0, right: 0, bottom: 0, left: 0 };
    if (PHONE.matches) return { ...none, top: 112, bottom: Math.min(sheetPx(snap), innerHeight * SHEET.half) };
    return state.closed ? none : { ...none, left: 408 };
}
function flyTo(loc, zoom = Math.max(map.getZoom(), FOCUS_ZOOM)) {
    map.flyTo({ center: [loc.lng, loc.lat], zoom, padding: pad(), duration: CALM.matches ? 0 : FLY_MS });
}
// Space kept free around the pins when the whole city is shown, in px
function cityMargins(p = pad()) {
    return PHONE.matches ? { top: p.top + 46, right: 70, bottom: p.bottom + 20, left: 30 } : { top: p.top + 68, right: 96, bottom: p.bottom + 48, left: p.left + 48 };
}
function fitWhole() {
    const b = new maplibregl.LngLatBounds();
    shownOnMap().forEach((l) => b.extend([l.lng, l.lat]));
    if (b.isEmpty()) return;
    const margins = cityMargins();
    map.easeTo({ padding: { top: 0, right: 0, bottom: 0, left: 0 }, duration: 0 });
    map.fitBounds(b, { padding: margins, maxZoom: 15, duration: CALM.matches ? 0 : 700 });
}
$('#note').onclick = () => { groupCats().forEach((c) => state.hidden.delete(c)); state.hideFound = false; changed(); };
// Zoom-out limit: the whole city just fits the free part of the window. Recalculated when the window changes size.
const span = (f, k) => { const v = DATA.locations.map((l) => f(l[k])); return Math.max(...v) - Math.min(...v); };
const cityW = span(worldX, 'lng'), cityH = span(worldY, 'lat');
function limitZoom() {
    const m = cityMargins(PHONE.matches ? { top: 112, bottom: innerHeight * SHEET.half } : { top: 0, bottom: 0, left: 408 });      // always counted with the list open, so hiding it doesn't move the map
    const w = innerWidth - m.left - m.right, h = innerHeight - m.top - m.bottom;
    const z = Math.log2(Math.min(Math.max(w, 80) / cityW, Math.max(h, 80) / cityH) / 512) - ZOOM_OUT_EXTRA;
    map.setMinZoom(Math.max(6, Math.min(z - .01, FOCUS_ZOOM - 1)));
    markLimits();
}
function markLimits() {                                      // fade + and − when they can't go further
    for (const [id, off] of [['#zout', map.getZoom() <= map.getMinZoom() + .01], ['#zin', map.getZoom() >= map.getMaxZoom() - .01]])
        if ($(id).getAttribute('aria-disabled') !== String(off)) $(id).setAttribute('aria-disabled', String(off));
}
map.on('resize', limitZoom);
map.on('zoom', markLimits);
limitZoom();
$('#whole').onclick = fitWhole;
$('#zin').onclick = () => map.zoomIn();
$('#zout').onclick = () => map.zoomOut();

// ---------- Found ----------
function setFound(id, on, { quiet = false } = {}) {
    const today = new Date().toDateString();
    if (state.day !== today) { state.day = today; keep('Start of the day'); navigator.storage?.persist?.().catch(() => {}); }      // persist: asks the browser not to clear this site by itself
    if (on) state.found[id] = true; else delete state.found[id];
    changed();
    document.querySelectorAll(`[data-loc="${id}"]`).forEach((row) => {
        row.classList.toggle('is-found', on);
        row.querySelector('.tick').setAttribute('aria-pressed', String(on));
        if (on && state.hideFound) { row.classList.add('is-leaving'); setTimeout(() => { if (row.classList.contains('is-leaving')) row.hidden = true; }, 230); }
        else { row.hidden = false; row.classList.remove('is-leaving'); }
    });
    if (!quiet) toast(on ? 'Marked as found' : 'Marked as not found', () => setFound(id, !on, { quiet: true }));
}
function changed() { state.savedAt = Date.now(); save(); redraw(); syncSoon(); }
function redraw() { refreshPins(); renderTotal(); renderPills(); renderHead(); if (view().name === 'home' && !query.trim()) renderBody({ keep: true }); if (view().name === 'detail') renderFoot(); }
function replaceProgress(next, msg, why) {
    const before = state.found;
    keep(why);
    state.found = next; changed(); renderBody({ keep: true });
    toast(msg, () => { state.found = before; changed(); renderBody({ keep: true }); });
}

// ---------- Keeping progress safe ----------
// All of this happens by itself. After every change:
// 1. this browser's storage is updated at once (save, above),
// 2. the online copy follows a moment later (syncOnline). No connection? It catches up later.
// Linked devices share one online copy. Changes made on both sides are combined, so no find gets lost.
// Earlier saves: a copy each day, and before anything that replaces your progress.
const samePlaces = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const foundIds = () => Object.keys(state.found).map(Number).sort((a, b) => a - b);
const seedIds = Object.keys(window.PROGRESS_SEED?.locations || {}).map(Number).filter((id) => locById.has(id) && window.PROGRESS_SEED.locations[id]).sort((a, b) => a - b);
function keep(why) {
    const ids = foundIds(); backups = stored(BACKUP_KEY) || backups;
    if (!ids.length || (backups[0] && samePlaces(backups[0].ids, ids))) return;
    backups = [{ at: Date.now(), why, ids }, ...backups].slice(0, KEEP_BACKUPS);
    try { localStorage.setItem(BACKUP_KEY, JSON.stringify(backups)); } catch { /* save() reports it */ }
}
function follow(s) {                                        // another tab saved something newer
    Object.assign(state, { found: s.found, savedAt: s.savedAt || 0, day: s.day || '' });
    redraw(); if (view().name !== 'home') renderBody({ keep: true });
}
addEventListener('storage', (e) => {
    if (e.key === BACKUP_KEY) backups = stored(BACKUP_KEY) || backups;
    if (e.key === ONLINE_KEY) renderSaved();
    const s = e.key === STORAGE_KEY && stored(STORAGE_KEY);
    if (s?.found) follow(s);
});

// What this browser knows about its online copy: { key, rev, base, off, drop }
// key: the random code it is stored under. rev, base: version number and finds when both sides last agreed.
// off: switched off in the menu. drop: an online copy that still has to be deleted.
const online = () => stored(ONLINE_KEY) || {};
function setOnline(m) { try { localStorage.setItem(ONLINE_KEY, JSON.stringify(m)); return true; } catch { return false; } }
const newKey = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sync = { timer: 0, busy: false, again: false, fails: 0, at: 0 };
function setOnlineState(s) { onlineState = s; renderSaved(); }
function syncSoon(ms = 1200) { clearTimeout(sync.timer); if (!online().off) setOnlineState('busy'); sync.timer = setTimeout(syncOnline, ms); }
async function syncOnline() {
    clearTimeout(sync.timer); sync.timer = 0;
    if (sync.busy) { sync.again = true; return; }
    sync.busy = true;
    try {
        // one tab at a time, so two tabs can't answer each other
        await (navigator.locks ? navigator.locks.request('lockhart-online', syncNow) : syncNow());
        sync.fails = 0; sync.at = Date.now(); setOnlineState(online().key ? 'ok' : 'new');
    } catch {                                               // no connection, or the server is off: try again, less and less often
        setOnlineState('wait'); clearTimeout(sync.timer); sync.timer = setTimeout(syncOnline, Math.min(300000, 5000 * 2 ** sync.fails++));
    } finally { sync.busy = false; if (sync.again) { sync.again = false; syncSoon(300); } }
}
async function askServer(method, key, body) {
    const r = await fetch(SAVE_URL, { method, credentials: 'omit', keepalive: true, signal: AbortSignal.timeout(15000), headers: { Authorization: `Bearer ${key}`, ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });      // keepalive: finishes even if the page is closed
    const got = r.status === 204 ? null : await r.json();
    if (method === 'DELETE' ? r.status === 204 : method === 'PUT' ? r.status === 409 || r.ok : r.ok || got.error === 'no save') return { status: r.status, got };
    throw new Error(`save server says ${r.status}`);
}
async function syncNow(create) {
    const newest = stored(STORAGE_KEY); if (newest?.found && newest.savedAt !== state.savedAt) follow(newest);
    let m = online();
    if (m.drop) { await askServer('DELETE', m.drop); m = { off: online().off }; setOnline(m); }
    if (m.off || saveFailed) return;
    if (!m.key) {
        if (create !== true && !state.savedAt && samePlaces(foundIds(), seedIds)) return;      // just looking around: nothing to keep yet
        m = { key: newKey(), rev: 0, base: [] }; if (!setOnline(m)) return;
    }
    let agreed = false;
    for (let i = 0; i < 8; i++) {
        const ids = foundIds(), send = !m.rev || !samePlaces(ids, m.base);
        if (!send && agreed) return;
        const { status, got } = send ? await askServer('PUT', m.key, { base: m.rev, found: ids }) : await askServer('GET', m.key);
        if (online().key !== m.key) return;                 // linked to another copy or switched off in the meantime
        if (status === 200 && send) m = { ...m, rev: got.rev, base: ids };
        else if (status === 404) { m = { ...m, rev: 0, base: [] }; continue; }      // the server lost it: put it back
        else if (got.rev !== m.rev || !samePlaces(got.found, m.base)) m = combine(m, got);
        agreed = true; setOnline(m);
    }
    syncSoon(3000);
}
function combine(m, got) {                                  // their changes and ours since both sides last agreed
    const before = foundIds(), here = new Set(before), base = new Set(m.base), there = got.found.filter((id) => locById.has(id));
    const next = toFound([...there.filter((id) => here.has(id) || !base.has(id)), ...before.filter((id) => !base.has(id))]);
    if (before.some((id) => !next[id])) keep('Before a change from another device');
    state.found = next;
    if (!samePlaces(before, foundIds())) { state.savedAt = Date.now(); save(); redraw(); if (view().name !== 'home') renderBody({ keep: true }); toast(`Updated from your other device: ${foundIds().length} found`); }
    return { ...m, rev: got.rev, base: there };
}
document.addEventListener('visibilitychange', () => { if (document.hidden ? sync.timer : Date.now() - sync.at > 3000) syncOnline(); });      // leaving: finish what's waiting. Coming back: look for news
addEventListener('online', () => syncOnline());

// Linking: the other device gets the key through a link or QR code
async function linkUrl() { if (!online().key) await syncNow(true); return `${LIVE_URL}#sync=${online().key}`; }
function linkDevice(key) {
    if (online().key === key) return toast('This device is already linked');
    if (state.savedAt && !confirm(`Link this device?\n\nThe ${foundIds().length} places found here are combined with the ones on your other device.`)) return;
    keep('Before linking a device');
    setOnline({ key, rev: 0, base: foundIds().filter((id) => seedIds.includes(id)) });      // the starting list doesn't count as found by you
    syncOnline().then(() => toast(onlineState === 'ok' ? `Linked: ${foundIds().length} found` : "Linked. It loads as soon as there's a connection"));
}
// Older save links, with the progress itself packed inside, still open
function readLink(code) {
    const ids = []; let last = 0, gap = 0, unit = 1;
    for (const c of atob(code.replace(/-/g, '+').replace(/_/g, '/'))) { const b = c.charCodeAt(0); gap += b % 128 * unit; unit *= 128; if (b < 128) { last += gap; ids.push(last); gap = 0; unit = 1; } }
    return toFound(ids);
}
function openLink() {
    const [, kind, code] = location.hash.match(/^#(sync=|save=1\.)([\w-]+)$/) || [];
    if (!code) return;
    history.replaceState(history.state, '', location.pathname + location.search);
    if (kind === 'sync=') return code.length === 22 ? linkDevice(code) : toast('That link is incomplete');
    let next = {}; try { next = readLink(code); } catch { /* cut-off link */ }
    const n = Object.keys(next).length;
    if (!n) return toast('That save link is incomplete');
    if (samePlaces(Object.keys(next).map(Number), foundIds())) return toast('You already have this save');
    if (!state.savedAt || confirm(`Load the save from this link?\n\nIt has ${n} found. You have ${foundIds().length} found here, which moves to "Earlier saves".`)) replaceProgress(next, `Loaded ${n} found locations`, 'Before a save link');
}
addEventListener('hashchange', openLink);

const packFile = () => JSON.stringify({ app: 'lockhart', savedAt: state.savedAt, locations: state.found }, null, 1);
function readFile(text) {                                   // also reads MapGenie exports and older files from here
    const json = JSON.parse(text), src = json.locations || json.found || json;
    return toFound(Object.keys(src).filter((k) => src[k]));
}

function renderSaved() {
    const off = !!online().off, text = saveFailed ? "This browser isn't saving. Export a copy to keep your progress." : off ? 'Saved in this browser only.'
        : { new: 'Everything you mark is saved for you.', busy: 'Saving…', ok: 'Saved online and in this browser.', wait: "Saved in this browser. The online copy can't be reached and will catch up." }[onlineState];
    $('#saved').classList.toggle('is-bad', saveFailed);
    if ($('#saved').textContent !== text) $('#saved').textContent = text;
    $('#online').setAttribute('aria-checked', String(!off)); $('#link').hidden = off || saveFailed;
}
async function renderLink(open) {
    $('#link').setAttribute('aria-expanded', String(open)); $('#link-box').hidden = !open;
    if (!open) return;
    try {
        const url = await linkUrl();
        if (!window.qrcode) await new Promise((done, fail) => document.head.append(el('script', { src: 'lib/qrcode.js', onload: done, onerror: fail })));
        const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
        $('#qr').innerHTML = qr.createSvgTag({ scalable: true, margin: 0 });
    } catch { $('#link-box').hidden = true; $('#link').setAttribute('aria-expanded', 'false'); toast("Can't reach the online copy right now"); }
}
function renderSaves(open) {
    $('#earlier').setAttribute('aria-expanded', String(open)); $('#saves').hidden = !open;
    if (!open) return;
    const when = (at) => new Date(at).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    $('#saves').replaceChildren(...(backups.length ? backups.map((b) => el('button', { type: 'button', onclick: () => { setMenu(false); replaceProgress(toFound(b.ids), `Restored ${b.ids.length} found locations`, 'Before restoring'); } }, `${b.ids.length} found`, el('small', {}, `${b.why}, ${when(b.at)}`))) : [el('p', {}, 'None yet. One is kept each day you play, and before an import or clear.')]));
}

// ---------- Top bar ----------
function renderTotal() {
    const n = DATA.locations.length, f = countFound(DATA.locations), b = $('#menu-btn');
    $('#total').replaceChildren(ring(44, f / n), el('b', { class: 'num' }, `${Math.floor(f / n * 100)}%`));
    b.setAttribute('aria-label', `${f} of ${n} found. Progress and settings`);
    b.title = `${f} of ${n} found. Progress and settings`;
}
function pickGroup(id) {
    if (state.group === id && stack.length === 1 && !query) return;
    state.group = id; query = ''; stack = [{ name: 'home', scroll: 0 }];
    save(); render(); if (PHONE.matches && snap === 'full') setSnap('half');
}
[{ id: 0, title: 'All' }, ...DATA.groups].forEach((g) => $('#seg').append(el('button', { type: 'button', 'data-pill': `g${g.id}`, onclick: () => pickGroup(g.id) }, g.title)));
$('#hide-found').onclick = () => { state.hideFound = !state.hideFound; changed(); renderBody({ keep: true }); };
function renderPills() {
    document.querySelectorAll('#seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pill === `g${state.group}`)));
    $('#hide-found').setAttribute('aria-pressed', String(state.hideFound));
    moveLens();
}

// ---------- Liquid glass ----------
// A small picture tells the browser, for every pixel, where to look instead. The middle looks straight
// through; the rim looks inwards, which is how a thick rounded edge bends light.
const CAN_BEND = /Chrome\//.test(navigator.userAgent) && (!TOUCH || BEND_ON_TOUCH);      // only Chrome, Edge and similar can bend a live background
const defs = document.querySelector('svg defs');
const svgEl = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const BLEED = 12;      // px the picture extends past the glass, so the edge never reads empty pixels
function bendMap(w, h, rim, gentle, corner = Infinity) {
    const W = w + BLEED * 2, H = h + BLEED * 2, c = el('canvas', { width: W, height: H }), x = c.getContext('2d'), img = x.createImageData(W, H), r = Math.min(w / 2, h / 2, corner);
    for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < W; i++, o += 4) {
        const px = i + .5 - W / 2, py = j + .5 - H / 2;
        const qx = Math.max(Math.abs(px) - (w / 2 - r), 0) * Math.sign(px), qy = Math.max(Math.abs(py) - (h / 2 - r), 0) * Math.sign(py);
        const len = Math.hypot(qx, qy) || 1, t = Math.min(1, Math.max(0, 1 - (r - len) / rim));      // 0 inside, 1 at the very edge
        const m = gentle ? t * t : (1 - Math.sqrt(1 - .92 * t * t)) / .717;                                           // round-edge curve, eased at the very edge so it stays smooth
        img.data[o] = 128 - qx / len * m * 127; img.data[o + 1] = 128 - qy / len * m * 127; img.data[o + 2] = 128; img.data[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return c.toDataURL();
}
function bender(id, { rim, bend, fringe, blur, gentle, corner }) {
    const f = svgEl('filter', { id, 'color-interpolation-filters': 'sRGB' });
    const image = svgEl('feImage', { x: -BLEED, y: -BLEED, preserveAspectRatio: 'none', result: 'map' });
    const soft = svgEl('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: blur, result: 'soft' });
    const only = { r: '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0', g: '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0', b: '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0' };
    f.append(image, soft);
    const plain = !fringe && svgEl('feDisplacementMap', { in: 'soft', in2: 'map', xChannelSelector: 'R', yChannelSelector: 'G', result: 'all' });   // no colour split: one pass is enough
    const moves = plain ? [(k) => plain.setAttribute('scale', bend * k)] : Object.entries(only).map(([c, values], i) => {        // red, green and blue bend by slightly different amounts
        const d = svgEl('feDisplacementMap', { in: 'soft', in2: 'map', xChannelSelector: 'R', yChannelSelector: 'G', result: `d${c}` });
        f.append(d, svgEl('feColorMatrix', { in: `d${c}`, type: 'matrix', values, result: c }));
        return (k) => d.setAttribute('scale', (bend + (1 - i) * fringe) * k);
    });
    f.append(...(plain ? [plain] : [svgEl('feBlend', { in: 'r', in2: 'g', mode: 'screen', result: 'rg' }), svgEl('feBlend', { in: 'rg', in2: 'b', mode: 'screen', result: 'all' })]), svgEl('feColorMatrix', { in: 'all', type: 'saturate', values: 1.35 }));
    defs.append(f);
    const size = (w, h) => { image.setAttribute('width', w + BLEED * 2); image.setAttribute('height', h + BLEED * 2); };
    const strength = (k) => moves.forEach((m) => m(k));
    strength(1);
    return { size, strength, shape: (w, h) => { image.setAttribute('href', bendMap(Math.round(w), Math.round(h), rim, gentle, corner)); size(w, h); } };
}
const glassy = [...document.querySelectorAll('.g')];
glassy.forEach((host, i) => {
    const layer = el('span', { class: 'glass', 'aria-hidden': 'true' });
    host.prepend(layer);
    if (!CAN_BEND) return;
    const b = bender(`glass-${i}`, GLASS);
    layer.style.backdropFilter = `url(#glass-${i})`;
    new ResizeObserver(() => { if (host.offsetWidth) b.shape(host.offsetWidth, host.offsetHeight); }).observe(host);
});

const panelEl = $('#panel'), panelGlass = $('#panel-glass'), menuEl = $('#menu'), menuGlass = $('#menu-glass'), PANEL_R = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--r-panel'));
if (CAN_BEND) for (const layer of [panelGlass, menuGlass]) {
    const b = bender(`bend-${layer.id}`, { rim: GLASS.panelRim, bend: GLASS.panelBend, fringe: 0, blur: 0, corner: PANEL_R });
    layer.style.backdropFilter = `blur(${GLASS.panelBlur}px) url(#bend-${layer.id})`;
    let first = true, later;
    new ResizeObserver(() => {                               // stretch at once, redraw the exact shape when resizing stops
        const w = layer.offsetWidth, h = layer.offsetHeight;
        if (!w) return;                                      // the menu is closed
        if (first) { first = false; b.shape(w, h); return; }
        b.size(w, h); clearTimeout(later); later = setTimeout(() => b.shape(w, h), 120);
    }).observe(layer);
}

// ---------- Phone glass ----------
// On touch screens the glass is drawn by the graphics chip inside the map's own canvas: one pass for the map, a small
// blurred copy of it, then one rectangle per piece of glass. The springs and light below are shared with desktop,
// only the drawing differs. If anything here fails, the CSS glass simply stays.
const address = new URLSearchParams(location.search);
const WANT_GL = TOUCH && GLASS_IN_MAP && address.get('glass') !== 'old' && !matchMedia('(prefers-reduced-transparency: reduce)').matches;
const GL = { on: false, gl: null, w: 0, h: 0, fresh: false };
const EDGE_W = 320, EDGE_ROWS = 12;                         // room for the edge light values: one row per piece
const VERT_FULL = `#version 300 es
out vec2 uv; void main() { uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2. - 1., 0., 1.); }`;
const FRAG_SHRINK = `#version 300 es
precision mediump float; in vec2 uv; out vec4 o; uniform sampler2D pic; uniform vec2 off;
void main() { o = .25 * (texture(pic, uv + off) + texture(pic, uv - off) + texture(pic, uv + vec2(off.x, -off.y)) + texture(pic, uv + vec2(-off.x, off.y))); }`;
const FRAG_BLUR = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D pic; uniform vec2 dir; uniform float sigma;
void main() { vec4 sum = vec4(0.); float all = 0.; for (int i = -8; i <= 8; i++) { float f = float(i), w = exp(-f * f / (2. * sigma * sigma)); sum += texture(pic, uv + dir * f) * w; all += w; } o = sum / all; }`;
const FADE = 'float fade(float y) { return 1. - .4 * clamp(1. - y / 110., 0., 1.); }';      // dark top edge, same as .map-fade in the CSS
const FRAG_SHOW = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D pic; uniform float high; ${FADE}
void main() { o = vec4(texture(pic, uv).rgb * fade((1. - uv.y) * high), 1.); }`;
const VERT_GLASS = `#version 300 es
uniform vec2 view; uniform vec4 box, move; uniform float pad; out vec2 at;
void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; at = box.xy + move.xy + c * (box.zw * move.zw + pad); gl_Position = vec4(at.x / view.x * 2. - 1., 1. - at.y / view.y * 2., 0., 1.); }`;
const FRAG_GLASS = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 at; out vec4 o;
uniform sampler2D back, edges;
uniform vec2 view, slope, face0; uniform vec4 box, move, tint, shade, bendy, lens, light1, turn1, light2, turn2; uniform vec3 colA, colB, power; uniform vec2 rims;
uniform float ratio, radius, inset, warm; uniform int kind, row, count;      // kind: 0 glass, 1 selection lens
${FADE}
vec4 pile;
void over(vec3 c, float a) { pile = vec4(c * a, a) + pile * (1. - a); }
float outside(vec2 q, vec2 h) { vec2 k = abs(q) - h + radius; return length(max(k, 0.)) + min(max(k.x, k.y), 0.) - radius; }
vec2 facing(vec2 q, vec2 h) { vec2 k = abs(q) - h + radius, s = vec2(q.x < 0. ? -1. : 1., q.y < 0. ? -1. : 1.); if (k.x > 0. && k.y > 0.) return normalize(k) * s; return k.x > k.y ? vec2(s.x, 0.) : vec2(0., s.y); }
vec3 toned(float p, float share) { return mix(vec3(1.), mix(colA, colB, p), power.x * share); }
float falloff(float d, float reach) { float e = clamp(1. - d / reach, 0., 1.), z = d / (reach * .2); return e * e * (3. - 2. * e) / (1. + z * z); }
vec3 behind(vec2 p) { return texture(back, vec2(p.x / view.x, 1. - p.y / view.y)).rgb; }
float along(vec2 q, vec2 h) {                               // how far round the half outline, 0 = left middle, 1 = right middle
    float y = abs(q.y), side = h.y - radius, turn = 1.5707963 * radius, full = 2. * (side + turn) + 2. * (h.x - radius); vec2 k = vec2(abs(q.x) - h.x + radius, y - side); float s;
    if (k.x > 0. && k.y > 0.) s = side + radius * atan(k.y, k.x); else if (k.x > k.y) s = y; else return (side + turn + q.x + h.x - radius) / full;
    return q.x < 0. ? s / full : 1. - s / full;
}
float edgeLight(vec2 q, vec2 h) {
    float f = clamp(along(q, h), 0., 1.) * float(count - 1); int i = int(f), j = min(i + 1, count - 1);
    if (q.y > 0.) { i = 2 * count - 1 - i; j = 2 * count - 1 - j; }
    return mix(texelFetch(edges, ivec2(i, row), 0).r, texelFetch(edges, ivec2(j, row), 0).r, fract(f));
}
void glow(vec4 l, vec4 t, vec2 h) {
    if (l.w < .004) return;
    vec2 v = at - l.xy; v = vec2(dot(v, t.xy) / t.z, dot(v, vec2(-t.y, t.x)) / t.w);
    vec2 p = (l.xy - box.xy) / h * .5 + .5; over(toned(clamp((p.x + p.y) * .5, 0., 1.), power.z), l.w * falloff(length(v), l.z));
}
void main() {
    vec2 h = box.zw, q = (at - box.xy - move.xy) / move.zw;
    float d = outside(q, h), cover = clamp(.5 - d * ratio, 0., 1.);
    float dark = shade.z * (1. - smoothstep(-shade.y, shade.y, outside(q - vec2(0., shade.x), h))) * (1. - cover);
    if (cover <= 0.) { o = vec4(0., 0., 0., dark); return; }
    vec2 n = facing(q, h);
    if (kind == 0) {
        float t = clamp(1. + d / bendy.x, 0., 1.), m = (1. - sqrt(1. - .92 * t * t)) / .717 * .5;      // round-edge curve
        vec3 c;
        if (bendy.z > 0. && m > .001) c = vec3(behind(at - n * m * (bendy.y + bendy.z)).r, behind(at - n * m * bendy.y).g, behind(at - n * m * (bendy.y - bendy.z)).b);
        else c = behind(at - n * m * bendy.y);
        c *= fade(at.y); float grey = dot(c, vec3(.213, .715, .072));
        pile = vec4(clamp(mix(vec3(grey), c, 1.35), 0., 1.), 1.);
        over(tint.rgb, tint.a);
        float g = clamp(dot(q, slope) / (2. * dot(h, abs(slope))) + .5, 0., 1.); over(mix(colA, colB, g), warm);
    } else { pile = vec4(0.); over(colA, lens.x); over(vec3(1.), lens.y); }
    over(vec3(1.), inset * smoothstep(-10., 0., d));
    glow(light1, turn1, h); glow(light2, turn2, h);
    if (d > -20.) {                                         // the lit edge: a soft bloom, then the crisp line
        float hot = power.y > .004 ? edgeLight(q, h) * rims.x : 0., side = .5 * dot(n, face0) + .5 * dot(q / h, face0) / 1.3;
        float still = .07 + rims.y * pow(clamp(side, 0., 1.), 1.6) + rims.y * .45 * pow(clamp(-side, 0., 1.), 2.), mid = (q.x / h.x + q.y / h.y) * .25 + .5;
        if (hot > .002) over(toned(.3, lens.w), hot * .6 * .31 * exp(-(d + 1.75) * (d + 1.75) / 40.));
        over(toned(mid, lens.w * (1. - .45 * hot)), clamp(still + hot * (1. - still), 0., 1.) * clamp((.65 - abs(d + .65)) * ratio + .5, 0., 1.));
    }
    o = pile * cover + vec4(0., 0., 0., dark);
}`;
function glProgram(gl, vert, frag) {
    const p = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
}
function glPicture(gl, w, h, format = gl.RGBA8, filter = gl.LINEAR) {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fbo, w, h };
}
function setGL(on) {                                        // swaps between this glass and the CSS one
    GL.on = on; document.documentElement.classList.toggle('is-gl', on);
    for (const g of shines) if (g.inMap) g.w = 0;           // sizes get worked out again, for the other kind of drawing
    stir();
}
function readLook() {                                       // the colours and strengths set in the CSS
    const css = getComputedStyle(document.documentElement), pen = document.createElement('canvas').getContext('2d');
    const color = (name) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = css.getPropertyValue(name).trim(); const v = pen.fillStyle; return v[0] === '#' ? [...rgb(v).map((n) => n / 255), 1] : v.match(/[\d.]+/g).map((n, i) => (i < 3 ? n / 255 : +n)); };
    const part = (name) => parseFloat(css.getPropertyValue(name)) / 100;
    return { pill: color('--glass-tint'), on: color('--glass-on'), panel: color('--panel-tint'), pillColor: part('--pill-color'), panelColor: part('--panel-color'), lensColor: part('--lens-color') };
}
function startGL(gl) {
    try {
        if (!(gl instanceof WebGL2RenderingContext)) throw new Error('needs WebGL 2');
        Object.assign(GL, { gl, w: 0, h: 0, fresh: false, look: readLook(), empty: gl.createVertexArray(), values: new Uint8Array(EDGE_W * EDGE_ROWS), edges: glPicture(gl, EDGE_W, EDGE_ROWS, gl.R8, gl.NEAREST),
            shrink: glProgram(gl, VERT_FULL, FRAG_SHRINK), blur: glProgram(gl, VERT_FULL, FRAG_BLUR), show: glProgram(gl, VERT_FULL, FRAG_SHOW), glass: glProgram(gl, VERT_GLASS, FRAG_GLASS) });
        return true;
    } catch (e) { GL.failed = true; console.warn('Phone glass is off, using the CSS glass:', e.message); return false; }
}
function plainGL(gl) { for (const k of [gl.DEPTH_TEST, gl.STENCIL_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.BLEND]) gl.disable(k); gl.colorMask(true, true, true, true); gl.bindVertexArray(GL.empty); }
function catchMap(gl) {                                     // keep a copy of the finished map, and make the blurred ones
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, small = (n) => [Math.max(1, Math.round(w / n)), Math.max(1, Math.round(h / n))];
    if (w !== GL.w || h !== GL.h) {
        for (const k of ['full', 'soft', 'frost', 'spare']) if (GL[k]) { gl.deleteTexture(GL[k].tex); gl.deleteFramebuffer(GL[k].fbo); }
        Object.assign(GL, { w, h, full: glPicture(gl, w, h), soft: glPicture(gl, ...small(4)), frost: glPicture(gl, ...small(8)), spare: glPicture(gl, ...small(8)) });
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, GL.full.tex); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
    const pass = (prog, from, to, set) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo); gl.viewport(0, 0, to.w, to.h); gl.useProgram(prog.p); gl.bindTexture(gl.TEXTURE_2D, from.tex); gl.uniform1i(prog.u.pic, 0); set(prog.u); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    pass(GL.shrink, GL.full, GL.soft, (u) => gl.uniform2f(u.off, 1 / w, 1 / h));
    pass(GL.shrink, GL.soft, GL.frost, (u) => gl.uniform2f(u.off, 1 / GL.soft.w, 1 / GL.soft.h));
    const sigma = Math.max(.6, GLASS.panelBlur * w / innerWidth / 8);
    pass(GL.blur, GL.frost, GL.spare, (u) => { gl.uniform2f(u.dir, 1 / GL.frost.w, 0); gl.uniform1f(u.sigma, sigma); });
    pass(GL.blur, GL.spare, GL.frost, (u) => { gl.uniform2f(u.dir, 0, 1 / GL.frost.h); gl.uniform1f(u.sigma, sigma); });
    GL.fresh = true;
}
function drawScene(gl) {                                    // the kept map, then every piece of glass on top
    const { w, h, look } = GL, vw = map.getContainer().clientWidth, vh = map.getContainer().clientHeight, ratio = w / vw;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR]);
    gl.activeTexture(gl.TEXTURE0); gl.useProgram(GL.show.p); gl.bindTexture(gl.TEXTURE_2D, GL.full.tex); gl.uniform1i(GL.show.u.pic, 0); gl.uniform1f(GL.show.u.high, vh); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const list = shines.filter((g) => g.inMap && g.w > 2 && g.shown !== false && (g.lens || g.rect().w > 2));
    list.forEach((g, r) => { if (g.hot > .004) for (let i = 0; i < g.edge.length; i++) GL.values[r * EDGE_W + i] = clamp01(g.edge[i]) * 255; });
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, GL.edges.tex);
    if (list.some((g) => g.hot > .004)) { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, EDGE_W, EDGE_ROWS, gl.RED, gl.UNSIGNED_BYTE, GL.values); }
    gl.activeTexture(gl.TEXTURE0); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const { p, u } = GL.glass, unit = (c) => c.map((v) => v / 255); gl.useProgram(p);
    gl.uniform1i(u.back, 0); gl.uniform1i(u.edges, 1); gl.uniform2f(u.view, vw, vh); gl.uniform1f(u.ratio, ratio); gl.uniform3fv(u.colA, unit(tone.a)); gl.uniform3fv(u.colB, unit(tone.b));
    gl.uniform2f(u.rims, GLASS.rimLight, HOVERS.matches ? GLASS.rimRest : Math.max(GLASS.rimRest, .75));
    const bar = shines.find((g) => g.host === seg), up = CALM.matches ? 0 : lens.lift;
    list.forEach((g, r) => {
        const b = g.lens ? { l: bar.box.l + lens.x, t: bar.box.t + 4, w: lens.w, h: bar.box.h - 8 } : g.rect(), panel = g.corner < Infinity;
        let cx = b.l + b.w / 2, cy = b.t + b.h / 2, [mx, my, sx, sy] = g.host ? g.pose : [0, 0, 1, 1];
        if (g.lens) { const [fx, fy, bx, by] = bar.pose, mid = bar.box.l + bar.box.w / 2; mx = fx + (cx - mid) * (bx - 1); my = fy; sx = bx * lens.sx; sy = by * lens.sy; }
        gl.bindTexture(gl.TEXTURE_2D, panel ? GL.frost.tex : GL.soft.tex);
        gl.uniform1i(u.kind, g.lens ? 1 : 0); gl.uniform1i(u.row, r); gl.uniform1i(u.count, g.n);
        gl.uniform4f(u.box, cx, cy, b.w / 2, b.h / 2); gl.uniform4f(u.move, mx, my, sx, sy); gl.uniform1f(u.radius, Math.min(b.h / 2, g.corner)); gl.uniform1f(u.pad, panel ? 62 : 32);
        if (panel) gl.uniform4f(u.shade, 14, 44, .5, 0); else if (g.lens) gl.uniform4f(u.shade, 8 * up, Math.max(.01, 18 * up), .35 * Math.min(1, up * 3), 0); else gl.uniform4f(u.shade, 6, 22, .38, 0);
        const on = g.on || 0, tint = panel ? look.panel : look.pill.map((v, i) => v + (look.on[i] - v) * on);
        gl.uniform4fv(u.tint, tint); gl.uniform1f(u.warm, tone.k * (panel ? look.panelColor : look.pillColor * (1 - on)));
        gl.uniform2f(u.slope, ...(panel ? [.342, .94] : [.866, .5]));      // 160 and 120 degrees, as in the CSS
        gl.uniform4f(u.bendy, panel ? GLASS.panelRim : GLASS.rim, panel ? GLASS.panelBend : GLASS.bend, panel ? 0 : GLASS.fringe, 0);
        gl.uniform4f(u.lens, tone.k * look.lensColor * (1 - .7 * up), .2 - .15 * Math.max(up, tone.k), 0, GLASS.rimColor); gl.uniform1f(u.inset, g.lens ? .08 + .2 * up : panel ? 0 : .07);
        gl.uniform3f(u.power, tone.k, g.hot, GLASS.fillColor); gl.uniform2f(u.face0, Math.cos(g.angle), Math.sin(g.angle));
        const spread = g.reach * (1 + .9 * torch.press), k = g.glow && g.near ? torch.lit * g.fill * (1 + .3 * torch.press) : 0;
        for (const [i, o, size, share] of [[1, torch.a, .8, .62], [2, torch.b, 1.15, .45]]) {
            const fast = CALM.matches ? 0 : Math.min(1, Math.hypot(o.vx, o.vy) / 1800) * .7, a = Math.atan2(o.vy, o.vx);
            gl.uniform4f(u[`light${i}`], o.x, o.y, spread * size, k * share); gl.uniform4f(u[`turn${i}`], Math.cos(a), Math.sin(a), 1 + fast, 1 / (1 + fast * .5));
        }
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
}
function repaintGL() {                                      // the glass moved but the map didn't: no need to draw the map again
    const { gl } = GL;
    if (!GL.fresh || gl.isContextLost() || GL.w !== gl.drawingBufferWidth || GL.h !== gl.drawingBufferHeight) return;
    map.painter.setCustomLayerDefaults(); plainGL(gl); drawScene(gl); map.painter.context.setDirty(); map.painter.setBaseState();
}
const glassLayer = { id: 'glass', type: 'custom', render(gl) {
    if (GL.failed || GL.gl !== gl && !startGL(gl)) return;
    plainGL(gl); catchMap(gl); if (!GL.on) setGL(true); drawScene(gl);
} };
// Android drops the canvas of a tab left in the background: use the CSS glass until the map is back
map.getCanvas().addEventListener('webglcontextlost', () => { if (GL.gl) { Object.assign(GL, { gl: null, fresh: false, full: null, soft: null, frost: null, spare: null }); setGL(false); } });

// ---------- Liquid light ----------
// One light chases the cursor on a spring. Every glass piece keeps a ring of brightness values around its
// edge: light pours into the ring near the cursor, spreads along it, and drains away slowly. The glass
// itself is a soft gel that leans toward the light and swells when pressed.
const REST_ANGLE = -2.27;                                   // radians: resting edge light comes from the top left
const HOVERS = matchMedia('(hover: hover)');
const torch = { x: 0, y: 0, on: false, lit: 0, down: false, press: 0, vpress: 0, raf: 0, last: 0,
    a: { x: 0, y: 0, vx: 0, vy: 0 },                        // the light itself
    b: { x: 0, y: 0, vx: 0, vy: 0 } };                      // a heavier second glow that trails behind it
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const falloff = (d, reach) => { const e = clamp01(1 - d / reach); return e * e * (3 - 2 * e) / (1 + (d / (reach * .2)) ** 2); };   // smooth, no visible ring where it ends

// Colour of the light. It fades along with the glass
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const tone = { a: null, b: null, k: 0, ta: null, tb: null, tk: 0 };      // two colours and how strong, now and where they're heading
const toned = (at, share) => { const { a, b } = tone, k = tone.k * share, c = (i) => Math.round(255 + (a[i] + (b[i] - a[i]) * at - 255) * k); return `${c(0)},${c(1)},${c(2)}`; };      // at: 0 = top left, 1 = bottom right
const tinted = document.querySelectorAll('.glass, .lens-fill');
function paintGlass() {
    const v = view(), cat = v.name === 'cat' ? v.cat : v.name === 'detail' ? locById.get(v.id).cat : 0;
    const [a, b] = cat ? [colorOf(catById.get(cat)), GLASS_SECOND] : GLASS_COLORS[state.group ? groupById.get(state.group).title : 'All'] || GLASS_COLORS.All;
    for (const { style } of tinted) if (state.tint) { style.setProperty('--glass-a', a); style.setProperty('--glass-b', b); } else { style.removeProperty('--glass-a'); style.removeProperty('--glass-b'); }
    document.documentElement.classList.toggle('is-tinted', state.tint);
    $('#tint').setAttribute('aria-checked', String(state.tint));
    Object.assign(tone, { ta: rgb(a), tb: rgb(b), tk: +state.tint });
    if (!tone.a) Object.assign(tone, { a: tone.ta, b: tone.tb, k: tone.tk });
    stir();
}
function fadeTone(dt) {                                     // true while the colour is still changing
    const go = CALM.matches ? 1 : Math.min(1, dt * 6), near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1);
    if (near(tone.a, tone.ta) && near(tone.b, tone.tb) && Math.abs(tone.k - tone.tk) < .005) { tone.k = tone.tk; return false; }
    for (const [now, to] of [['a', 'ta'], ['b', 'tb']]) tone[now] = tone[now].map((v, i) => v + (tone[to][i] - v) * go);
    tone.k += (tone.tk - tone.k) * go;
    return true;
}

function makeShine(parent, { samples, glow, rect, corner = Infinity, fill = GLASS.fillLight, reach = GLASS.fillReach }) {
    const canvas = el('canvas', { class: 'shine', 'aria-hidden': 'true' });
    parent.prepend(canvas);
    if (TOUCH) samples /= 2;                                 // half the points still look smooth on a small screen
    return { canvas, ctx: canvas.getContext('2d'), rect, glow, corner, fill, reach, n: samples, edge: new Float32Array(samples * 2), next: new Float32Array(samples * 2),
        w: 0, h: 0, pts: [], angle: REST_ANGLE, vangle: 0, home: REST_ANGLE, fx: 0, fy: 0, vfx: 0, vfy: 0, hot: 0, dirty: true };
}
// Points along the outline, left to right over the top, then right to left underneath, each with the direction it faces
function outline(g, w, h) {
    const q = Math.min(h / 2, g.corner), side = h / 2 - q, flat = Math.max(0, w - q * 2), quarter = Math.PI * q / 2, len = (side + quarter) * 2 + flat, top = [];
    for (let k = 0; k < g.n; k++) {
        let d = k / (g.n - 1) * len;
        if (d < side) { top.push([0, h / 2 - d, -1, 0]); continue; }
        d -= side;
        if (d < quarter) { const t = d / q; top.push([q - q * Math.cos(t), q - q * Math.sin(t), -Math.cos(t), -Math.sin(t)]); }
        else if (d <= quarter + flat) top.push([q + d - quarter, 0, 0, -1]);
        else if (d < quarter * 2 + flat) { const t = (d - quarter - flat) / q; top.push([w - q + q * Math.sin(t), q - q * Math.cos(t), Math.sin(t), -Math.cos(t)]); }
        else top.push([w, q + d - quarter * 2 - flat, 1, 0]);
    }
    g.pts = [...top, ...top.map(([x, y, nx, ny]) => [x, h - y, nx, -ny]).reverse()];
    g.step = len / (g.n - 1); g.w = w; g.h = h; g.q = q; g.dirty = true;
    if (GL.on && g.inMap) { g.canvas.width = g.canvas.height = 0; return; }      // not drawn here, so free the memory
    const dpr = Math.min(devicePixelRatio || 1, MAX_SHARPNESS);
    g.canvas.width = Math.round(w * dpr); g.canvas.height = Math.round(h * dpr);
    g.sx = g.canvas.width / w; g.sy = g.canvas.height / h;
}
const shines = glassy.map((host) => {
    const g = makeShine(host.querySelector('.glass'), { samples: host.id === 'seg' ? 100 : 40, glow: true, rect: () => g.box });
    g.host = host; g.box = { l: 0, t: 0, w: 0, h: 0 }; g.inMap = true; g.pose = [0, 0, 1, 1];
    return g;
});
// Positions are measured without the lean, so the glass can't chase its own movement
function measure() {
    for (const g of shines) {
        if (!g.host) { if (g.corner < Infinity) { g.box = null; g.dirty = true; } continue; }      // panels: read again when next needed
        const up = g.host.offsetParent?.getBoundingClientRect();
        g.box = { l: g.host.offsetLeft + (up?.left || 0), t: g.host.offsetTop + (up?.top || 0), w: g.host.offsetWidth, h: g.host.offsetHeight };
        g.shown = !g.host.checkVisibility || g.host.checkVisibility({ visibilityProperty: true }); g.dirty = true;
    }
    stir();
}
// The list panel and the menu: same light, but they don't lean, so the text you're reading holds still
for (const [host, layer] of [[panelEl, panelGlass], [menuEl, menuGlass]]) {
    const g = makeShine(layer, { samples: 150, glow: true, corner: PANEL_R, fill: GLASS.panelFill, reach: GLASS.panelReach, rect: () => {
        if (!g.box) { const b = host.getBoundingClientRect(); g.box = { l: b.left, t: b.top, w: layer.offsetWidth, h: layer.offsetHeight }; }      // kept until it moves
        return g.box;
    } });
    g.inMap = host === panelEl;                             // the menu opens over the list, so it keeps the CSS glass
    if (g.inMap) for (const t of ['transitionrun', 'transitionend', 'transitioncancel']) host.addEventListener(t, (e) => { if (e.target === host) { g.sliding = t === 'transitionrun'; stir(); } });
    for (const t of ['transitionend', 'animationend']) host.addEventListener(t, (e) => { if (e.target === host) { g.box = null; stir(); } });
    shines.push(g);
}
const sizes = new ResizeObserver(measure);
sizes.observe(panelGlass); sizes.observe(menuGlass);
glassy.forEach((host) => sizes.observe(host));
addEventListener('resize', measure);

function chase(o, x, y, k, c, dt) {
    o.vx += ((x - o.x) * k - o.vx * c) * dt; o.x += o.vx * dt;
    o.vy += ((y - o.y) * k - o.vy * c) * dt; o.y += o.vy * dt;
}
// Moves one piece of glass forward in time. Returns true while something is still moving.
function flowGlass(g, dt) {
    const box = g.rect();
    if (box.w < 2) return false;
    if (Math.abs(box.w - g.w) > .5 || box.h !== g.h) outline(g, box.w, box.h);
    const calm = CALM.matches, L = torch.a, lx = L.x - box.l - g.fx, ly = L.y - box.t - g.fy, q = g.q;
    // nearest point inside the rounded corners, for distance and pull direction
    const cx = Math.max(q, Math.min(g.w - q, lx)), cy = Math.max(q, Math.min(g.h - q, ly)), dx = lx - cx, dy = ly - cy, dist = Math.hypot(dx, dy) || .001, gap = Math.max(0, dist - q);
    const near = torch.lit > .004 && gap < GLASS.rimReach;
    let busy = false;

    // resting light swings round to face the cursor
    const goal = near ? Math.atan2(ly - g.h / 2, lx - g.w / 2) : g.home, turn = Math.atan2(Math.sin(goal - g.angle), Math.cos(goal - g.angle));
    if (calm) { g.angle = g.home; g.vangle = 0; } else { g.vangle += (turn * 45 - g.vangle * 9) * dt; g.angle += g.vangle * dt; if (Math.abs(turn) > .01 || Math.abs(g.vangle) > .02) busy = true; }

    // pour, spread, drain
    const u = g.edge, v = g.next, m = u.length, mix = Math.min(.45, GLASS.flow * dt / (g.step * g.step)), reach = GLASS.rimReach * (1 + .35 * torch.press);
    let most = 0, hot = 0;
    if (near || g.hot > .001) for (let i = 0; i < m; i++) {      // dark edge and no light around: nothing to work out
        let want = 0;
        if (near) {
            const [px, py, nx, ny] = g.pts[i], ex = lx - px, ey = ly - py, d = Math.hypot(ex, ey), facing = (ex * nx + ey * ny) / Math.hypot(d, 18);   // 18 px = height of the light above the glass
            want = torch.lit * clamp01(falloff(d, reach) * (.7 + .25 * facing) * (1 + .2 * torch.press));
        }
        const to = calm ? want : u[i] + (want - u[i]) * Math.min(1, (want > u[i] ? GLASS.rise : GLASS.drain) * dt);
        v[i] = calm ? to : to + mix * (u[(i + 1) % m] + u[(i + m - 1) % m] - 2 * u[i]);
        most = Math.max(most, Math.abs(v[i] - u[i])); hot = Math.max(hot, v[i]);
    } else if (g.hot) { u.fill(0); v.fill(0); }
    g.edge = v; g.next = u; g.hot = hot;
    if (most > .0015) busy = true;

    // gel: lean toward the light, swell when pressed
    if (g.host) {
        const pull = calm ? 0 : torch.lit * clamp01(1 - gap / GLASS.flexReach) ** 2 * GLASS.flex * Math.min(1, dist / q);
        const tx = dx / dist * pull, ty = dy / dist * pull;
        g.vfx += ((tx - g.fx) * GLASS.flexSpring - g.vfx * GLASS.flexDamp) * dt; g.fx += g.vfx * dt;
        g.vfy += ((ty - g.fy) * GLASS.flexSpring - g.vfy * GLASS.flexDamp) * dt; g.fy += g.vfy * dt;
        const moving = Math.abs(tx - g.fx) + Math.abs(ty - g.fy) > .02 || Math.abs(g.vfx) + Math.abs(g.vfy) > .3;
        if (!moving) { g.fx = tx; g.fy = ty; g.vfx = g.vfy = 0; } else busy = true;
        const swell = calm || gap > 0 ? 0 : torch.press * 3, odd = .6 * (Math.abs(g.fx) - Math.abs(g.fy));       // px: bigger when pressed; longer one way, thinner the other
        g.pose = [g.fx, g.fy, 1 + (swell + odd) / g.w, 1 + (swell - odd) / g.h];
    }
    g.near = near;
    return busy;
}
function blob(c, x, y, o, reach, light, color) {                   // soft round glow that stretches the way it's moving
    if (light < .004) return;
    const speed = CALM.matches ? 0 : Math.min(1, Math.hypot(o.vx, o.vy) / 1800) * .7;
    c.save(); c.translate(x, y); c.rotate(Math.atan2(o.vy, o.vx)); c.scale(1 + speed, 1 / (1 + speed * .5));
    const f = c.createRadialGradient(0, 0, 0, 0, 0, reach);
    for (let i = 0; i <= 10; i++) f.addColorStop(i / 10, `rgba(${color},${(light * falloff(i / 10 * reach, reach)).toFixed(4)})`);
    c.fillStyle = f; c.fillRect(-reach, -reach, reach * 2, reach * 2); c.restore();
}
const BLOOM = 9;                                            // px: softness of the glow along the edge
function drawGlass(g) {
    const box = g.rect(), c = g.ctx, { w, h, n, q } = g;
    if (box.w < 2 || !g.pts.length) return;
    c.setTransform(g.sx, 0, 0, g.sy, 0, 0); c.clearRect(0, 0, w, h);
    if (g.glow && g.near) {
        const spread = g.reach * (1 + .9 * torch.press), k = torch.lit * g.fill * (1 + .3 * torch.press);   // a press sends the glow further, into its neighbours too
        for (const [o, size, share] of [[torch.a, .8, .62], [torch.b, 1.15, .45]]) blob(c, o.x - box.l - g.fx, o.y - box.t - g.fy, o, spread * size, k * share, toned(clamp01((o.x - box.l) / w * .5 + (o.y - box.t) / h * .5), GLASS.fillColor));
    }
    const ax = Math.cos(g.angle), ay = Math.sin(g.angle), rest = HOVERS.matches ? GLASS.rimRest : Math.max(GLASS.rimRest, .75);    // no cursor on touch screens, so a brighter edge there
    const light = (i) => {                                   // [crisp edge, soft bloom] brightness at one point of the outline
        const [x, y, nx, ny] = g.pts[i];
        const side = .5 * (nx * ax + ny * ay) + .5 * ((x - w / 2) / (w / 2) * ax + (y - h / 2) / (h / 2) * ay) / 1.3;     // which way this bit of edge faces
        const still = .07 + rest * clamp01(side) ** 1.6 + rest * .45 * clamp01(-side) ** 2, glow = clamp01(g.edge[i]) * GLASS.rimLight;
        const color = toned((x / w + y / h) / 2, GLASS.rimColor * (1 - .45 * glow));      // whiter right next to the light
        return [`rgba(${color},${clamp01(still + glow * (1 - still)).toFixed(3)})`, `rgba(${color},${(glow * .6).toFixed(3)})`];
    };
    const trace = (line, halo, path) => {
        for (const [style, wide] of [[halo, 3.5], [line, 1.3]]) {      // a soft bloom, then the crisp edge; px
            if (style === halo && g.hot < .004) continue;    // no light on this piece, so no bloom to draw
            c.save();
            if (style === halo) {                            // keep only the blurred shadow: the stroke itself is moved out of view first
                const away = g.canvas.width * 2;
                c.shadowColor = `rgb(${toned(.3, GLASS.rimColor)})`; c.shadowBlur = BLOOM * g.sx; c.shadowOffsetX = away; c.translate(-away / g.sx, 0);
            }
            c.beginPath(); path(wide / 2);
            c.strokeStyle = style; c.lineWidth = wide; c.stroke();
            c.restore();
        }
    };
    if (g.corner < Infinity) {                               // tall panel: colours run around its centre like a clock hand
        const line = c.createConicGradient(Math.PI, w / 2, h / 2), halo = c.createConicGradient(Math.PI, w / 2, h / 2);
        for (let i = 0; i < n * 2; i++) {
            const [x, y] = g.pts[i], at = (Math.atan2(y - h / 2, x - w / 2) / (Math.PI * 2) + 1.5) % 1, stop = i >= n && at < .25 ? 1 : at, [a, b] = light(i);
            line.addColorStop(stop, a); halo.addColorStop(stop, b);
        }
        trace(line, halo, (e) => c.roundRect(e, e, w - e * 2, h - e * 2, q - e));
        return;
    }
    for (const under of [false, true]) {                     // pill: top half, then bottom half
        const line = c.createLinearGradient(0, 0, w, 0), halo = c.createLinearGradient(0, 0, w, 0);
        for (let k = 0; k < n; k++) {
            const i = under ? n * 2 - 1 - k : k, at = clamp01(g.pts[i][0] / w), [a, b] = light(i);
            line.addColorStop(at, a); halo.addColorStop(at, b);
        }
        trace(line, halo, (e) => {
            const rr = q - e;
            if (under) { c.arc(w - q, q, rr, 0, Math.PI / 2); c.arc(q, q, rr, Math.PI / 2, Math.PI); } else { c.arc(q, q, rr, Math.PI, Math.PI * 1.5); c.arc(w - q, q, rr, Math.PI * 1.5, Math.PI * 2); }
        });
    }
}
function placeHosts() {                                     // once per frame, and only the ones that moved
    for (const g of shines) if (g.host) {
        const [x, y, sx, sy] = g.pose, css = Math.abs(x) + Math.abs(y) + Math.abs(sx - 1) * g.w < .02 ? '' : `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
        if (g.css !== css) { g.css = css; g.host.style.transform = css; }
    }
}
function flowLight(now) {
    const time = Math.min((now - torch.last) / 1000, .034) || .016, steps = Math.max(1, Math.ceil(time / .006)), dt = time / steps; torch.last = now;      // 6 ms per step keeps the springs steady at any screen speed
    const busy = new Set(), fadingTone = fadeTone(time);
    for (const g of shines) {
        if (g.sliding) { g.box = null; busy.add(g); }
        if (!g.host?.classList.contains('gpill')) continue;
        const to = +(g.host.getAttribute('aria-pressed') === 'true'), was = g.on ?? to; g.on = Math.abs(to - was) < .01 ? to : was + (to - was) * Math.min(1, time * 14); if (g.on !== to) busy.add(g);
    }
    if (fadingTone) shines.forEach((g) => { g.dirty = true; });
    for (let i = 0; i < steps; i++) {
        torch.lit += ((torch.on ? 1 : 0) - torch.lit) * Math.min(1, dt * (torch.on ? 12 : 5));
        torch.vpress += (((torch.down ? 1 : 0) - torch.press) * 210 - torch.vpress * 15) * dt; torch.press = Math.max(-.3, torch.press + torch.vpress * dt);
        if (CALM.matches) for (const o of [torch.a, torch.b]) Object.assign(o, { x: torch.x, y: torch.y, vx: 0, vy: 0 });
        else { chase(torch.a, torch.x, torch.y, GLASS.chase, GLASS.chaseDamp, dt); chase(torch.b, torch.a.x, torch.a.y, GLASS.chase * .5, GLASS.chaseDamp * .85, dt); }
        for (const g of shines) if (flowGlass(g, dt)) busy.add(g);
    }
    const late = Math.abs(torch.x - torch.b.x) + Math.abs(torch.y - torch.b.y) > .3 || Math.hypot(torch.b.vx, torch.b.vy) > 3;
    const fading = Math.abs((torch.on ? 1 : 0) - torch.lit) > .004 || Math.abs((torch.down ? 1 : 0) - torch.press) > .004 || Math.abs(torch.vpress) > .02;
    placeHosts();
    if (GL.on) repaintGL();
    for (const g of shines) if (!(GL.on && g.inMap) && (busy.has(g) || g.dirty || g.near && (late || fading) || g.wasNear !== g.near)) { drawGlass(g); g.dirty = false; g.wasNear = g.near; }
    torch.raf = busy.size || late || fading || fadingTone ? requestAnimationFrame(flowLight) : 0;       // sleeps when everything is still
}
function stir() { if (!torch.raf) { torch.last = performance.now(); torch.raf = requestAnimationFrame(flowLight); } }
function aim(e) {
    torch.x = e.clientX; torch.y = e.clientY;
    if (torch.lit < .03) for (const o of [torch.a, torch.b]) Object.assign(o, { x: torch.x, y: torch.y, vx: 0, vy: 0 });     // light was off: start here, don't fly in
    torch.on = true; stir();
}
// A finger only lights the glass when it lands on glass. Moving the map or the sheet leaves the light asleep
addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' || torch.down) aim(e); });
addEventListener('pointerdown', (e) => { torch.down = !!e.target.closest?.('.g, .panel button:not(.handle)'); if (e.pointerType !== 'touch' || torch.down) aim(e); });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { torch.down = false; if (e.pointerType === 'touch') torch.on = false; stir(); });
document.documentElement.addEventListener('pointerleave', () => { torch.on = torch.down = false; stir(); });
map.on('moveend', () => {                                   // touch screens: the resting light swings round once the map has stopped
    if (CALM.matches || HOVERS.matches) return;
    const c = map.getCenter(), k = 2 ** map.getZoom() * .012;
    shines.forEach((g) => { g.home = REST_ANGLE + Math.sin((c.lng + c.lat) * k); });
    stir();
});

// The selection lens: a spring slides it, speed stretches it, movement lifts it into clear glass
const seg = $('#seg'), lensEl = $('#lens'), lensFill = $('#lens-fill');
const lens = { x: 0, w: 0, vx: 0, vw: 0, lift: 0, tx: 0, tw: 0, ready: false, held: false, raf: 0, last: 0, h: 0, sx: 1, sy: 1 };
{   // the lens catches the same light on its own edge
    const bar = shines.find((g) => g.host === seg);
    shines.push(makeShine(lensEl, { samples: 40, glow: false, rect: () => ({ l: bar.box.l + bar.fx + lens.x, t: bar.box.t + bar.fy + 4, w: lens.w, h: bar.box.h - 8 }) }));
    Object.assign(shines.at(-1), { inMap: true, lens: true });
}
const lensGlass = CAN_BEND ? bender('glass-lens', { rim: GLASS.lensRim, bend: GLASS.lensBend, fringe: GLASS.lensFringe, blur: 0, gentle: true }) : null;
if (lensGlass) lensEl.style.backdropFilter = 'url(#glass-lens)';
function drawLens() {
    const pull = CALM.matches ? 0 : Math.min(Math.abs(lens.vx) / 5000, 1) * GLASS.stretch, up = CALM.matches ? 0 : lens.lift;
    lens.sx = 1 + pull + up * GLASS.lift * .5; lens.sy = 1 - pull * .5 + up * GLASS.lift;
    const at = `translateX(${lens.x}px) scale(${lens.sx}, ${lens.sy})`;
    if (!GL.on) for (const { style } of [lensEl, lensFill]) { style.width = `${lens.w}px`; style.transform = at; style.setProperty('--lift', up.toFixed(3)); }
    seg.classList.toggle('is-loose', lens.held || lens.lift > .35);      // the label turns black once the lens has nearly landed
    stir();
    lensGlass?.size(lens.w, lens.h);
    lensGlass?.strength(up);          // flat at rest, so the selected label stays crisp
}
function stepLens(now) {
    const dt = Math.min((now - lens.last) / 1000, .032) || .016; lens.last = now;
    const damping = CALM.matches ? 2 * Math.sqrt(GLASS.stiffness) : GLASS.damping;      // reduced motion: plain slide, no wobble
    for (let i = 0; i < 4; i++) {                                                         // 4 small steps keep the spring stable
        const h = dt / 4;
        lens.vx += ((lens.tx - lens.x) * GLASS.stiffness - lens.vx * damping) * h; lens.x += lens.vx * h;
        lens.vw += ((lens.tw - lens.w) * GLASS.stiffness - lens.vw * damping) * h; lens.w += lens.vw * h;
    }
    const far = Math.abs(lens.tx - lens.x) + Math.abs(lens.tw - lens.w), moving = lens.held || far > 6 || Math.abs(lens.vx) > 60;
    lens.lift += ((moving ? 1 : 0) - lens.lift) * Math.min(1, dt * (moving ? 22 : 9));    // rises fast, settles slowly
    const rest = !lens.held && far < .2 && Math.abs(lens.vx) < 4 && lens.lift < .01;
    if (rest) Object.assign(lens, { x: lens.tx, w: lens.tw, vx: 0, vw: 0, lift: 0 });
    drawLens();
    lens.raf = rest ? 0 : requestAnimationFrame(stepLens);
}
function wake() { if (!lens.raf) { lens.last = performance.now(); lens.raf = requestAnimationFrame(stepLens); } }
function moveLens({ jump = false } = {}) {
    const b = seg.querySelector('[aria-pressed="true"]');
    if (!b || !b.offsetWidth || !lens.tw && !lens.ready && !jump) return;
    const same = lens.tw === b.offsetWidth;
    lens.tx = b.offsetLeft; lens.tw = b.offsetWidth; lens.h = lensEl.offsetHeight;
    if (!same) lensGlass?.shape(lens.tw, lens.h);
    if (jump) { Object.assign(lens, { x: lens.tx, w: lens.tw, vx: 0, vw: 0, lift: 0, ready: true }); drawLens(); } else wake();
}
// Runs at the start, on resize, and when the font arrives and changes the label widths
const watch = new ResizeObserver(() => { if (!lens.held) moveLens({ jump: true }); });
[seg, ...seg.querySelectorAll('button')].forEach((n) => watch.observe(n));

// Slide a finger or the mouse along the bar to drag the lens; letting go picks what's under it
{
    let d = null, dragged = false;
    const under = (x) => [...seg.querySelectorAll('button')].reduce((a, b) => { const m = (n) => { const q = n.getBoundingClientRect(); return Math.abs(q.left + q.width / 2 - x); }; return m(b) < m(a) ? b : a; });
    seg.addEventListener('pointerdown', (e) => { dragged = false; if (e.isPrimary && e.button === 0) d = { x: e.clientX, on: false }; });
    addEventListener('pointermove', (e) => {
        if (!d || !d.on && Math.abs(e.clientX - d.x) < 6) return;         // 6 px before a press counts as a drag
        d.on = dragged = lens.held = true;
        const box = seg.getBoundingClientRect(), b = under(e.clientX);
        lens.tw = b.offsetWidth;
        lens.tx = Math.max(3, Math.min(seg.offsetWidth - lens.tw - 3, (e.clientX - box.left) * seg.offsetWidth / box.width - lens.tw / 2));
        wake();
    });
    const drop = (e) => {
        if (!d) return;
        const on = d.on; d = null; lens.held = false;
        if (!on) return;
        if (e.type === 'pointerup') pickGroup(+under(e.clientX).dataset.pill.slice(1));
        lens.tw = 0; lens.ready = true; moveLens();
    };
    addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
    seg.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);
}

// ---------- Panel ----------
function go(v) { view().scroll = $('#body').scrollTop; stack.push({ scroll: 0, ...v }); render(); if (PHONE.matches && snap === 'peek') setSnap('half'); }
function back() { if (stack.length < 2) return; stack.pop(); render(); $('#body').scrollTop = view().scroll; }
function openDetail(id, { fromMap = false } = {}) {
    const loc = locById.get(id);
    if (view().name === 'detail') { view().id = id; view().scroll = 0; render(); } else go({ name: 'detail', id });
    if (state.closed && !PHONE.matches) setClosed(false);
    if (PHONE.matches) setSnap('half');
    if (!fromMap) return flyTo(loc);
    const p = map.project([loc.lng, loc.lat]), c = pad();                 // only move the map if the pin is covered
    if (p.x < c.left + 30 || p.x > innerWidth - 40 || p.y < c.top + 50 || p.y > innerHeight - c.bottom - 10) flyTo(loc, map.getZoom());
}
function render() { paintGlass(); renderPills(); renderTotal(); renderHead(true); renderBody(); renderFoot(); refreshPins(); }

function renderHead(full = false) {
    const v = view(), head = $('#head');
    const collapse = () => roundBtn('side', 'Hide the list', () => setClosed(true), 'collapse');
    const handle = () => el('button', { type: 'button', class: 'handle', 'aria-label': 'Resize the list', onclick: () => setSnap(snap === 'half' ? 'full' : 'half') });
    let title;
    if (v.name === 'home') {
        const list = DATA.locations.filter((l) => !state.group || catById.get(l.cat).group === state.group);
        title = `${countFound(list)} of ${list.length} ${state.group ? `${groupById.get(state.group).title.toLowerCase()} ` : ''}found`;
        if (state.group && groupById.get(state.group).title === 'Other') title = `${countFound(list)} of ${list.length} others found`;
    } else if (v.name === 'cat') { const l = locsByCat.get(v.cat); title = `${countFound(l)} of ${l.length} ${plural(catById.get(v.cat)).toLowerCase()} found`; }
    if (!full) { const t = head.querySelector('h1, h2'); if (t && title) t.textContent = title; return; }

    if (v.name === 'home') {
        const clear = el('button', { type: 'button', 'aria-label': 'Clear search', hidden: !query, onclick: () => { input.value = ''; type(); input.focus(); } }, icon('x', 18));
        const input = el('input', { type: 'search', placeholder: 'Search locations', 'aria-label': 'Search locations', autocomplete: 'off', enterkeyhint: 'search' });
        input.value = query;
        let timer;
        const type = () => { query = input.value; clear.hidden = !query; clearTimeout(timer); timer = setTimeout(() => { renderBody(); refreshPins(); }, 90); };   // 90 ms pause before searching
        input.addEventListener('input', type);
        input.addEventListener('focus', () => { if (PHONE.matches) setSnap('full'); });
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(timer); renderBody(); $('#body .loc__main')?.click(); } });
        head.replaceChildren(handle(), el('div', { class: 'head__row' }, el('h1', { class: 'num' }, title), collapse()), el('div', { class: 'search' }, icon('search', 18), input, clear));
    } else if (v.name === 'cat') {
        head.replaceChildren(handle(), el('div', { class: 'head__row' }, roundBtn('back', 'Back', back), el('h2', { class: 'num' }, title), collapse()));
    } else {
        const cat = catById.get(locById.get(v.id).cat);
        head.replaceChildren(handle(), el('div', { class: 'head__row' }, roundBtn('back', 'Back', back), el('div', { class: 'kind', style: 'flex:1' }, glyph(cat, 20), cat.title), collapse()));
    }
}

function locRow(loc, { showCat = false } = {}) {
    const on = isFound(loc.id), sub = showCat ? catById.get(loc.cat).title : hint(loc);
    return el('div', { class: `loc${on ? ' is-found' : ''}`, 'data-loc': loc.id },
        el('button', { type: 'button', class: 'loc__main', onclick: () => openDetail(loc.id) }, thumb(loc),
            el('span', { class: 'loc__text' }, el('span', { class: 'loc__title' }, loc.title), sub ? el('span', { class: 'loc__sub' }, sub) : null)),
        el('button', { type: 'button', class: 'tick', 'aria-pressed': String(on), 'aria-label': `Found: ${loc.title}`, onclick: () => setFound(loc.id, !isFound(loc.id)) }, el('span', {}, icon('check', 16))));
}
function nothing(msg, action, onclick) { return el('div', { class: 'empty' }, msg, action ? el('button', { type: 'button', onclick }, action) : null); }
const showFound = () => { state.hideFound = false; changed(); renderBody(); };

function renderBody({ keep = false } = {}) {
    const v = view(), body = $('#body'), top = body.scrollTop, focusKey = document.activeElement?.dataset?.key;
    let kids = [];
    if (v.name === 'home' && query.trim()) {
        const hits = searchHits();
        kids = hits.length ? hits.slice(0, MAX_RESULTS).map((l) => locRow(l, { showCat: true })) : [nothing(`Nothing matches "${query.trim()}".`, state.hideFound ? 'Include found locations' : null, showFound)];
    } else if (v.name === 'home') {
        const bulk = el('div', { class: 'sec' }, el('h3', {}, 'Pins on the map'), el('span', {},
            el('button', { type: 'button', 'data-key': 'all', onclick: () => { groupCats().forEach((c) => state.hidden.delete(c)); changed(); } }, 'Show all'),
            el('button', { type: 'button', 'data-key': 'none', onclick: () => { groupCats().forEach((c) => state.hidden.add(c)); changed(); } }, 'Hide all')));
        kids = [bulk, ...DATA.groups.filter((g) => !state.group || g.id === state.group).flatMap((g) => [
            state.group ? null : el('div', { class: 'sec' }, el('h3', {}, g.title)),
            ...g.categories.map(catRow)])].filter(Boolean);
    } else if (v.name === 'cat') {
        const all = locsByCat.get(v.cat), list = all.filter((l) => !(state.hideFound && isFound(l.id)));
        if (!keep || !v.order) v.order = [...all].sort((a, b) => isFound(a.id) - isFound(b.id)).map((l) => l.id);   // unfound first; ticking doesn't move rows
        const show = new Set(list.map((l) => l.id));
        kids = list.length ? v.order.filter((id) => show.has(id)).map((id) => locRow(locById.get(id))) : [nothing('You found all of these.', 'Show found locations', showFound)];
    } else kids = detail(locById.get(v.id));
    body.replaceChildren(...kids);
    body.classList.remove('is-entering');
    if (keep) { body.scrollTop = top; if (focusKey) body.querySelector(`[data-key="${focusKey}"]`)?.focus(); return; }
    body.scrollTop = 0;
    [...body.children].slice(0, 9).forEach((n, i) => { n.style.animationDelay = `${i * 22}ms`; });   // 22 ms between rows
    [...body.children].slice(9).forEach((n) => { n.style.animation = 'none'; });
    void body.offsetWidth; body.classList.add('is-entering');
}
function catRow(cid) {
    const cat = catById.get(cid), all = locsByCat.get(cid), f = countFound(all), off = state.hidden.has(cid);
    return el('div', { class: `cat${off ? ' is-hidden' : ''}` },
        el('button', { type: 'button', class: 'cat__main', 'data-key': `c${cid}`, onclick: () => { go({ name: 'cat', cat: cid }); fitWhole(); } },
            el('span', { class: 'cat__ico' }, ring(44, f / all.length, colorOf(cat)), glyph(cat, 20)),
            el('span', {}, el('span', { class: 'cat__name' }, plural(cat)), el('span', { class: 'cat__sub num' }, `${f} of ${all.length} found`))),
        el('button', { type: 'button', class: 'icon-btn', 'data-key': `e${cid}`, 'aria-pressed': String(!off), 'aria-label': `${plural(cat)} on the map`, title: off ? 'Show on the map' : 'Hide from the map',
            onclick: () => { off ? state.hidden.delete(cid) : state.hidden.add(cid); changed(); } }, icon(off ? 'eye-off' : 'eye')));
}

function pictures(loc) {
    const p = PHOTOS[loc.id];
    if (!p && !loc.media.length) return null;
    const open = (e) => photo(e.currentTarget.querySelector('img').currentSrc);
    const box = el('figure', { class: 'photos' });
    if (p) {
        const img = el('img', { src: `img/${loc.id}.webp`, width: p.w, height: p.h, alt: `${loc.title} in the game` });
        const btn = el('button', { type: 'button', 'aria-label': 'Open photo', onclick: open }, img), credit = el('figcaption', {}, 'From the ', el('a', { href: p.page, target: '_blank', rel: 'noopener noreferrer' }, 'L.A. Noire Wiki'));
        let tries = 0;
        img.addEventListener('error', () => {               // local copy missing: use the wiki's, and if that fails too, show the bigger map instead
            if (!tries++) { img.referrerPolicy = 'no-referrer'; img.src = p.src; return; }
            btn.remove(); credit.remove();
            if (!loc.media.length) { box.remove(); document.querySelector('.city')?.replaceWith(cityMap(loc, true)); }
        });
        box.append(btn, credit, ...loc.media.map(extra));      // the extra ones come from MapGenie, so the credit stays with the first
    } else box.append(...loc.media.map(extra));
    function extra(src) { return el('button', { type: 'button', 'aria-label': 'Open photo', onclick: open }, el('img', { src, alt: loc.title })); }
    return box;
}
function detail(loc) {
    const q = (s) => (s.wiki ? loc.title : `L.A. Noire ${loc.title} ${GUIDE_SUFFIX[catById.get(loc.cat).title] || catById.get(loc.cat).title}`);
    let desc = null;
    if (loc.desc) {
        desc = el('div', { class: 'desc' }); desc.innerHTML = md.render(loc.desc);      // html is off in markdown-it, so notes can't inject markup
        desc.querySelectorAll('a').forEach((a) => {
            const m = /[?&]locationIds=(\d+)/.exec(a.getAttribute('href') || '');
            if (m && locById.has(+m[1])) { a.href = `?locationIds=${m[1]}`; a.addEventListener('click', (e) => { e.preventDefault(); openDetail(+m[1]); }); }
            else { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
        });
    }
    return [
        el('h2', { class: 'detail__title', tabindex: '-1' }, loc.title),
        pictures(loc),
        desc,
        cityMap(loc, !PHOTOS[loc.id] && !loc.media.length),
        el('div', { class: 'guides' }, el('span', {}, 'Look it up'), GUIDE_SITES.map((s) => el('a', { class: 'pill', href: s.url.replace('{q}', encodeURIComponent(q(s))), target: '_blank', rel: 'noopener noreferrer' }, s.label))),
    ].filter(Boolean);
}
function renderFoot() {
    const v = view(), foot = $('#foot');
    foot.hidden = v.name !== 'detail';
    if (foot.hidden) return;
    const on = isFound(v.id), had = foot.contains(document.activeElement) && document.activeElement.classList.contains('btn');
    foot.replaceChildren(
        el('button', { type: 'button', class: 'btn', 'aria-pressed': String(on), onclick: () => setFound(v.id, !on) }, on ? icon('check') : null, on ? 'Found' : 'Mark as found'),
        roundBtn('link', 'Copy link', () => copyLink(v.id)));
    if (had) foot.querySelector('.btn').focus();
}
function copyLink(id) {
    const url = `${LIVE_URL}?locationIds=${id}`;
    (navigator.clipboard?.writeText(url) ?? Promise.reject()).then(() => toast('Link copied')).catch(() => prompt('Copy this link:', url));
}
function photo(src) {
    const from = document.activeElement;
    const box = el('button', { type: 'button', class: 'viewer', 'aria-label': 'Close photo', onclick: () => { box.remove(); from?.focus(); } }, el('img', { src, alt: '' }));
    document.body.append(box); box.focus();
}

function setClosed(on) {
    state.closed = on; save();
    document.body.classList.toggle('is-panel-closed', on); measure();
    map.easeTo({ padding: pad(), duration: CALM.matches ? 0 : 280 });
    (on ? $('#reopen') : $('.collapse'))?.focus({ preventScroll: true });
}
$('#reopen').onclick = () => setClosed(false);

// ---------- Phone sheet: drag the top of the panel, or tap the handle ----------
let snap = 'half';
const sheetPx = (s) => Math.round(s === 'peek' ? SHEET.peek : s === 'full' ? innerHeight - SHEET.top : innerHeight * SHEET.half);
const sheetParts = [panelEl, $('.ctl'), $('#note'), $('.maplibregl-ctrl-bottom-right')];      // everything that sits on or above the sheet
function setSheet(px) { for (const n of sheetParts) n.style.setProperty('--sheet', `${px}px`); shines.forEach((g) => { if (g.corner < Infinity) g.box = null; }); if (GL.on) stir(); }
function setSnap(s) {
    snap = s;
    setSheet(sheetPx(s));
    document.body.classList.toggle('is-full', s === 'full');
}
{
    const head = $('#head'), panel = $('#panel');
    let d = null, dragged = false;
    head.addEventListener('pointerdown', (e) => { dragged = false; if (PHONE.matches && e.isPrimary) d = { y: e.clientY, h: sheetPx(snap), t: performance.now(), on: false }; });
    window.addEventListener('pointermove', (e) => {
        if (!d) return;
        const dy = d.y - e.clientY;
        if (!d.on && Math.abs(dy) < 8) return;                    // 8 px before a touch counts as a drag
        d.on = dragged = true; panel.classList.add('is-dragging');
        d.now = Math.max(SHEET.peek - 20, Math.min(sheetPx('full'), d.h + dy));
        setSheet(d.now);
    });
    const end = (e) => {
        if (!d) return;
        const g = d; d = null; panel.classList.remove('is-dragging');
        if (!g.on) return;
        const order = ['peek', 'half', 'full'], speed = (g.y - e.clientY) / (performance.now() - g.t);   // px per ms
        let to = order.reduce((a, b) => (Math.abs(sheetPx(b) - g.now) < Math.abs(sheetPx(a) - g.now) ? b : a));
        if (Math.abs(speed) > 0.5 && to === snap) to = order[Math.max(0, Math.min(2, order.indexOf(snap) + Math.sign(speed)))];   // quick flick = next stop
        setSnap(to);
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    head.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);   // a drag is not a tap
}
addEventListener('resize', () => setSnap(snap));

// ---------- Menu ----------
function setMenu(open) { $('#menu').hidden = !open; $('#menu-btn').setAttribute('aria-expanded', String(open)); disarm(); renderSaves(false); renderLink(false); renderSaved(); if (open) $('#menu button:not([hidden])').focus({ preventScroll: true }); }
const disarm = () => { $('#clear').classList.remove('is-armed'); $('#clear span').textContent = 'Clear progress'; };
$('#menu-btn').onclick = () => setMenu($('#menu').hidden);
document.addEventListener('pointerdown', (e) => { if (!$('#menu').hidden && !e.target.closest('#menu, #menu-btn')) setMenu(false); });
$('#tint').onclick = () => { state.tint = !state.tint; save(); paintGlass(); };      // the menu stays open, so you can compare
$('#online').onclick = () => {
    const m = online();
    if (m.off) { setOnline(m.drop ? { drop: m.drop } : {}); syncOnline(); return; }
    if (!confirm('Turn off online saving?\n\nYour online copy is deleted. Progress stays in this browser, and linked devices keep their own.')) return;
    setOnline({ off: true, ...((m.key || m.drop) && { drop: m.key || m.drop }) }); renderLink(false); syncOnline();
};
$('#link').onclick = () => renderLink($('#link-box').hidden);
$('#copy-link').onclick = async () => { const url = await linkUrl(); try { await navigator.clipboard.writeText(url); setMenu(false); toast('Link copied. Open it on your other device'); } catch { prompt('Copy this link:', url); } };
$('#earlier').onclick = () => renderSaves($('#saves').hidden);
$('#export').onclick = () => {
    const url = URL.createObjectURL(new Blob([packFile()], { type: 'application/json' }));
    el('a', { href: url, download: `lockhart-progress-${new Date().toISOString().slice(0, 10)}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); setMenu(false); toast('Progress exported');
};
$('#import').addEventListener('change', async (e) => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    setMenu(false);
    let next = {}; try { next = readFile(await file.text()); } catch { /* not one of ours */ }
    const n = Object.keys(next).length;
    if (n) replaceProgress(next, `Imported ${n} found locations`, 'Before an import'); else toast('That file has no Lockhart progress in it');
});
$('#clear').onclick = () => {
    if (!$('#clear').classList.contains('is-armed')) { $('#clear').classList.add('is-armed'); $('#clear span').textContent = 'Tap again to clear'; return; }
    setMenu(false); replaceProgress({}, 'Progress cleared', 'Before clearing');
};

document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if ($('.viewer')) $('.viewer').click();
    else if (!$('#menu').hidden) { setMenu(false); $('#menu-btn').focus(); }
    else if (query && view().name === 'home') { query = ''; render(); $('.search input').focus(); }
    else back();
});

// ---------- Start ----------
document.body.classList.toggle('is-panel-closed', state.closed);
setSnap('half');
render();
map.setPadding(pad());
if (!hadState && online().key) setOnline({ ...online(), rev: 0, base: foundIds() });      // progress here got lost or damaged: take the online copy, don't overwrite it
renderSaved(); openLink(); syncOnline();
indexedDB.deleteDatabase('lockhart');                       // left over from the old "Save to a file"
if (address.has('fps')) {                                     // add ?fps to the address: shows how smooth this device really runs it
    const box = el('div', { style: 'position:fixed;z-index:99;left:8px;top:45%;padding:6px 10px;border-radius:8px;background:#000c;color:#fff;font:600 13px/1.4 monospace;white-space:pre;pointer-events:none' }); document.body.append(box);
    let from = performance.now(), last = from, n = 0, slow = 0;
    requestAnimationFrame(function count(t) { n++; slow = Math.max(slow, t - last); last = t; if (t - from > 700) { box.textContent = `${Math.round(n * 1000 / (t - from))} fps\nslowest ${Math.round(slow)} ms\n${GL.on ? 'new' : 'old'} glass`; from = t; n = slow = 0; } requestAnimationFrame(count); });
}
})();
