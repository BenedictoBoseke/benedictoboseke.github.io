/**
 * Portfolio content — edit PORTFOLIO_SECTIONS to update your data.
 *
 * Background: by default a section owns a soft GLOW of three blurred colour
 * blobs (`glow: [colourA, colourB, colourC]`) that crossfade as you switch.
 * A section can instead run a local video full-bleed behind the list, scaled to
 * cover the viewport, muted, looped and paused whenever it is not on screen.
 *   glow:     ['#8fd3ef', '#0b5fa8', '#6e2442']  fallback / underlay light
 *   video:    'asset/video/clip.mp4'             landscape / desktop clip
 *   videoPortrait: 'asset/video/clip-vertical.mp4'  optional portrait cut for phones
 *   poster:   'asset/video/clip.webp'            still shown until the clip paints
 *   posterPortrait: 'asset/video/clip-vertical.webp'  still for the portrait cut
 *   images:   ['a.jpg', ...]                     optional hard-cut slideshow
 *   bright:   true                               dims the background in detail view
 *
 * Clip spec for backgrounds: 720p landscape / 720×1280 portrait, 30 fps, no audio
 * track, H.264 MP4 with +faststart. Keep each file as small as the footage allows
 * (aim < 2–4 MB); see README for the ffmpeg command.
 */
const PORTFOLIO_SECTIONS = [
    {
        id: 'experiences',
        label: 'Experiences',
        meta: 'Section: Experiences',
        glow: ['#8fd3ef', '#0b5fa8', '#6e2442'],
        lead: 'In the industry for 3 years and still counting, hunting and expanding the scope whilst currently working in the third largest multinational private bank in Indonesia with a focus on Defensive Cyber Security, more details <a href="https://www.linkedin.com/in/benedictoruatta/" target="_blank" rel="noopener noreferrer">here</a>.'
    },
        {
        id: 'certifications',
        label: 'Certifications',
        meta: 'Section: Certifications',
        glow: ['#e6ac63', '#93407e', '#1d63b0'],
        lead: '<span class="media-layer__title">Currently holding, but not limited to,',
        entries: [
            { title: 'Certified Defensive Security Analyst (CDSA) · HackTheBox',     description: 'A heavily technical defense-based certification focusing on real-world applications — Obtained in 2026.' },
            { title: 'Certified in Cybersecurity (CC) · ISC2', description: 'Introduction to the field that teaches the pillars of cybersecurity — Obtained in 2024.' }
        ]
    },
    {
        id: 'helios-one',
        label: 'Helios One',
        meta: 'Project: Helios One',
        glow: ['#46d6ab', '#1b74d2', '#0b3c58'],
        video: 'asset/video/helios-one.mp4',                       // 16:9 landscape cut
        videoPortrait: 'asset/video/helios-one-vertical.mp4',      // 9:16 cut for phones
        poster: 'asset/video/helios-one.webp',
        posterPortrait: 'asset/video/helios-one-vertical.webp',
        bright: true,                            // light footage: dim more in detail view
        lead: 'Real-time vulnerability & threat intelligence tracker, gathering the latest CVEs, KEV (Known Exploited Vulnerabilities) and news throughout countries. Still in development with further features and improvements to come'
    },
    {
        id: 'la-noire',
        label: 'Lockhart',
        meta: 'Project: L.A. Noire',
        glow: ['#fbb041', '#7a3b1d', '#1f3a4d'],
        video: 'asset/video/la-noire.mp4',                         // screen recording of the map
        videoPortrait: 'asset/video/la-noire-vertical.mp4',        // 9:16 cut for phones
        poster: 'asset/video/la-noire.webp',
        posterPortrait: 'asset/video/la-noire-vertical.webp',
        lead: 'had an itch about good and creative visual designs i found across the internet, so I use this website as a playground to scratch that itch. This also happens to be a collectible tracker for the game L.A. Noire by Rockstar Games'
    }
];

/* Fallback glow if a section defines none */
const DEFAULT_GLOW = ['#a5d7e8', '#02386e', '#542230'];

/* ── Motion constants (timings measured from honest.fi with REA) ───────── */
// Tweak these freely; CSS durations live in style/home.css.
const ITEM_STAGGER_MS      = 60;    // list rise-in stagger per row (0 = all at once)
const CLOSE_DELAY_MS       = 200;   // caption blur-out head start before list returns (higher = list waits longer)
const RETURN_SEQUENCE_MS   = 2600;  // lifetime of .is-returning (staggered chrome)
const WHEEL_CLOSE_PX       = 160;   // wheel travel needed to close (higher = harder to close by scrolling)
const SWIPE_CLOSE_PX       = 70;    // touch travel needed to close (higher = longer swipe)
const GESTURE_GAP_MS       = 150;   // pause that separates two wheel gestures
const PULL_MAX_PX          = 28;    // max --pull value; scales every pull effect in CSS (text lift, ring, X spin)
const SLIDE_MS             = 400;   // slideshow frame interval (ms per image)
const TRACK_IDLE_FRAMES    = 20;    // stop scroll rAF loop after this many still frames
const LAYER_FADE_OUT_MS    = 1100;  // how long the outgoing glow keeps drifting before it stops
const DRAG_GLIDE_MS        = 220;   // momentum after mouse-drag release (higher = flings further)
const DRAG_RELEASE_IDLE_MS = 80;    // release after holding still = no momentum
const DRAG_MAX_VELOCITY    = 2;     // px/ms clamp for momentum
const VIDEO_DWELL_MS       = 200;   // stay on a row this long before its video downloads (flicking past costs nothing)

/* ── DOM ───────────────────────────────────────────────────────────────── */
const body         = document.body;
const mediaStack   = document.getElementById('media-stack');
const list         = document.getElementById('list');
const aboutSection = document.getElementById('about-view');
const nameLabel    = document.getElementById('name-label');
const aboutLabel   = document.getElementById('about-label');
const closeBtn     = document.getElementById('close-btn');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover      = window.matchMedia('(hover: hover)').matches;
const LIGHT         = window.matchMedia('(pointer: coarse), (max-width: 820px)');   // phones and tablets; same query as in home.css

/* ── Build list rows + media layers from data ─────────────────────────── */
function el(tag, className, html) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (html !== undefined) node.innerHTML = html;
    return node;
}

/* ── Responsive clip variant ──────────────────────────────────────────────
   Phones in portrait get a vertical cut so the footage isn't centre-cropped to a
   sliver; everything else gets the landscape cut. Change the query here if you
   want the portrait clip to kick in at a different width. */
const PORTRAIT_CLIP = window.matchMedia('(max-width: 820px) and (orientation: portrait)');

function wantedClip(video) {
    return (PORTRAIT_CLIP.matches && video.dataset.srcPortrait) || video.dataset.srcLandscape;
}

function wantedPoster(img) {
    return (PORTRAIT_CLIP.matches && img.dataset.srcPortrait) || img.dataset.srcLandscape;
}

// Builds one full-screen background layer + its detail caption for a section.
// Markup: .media-layer > .media-layer__frame (video | images | gradient)
//                      > .media-layer__caption (p, entries list, meta label)
function buildLayer(section) {
    const layer = el('div', 'media-layer');
    layer.dataset.work = section.id;
    if (section.bright) layer.classList.add('media-layer--bright');

    const frame = el('div', 'media-layer__frame');
    const images = section.images || [];

    // Local video clip, drawn UNDER the layer contents. src is only attached the
    // first time the section becomes visible (see playLayer) so nothing downloads
    // until it is needed.
    if (section.video) {
        const video = document.createElement('video');
        video.className = 'media-layer__video';
        video.dataset.srcLandscape = section.video;
        video.dataset.srcPortrait = section.videoPortrait || '';
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = 'none';
        video.setAttribute('muted', '');
        video.setAttribute('playsinline', '');
        video.setAttribute('tabindex', '-1');
        video.setAttribute('aria-hidden', 'true');
        // Hide the poster whenever a clip is actually painting (re-armed on every
        // src swap in refreshClipVariant, so rotating never flashes black).
        video.addEventListener('playing', () => {
            frame.classList.add('media-layer__frame--playing');
        });
        frame.appendChild(video);

        if (section.poster) {
            const poster = document.createElement('img');
            poster.className = 'media-layer__poster-img';
            poster.dataset.srcLandscape = section.poster;
            poster.dataset.srcPortrait = section.posterPortrait || '';
            poster.decoding = 'async';           // src is set later, see loadPoster
            poster.alt = '';
            poster.draggable = false;
            frame.appendChild(poster);
        }
        frame.classList.add('media-layer__frame--video');
    }

    if (images.length) {
        images.forEach((src, i) => {
            const img = el('img', 'media-layer__media');
            img.alt = '';
            img.draggable = false;
            // First frame loads now; the rest only when the slideshow first plays.
            if (i === 0) img.src = src;
            else img.dataset.src = src;
            frame.appendChild(img);
        });
    } else if (!section.video) {
        // Glow: three blurred blobs. Positions/sizes live in CSS; only the
        // colours come from the data so each section has its own light.
        // Skipped when a video clip is set — the clip is the background.
        const glow = el('div', 'media-layer__glow');
        const colours = section.glow || DEFAULT_GLOW;
        ['a', 'b', 'c'].forEach((slot, i) => {
            const blob = el('div', `glow-blob glow-blob--${slot}`);
            blob.dataset.colour = colours[i] || DEFAULT_GLOW[i];
            blob.appendChild(el('canvas', 'glow-blob__light'));
            glow.appendChild(blob);
        });
        frame.appendChild(glow);
    }

    const caption = el('div', 'media-layer__caption');
    caption.appendChild(el('p', 'reveal', section.lead || ''));

    if (section.entries && section.entries.length) {
        const ul = el('ul', 'media-layer__entries reveal');
        ul.setAttribute('aria-label', `${section.label} highlights`);
        section.entries.forEach((entry) => {
            const li = el('li', 'media-layer__entry');
            const t = el('span', 'media-layer__entry-title');
            t.textContent = entry.title;
            const d = el('span', 'media-layer__entry-desc');
            d.textContent = entry.description;
            li.append(t, d);
            ul.appendChild(li);
        });
        caption.appendChild(ul);
    }

    if (section.meta) {
        const meta = el('span', 'media-layer__meta reveal');
        meta.textContent = section.meta;
        caption.appendChild(meta);
    }

    layer.append(frame, caption);
    return layer;
}

// Create one background layer and one list row per section.
PORTFOLIO_SECTIONS.forEach((section, i) => {
    mediaStack.appendChild(buildLayer(section));

    const item = el('div', 'list__item');
    item.dataset.work = section.id;
    item.tabIndex = 0;
    item.setAttribute('role', 'button');
    item.style.setProperty('--item-delay', `${i * ITEM_STAGGER_MS}ms`);
    const inner = el('span', 'list__item-inner');
    inner.textContent = section.label;
    item.appendChild(inner);
    list.appendChild(item);
});

const items       = Array.from(list.querySelectorAll('.list__item'));
const layers      = Array.from(mediaStack.querySelectorAll('.media-layer'));
const layerByWork = new Map(layers.map((layer) => [layer.dataset.work, layer]));

/* ── Glow pictures ────────────────────────────────────────────────────────
   Each blob is a colour that fades out towards its edge, then blurred. That
   result is always round, so it is enough to work out its strength from the
   centre outwards once, and draw it into a tiny canvas that CSS stretches. */
const GLOW_PX = 128;                 // canvas size; the glow is so soft that more isn't visible
const GLOW_FADE = [[0, 1], [0.42, 0.55], [0.72, 0]];   // [distance from centre, strength], 1 = the blob's corner

function glowStrength(at) {
    for (let i = 1; i < GLOW_FADE.length; i++) {
        const [a, from] = GLOW_FADE[i - 1], [b, to] = GLOW_FADE[i];
        if (at <= b) return from + (to - from) * (at - a) / (b - a);
    }
    return 0;
}

// Strength of the blurred blob at `r` px from its centre: the average of everything around that point.
function blurredStrength(r, radius, blur) {
    const STEPS = 26, TURNS = 20, reach = blur * 3;
    let sum = 0, all = 0;
    for (let i = 0; i < STEPS; i++) {
        const d = (i + 0.5) / STEPS * reach, weight = d * Math.exp(-d * d / (2 * blur * blur));
        for (let k = 0; k < TURNS; k++) {
            const from = Math.hypot(r + d * Math.cos((k + 0.5) / TURNS * Math.PI), d * Math.sin((k + 0.5) / TURNS * Math.PI));
            sum += from < radius ? weight * glowStrength(from / (radius * Math.SQRT2)) : 0;
            all += weight;
        }
    }
    return sum / all;
}

const glowFades = new Map();         // sections share the same three blob sizes, so each is worked out once

function paintGlow() {
    glowFades.clear();
    mediaStack.querySelectorAll('.glow-blob').forEach((blob) => {
        const size = blob.offsetWidth, blur = parseFloat(getComputedStyle(blob).getPropertyValue('--glow-blur')) || 70;
        const canvas = blob.firstElementChild, full = size + blur * 6;
        canvas.style.width = canvas.style.height = `${full}px`;
        if (!glowFades.has(size)) glowFades.set(size, Array.from({ length: 33 }, (_, i) => blurredStrength(i / 32 * full / 2, size / 2, blur)));
        canvas.width = canvas.height = GLOW_PX;
        const ctx = canvas.getContext('2d'), half = GLOW_PX / 2, fade = ctx.createRadialGradient(half, half, 0, half, half, half);
        glowFades.get(size).forEach((a, i) => fade.addColorStop(i / 32, `rgba(0, 0, 0, ${i === 32 ? 0 : a.toFixed(4)})`));
        ctx.fillStyle = fade;
        ctx.fillRect(0, 0, GLOW_PX, GLOW_PX);
        ctx.globalCompositeOperation = 'source-in';   // keep the fade, swap black for the blob's colour
        ctx.fillStyle = blob.dataset.colour;
        ctx.fillRect(0, 0, GLOW_PX, GLOW_PX);
    });
}

/* ── Slideshows ───────────────────────────────────────────────────────── */
const slideshows = new Map();

layers.forEach((layer) => {
    const frame  = layer.querySelector('.media-layer__frame');
    const frames = Array.from(frame.querySelectorAll('img.media-layer__media'));
    if (frames.length < 2) return;
    frame.classList.add('has-slideshow');
    frames.forEach((img, i) => img.classList.toggle('is-shown', i === 0));
    slideshows.set(layer, { frames, i: 0, timer: null, loaded: false });
});

const isFrameReady = (img) => img.complete && img.naturalWidth > 0;

function startSlideshow(layer) {
    const show = slideshows.get(layer);
    if (!show || show.timer !== null || reducedMotion) return;
    if (!show.loaded) {
        show.loaded = true;
        show.frames.forEach((img) => {
            if (!img.dataset.src) return;
            img.src = img.dataset.src;
            delete img.dataset.src;
        });
    }
    show.timer = setInterval(() => {
        // Advance to the next frame that has actually decoded; never flash a blank.
        const n = show.frames.length;
        for (let step = 1; step < n; step++) {
            const next = (show.i + step) % n;
            if (!isFrameReady(show.frames[next])) continue;
            show.frames[show.i].classList.remove('is-shown');
            show.i = next;
            show.frames[next].classList.add('is-shown');
            return;
        }
    }, SLIDE_MS);
}

function stopSlideshow(layer) {
    const show = slideshows.get(layer);
    if (!show || show.timer === null) return;
    clearInterval(show.timer);
    show.timer = null;
}

/* ── Layer playback ───────────────────────────────────────────────────── */
const parkTimers = new Map();
const dwellTimers = new Map();

// Posters wait until the page itself is up (see boot), or until their row is reached.
function loadPoster(layer) {
    const poster = layer.querySelector('.media-layer__poster-img');
    if (!poster) return;
    const src = wantedPoster(poster);
    if (poster.getAttribute('src') !== src) poster.src = src;
}

function startVideo(layer, video) {
    dwellTimers.delete(layer);
    const src = wantedClip(video);                // landscape or phone cut
    if (video.dataset.activeSrc !== src) {        // first activation, or the variant flipped
        video.src = src;
        video.dataset.activeSrc = src;
        video.preload = 'auto';
        video.load();
    }
    // Reduced motion: keep the poster still instead of looping footage (WCAG 2.2.2).
    if (reducedMotion || (LIGHT.matches && mode === 'about')) return;
    video.play().catch(() => {});                 // muted autoplay; a rejection just leaves the poster
}

function playLayer(layer) {
    clearTimeout(parkTimers.get(layer));
    parkTimers.delete(layer);
    startSlideshow(layer);
    layer.classList.add('is-glowing');   // resumes the blob drift animation

    const video = layer.querySelector('.media-layer__video');
    if (!video) return;
    loadPoster(layer);
    clearTimeout(dwellTimers.get(layer));
    if (video.dataset.activeSrc) startVideo(layer, video);
    else dwellTimers.set(layer, setTimeout(startVideo, VIDEO_DWELL_MS, layer, video));
}

function pauseLayer(layer) {
    clearTimeout(parkTimers.get(layer));
    parkTimers.delete(layer);
    clearTimeout(dwellTimers.get(layer));
    dwellTimers.delete(layer);
    stopSlideshow(layer);
    layer.classList.remove('is-glowing');   // pauses the blob drift when hidden

    const video = layer.querySelector('.media-layer__video');
    if (video) video.pause();
}

// Outgoing layer keeps moving while it fades; at most one layer is ever parked.
function parkLayer(layer) {
    parkTimers.forEach((_, other) => pauseLayer(other));
    clearTimeout(dwellTimers.get(layer));
    dwellTimers.delete(layer);
    parkTimers.set(layer, setTimeout(() => pauseLayer(layer), LAYER_FADE_OUT_MS));
}

/* ── Input modality ───────────────────────────────────────────────────────
   Programmatic focus (moving focus into the caption, or back to the list on
   close) should only be visible when the user is on the keyboard. Otherwise the
   list row gets a focus ring after an ordinary mouse click. */
let keyboardMode = false;

['pointerdown', 'mousedown', 'touchstart'].forEach((type) => {
    window.addEventListener(type, () => { keyboardMode = false; }, { capture: true, passive: true });
});

window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' || e.key === 'Escape' || e.key === 'Enter' || e.key === ' ' || e.key.startsWith('Arrow')) {
        keyboardMode = true;
    }
}, { capture: true });

/* ── Active state ─────────────────────────────────────────────────────── */
let mode = 'list';               // 'list' | 'detail' | 'about'
let scrollActiveItem = items[0]; // row nearest the list's centre line
let hoverItem  = null;           // row under the mouse (overrides scroll)
let activeItem = null;
let activeWork = null;
let closeTimer = null;
let returnTimer = null;
let userScrolled = false;
let booted = false;

// Switch which background layer is visible (CSS does the crossfade).
function setActiveWork(work) {
    if (work === activeWork) return;
    const prevLayer = layerByWork.get(activeWork);
    const nextLayer = layerByWork.get(work);
    activeWork = work;
    if (prevLayer) {
        prevLayer.classList.remove('is-active');
        parkLayer(prevLayer);
    }
    nextLayer.classList.add('is-active');
    playLayer(nextLayer);
    syncInert();
    if (mode === 'detail') replayReveal(nextLayer);
}

// Light up one list row.
function setActiveItem(item) {
    if (item === activeItem) return;
    if (activeItem) activeItem.classList.remove('is-active');
    activeItem = item;
    activeItem.classList.add('is-active');
}

function recomputeActive() {
    const item = hoverItem || scrollActiveItem;
    setActiveItem(item);
    setActiveWork(item.dataset.work);
}

/* ── Scroll-centred tracking (rAF loop that idles itself out) ─────────── */
let itemCenters = [];

function measureItems() {
    itemCenters = items.map((item) => item.offsetTop + item.offsetHeight / 2);
}

function nearestItemIndex(scrollTop) {
    const centre = scrollTop + list.clientHeight / 2;
    let best = 0;
    let bestDist = Infinity;
    itemCenters.forEach((c, i) => {
        const d = Math.abs(c - centre);
        if (d < bestDist) { bestDist = d; best = i; }
    });
    return best;
}

function updateScrollActive() {
    const item = items[nearestItemIndex(list.scrollTop)];
    if (item === scrollActiveItem) return;
    scrollActiveItem = item;
    if (!hoverItem) recomputeActive();
}

let trackRaf = null;
let trackIdle = 0;
let lastScrollTop = -1;

function trackScroll() {
    const top = list.scrollTop;
    if (top === lastScrollTop) trackIdle++;
    else { trackIdle = 0; lastScrollTop = top; }
    updateScrollActive();
    if (trackIdle > TRACK_IDLE_FRAMES) { trackRaf = null; return; }
    trackRaf = requestAnimationFrame(trackScroll);
}

function startTracking() {
    trackIdle = 0;
    if (trackRaf !== null) return;
    lastScrollTop = -1;
    trackRaf = requestAnimationFrame(trackScroll);
}

function centerItem(item, behavior = 'auto') {
    list.scrollTo({
        top: item.offsetTop + item.offsetHeight / 2 - list.clientHeight / 2,
        behavior,
    });
}

/* ── Hover (mouse only; touch falls back to scroll-centre) ────────────── */
function clearHover() {
    if (!hoverItem) return;
    hoverItem = null;
    recomputeActive();
}

function attachHoverListeners() {
    list.addEventListener('pointermove', (e) => {
        if (dragging) return;
        if (e.pointerType !== 'mouse') { clearHover(); return; }
        const item = document.elementFromPoint(e.clientX, e.clientY)?.closest('.list__item') || null;
        if (item === hoverItem) return;
        hoverItem = item;
        recomputeActive();
    });
    list.addEventListener('pointerleave', clearHover);
    list.addEventListener('pointercancel', clearHover);
    list.addEventListener('touchstart', clearHover, { passive: true });
}

/* ── Modes ────────────────────────────────────────────────────────────── */
// Make hidden views unfocusable/unclickable so Tab only reaches what's visible.
function syncInert() {
    layers.forEach((layer) => {
        layer.inert = !(mode === 'detail' && layer.dataset.work === activeWork);
    });
    aboutSection.inert = mode !== 'about';
    list.inert         = mode !== 'list';   // hidden rows must not be tabbable in detail/about
    aboutLabel.inert   = mode !== 'list';
    closeBtn.inert     = mode === 'list';
    nameLabel.setAttribute('aria-expanded', String(mode === 'about'));
    aboutLabel.setAttribute('aria-expanded', String(mode === 'about'));
}

// Change view: toggles body.is-detail / body.is-about; CSS animates the rest.
function setMode(next) {
    clearTimeout(returnTimer);
    body.classList.remove('is-returning');
    if (next !== 'list') resetPullInstantly();
    wheelIgnoring = true;   // swallow the rest of whatever wheel gesture got us here
    wheelTravel = 0;
    mode = next;
    body.classList.toggle('is-detail', mode === 'detail');
    body.classList.toggle('is-about',  mode === 'about');
    if (LIGHT.matches) holdVideo(mode === 'about');
    syncInert();
}

// Restart CSS keyframes: drop the class, force reflow, add it back.
function replayReveal(root) {
    root.querySelectorAll('.reveal').forEach((node) => {
        node.classList.remove('reveal-play');
        void node.offsetWidth;
        node.classList.add('reveal-play');
    });
}

function cancelPendingClose() {
    if (closeTimer === null) return;
    clearTimeout(closeTimer);
    closeTimer = null;
}

// Open a section's caption over its background.
function openDetail(work, item) {
    cancelPendingClose();
    hoverItem = null;
    if (item) {
        scrollActiveItem = item;
        setActiveItem(item);
    }
    setActiveWork(work);
    setMode('detail');
    replayReveal(layerByWork.get(work));
    // Keyboard users need focus moved into the view; pointer users don't, and a
    // programmatic focus would paint a ring they never asked for.
    if (keyboardMode) closeBtn.focus({ preventScroll: true });
}

/* Phones: blurring the moving background behind About on every frame is too heavy. Take one small
   blurred picture of it instead, and hold the video while it is covered. Glows are soft already. */
const aboutStill = document.getElementById('about-still');
const STILL_W = 40;                  // px wide; smaller = blurrier

function paintAboutStill() {
    const layer = layerByWork.get(activeWork), video = layer.querySelector('.media-layer__video'), poster = layer.querySelector('.media-layer__poster-img');
    aboutStill.width = STILL_W;
    aboutStill.height = Math.round(STILL_W * window.innerHeight / window.innerWidth);
    const { width: w, height: h } = aboutStill, ctx = aboutStill.getContext('2d'), scale = w / window.innerWidth;
    const base = ctx.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, Math.hypot(w / 2, h * 0.58));   // same as .media-stack
    [[0, '#0a1f38'], [0.58, '#040b15'], [1, '#02050a']].forEach(([at, colour]) => base.addColorStop(at, colour));
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    if (video) {
        const pic = video.readyState > 1 ? video : poster, pw = pic.videoWidth || pic.naturalWidth, ph = pic.videoHeight || pic.naturalHeight;
        if (pw) {
            const tiny = document.createElement('canvas'), fit = Math.max(w / pw, h / ph);
            tiny.width = Math.ceil(w / 5); tiny.height = Math.ceil(h / 5);   // shrinking and stretching blurs on every browser
            const small = tiny.getContext('2d');
            small.imageSmoothingQuality = 'high';
            small.drawImage(pic, (w - pw * fit) / 10, (h - ph * fit) / 10, pw * fit / 5, ph * fit / 5);
            ctx.globalAlpha = 0.24;  // how bright the clip shows behind About
            if ('filter' in ctx) ctx.filter = 'blur(4px)';
            ctx.drawImage(tiny, -w * 0.1, -h * 0.1, w * 1.2, h * 1.2);
            ctx.filter = 'none';
        }
    } else {
        layer.querySelectorAll('.glow-blob').forEach((blob) => {
            const r = blob.firstElementChild.getBoundingClientRect();
            ctx.globalAlpha = 0.35 * getComputedStyle(blob).opacity;   // 0.35 = .is-about .media-layer__frame
            ctx.drawImage(blob.firstElementChild, r.left * scale, r.top * scale, r.width * scale, r.height * scale);
        });
    }
    ctx.globalAlpha = 1;
    if ('filter' in ctx) {           // richer colours, like the glass on desktop
        ctx.filter = 'saturate(1.5)';
        ctx.drawImage(aboutStill, 0, 0);
        ctx.filter = 'none';
    }
    ctx.fillStyle = 'rgba(4, 9, 17, 0.38)';      // same tint as .about-glass
    ctx.fillRect(0, 0, w, h);
}

function holdVideo(hold) {
    const video = layerByWork.get(activeWork).querySelector('.media-layer__video');
    if (!video?.dataset.activeSrc || reducedMotion) return;
    if (hold) video.pause();
    else if (video.paused) video.play().catch(() => {});
}

function openAbout() {
    cancelPendingClose();
    if (LIGHT.matches && mode !== 'about') paintAboutStill();
    setMode('about');
    replayReveal(aboutSection);
    if (keyboardMode) document.getElementById('about-lede').focus({ preventScroll: true });
}

// The reveal-blur animation may still be mid-flight; freeze its current filter
// inline so the closing blur(12px) transition starts from there, not from 0.
function startClosing() {
    const reveals = Array.from(
        layerByWork.get(activeWork).querySelectorAll('.media-layer__caption .reveal')
    );
    const current = reveals.map((node) => getComputedStyle(node).filter);
    reveals.forEach((node, i) => { node.style.filter = current[i]; });
    body.classList.add('is-closing');
    void body.offsetWidth;
    reveals.forEach((node) => node.style.removeProperty('filter'));
}

// Close detail/about. Detail gets a blur-out first, then the list returns
// in stages (.is-returning delays are in CSS).
function backToList() {
    if (closeTimer !== null) return;
    const wasDetail = mode === 'detail';
    if (wasDetail) startClosing();
    // Capture this now: by the time the timer fires, the focused control may be inert.
    const restoreFocus = keyboardMode && (
        document.activeElement === closeBtn ||
        document.activeElement === nameLabel ||
        document.activeElement === aboutLabel ||
        aboutSection.contains(document.activeElement) ||
        mediaStack.contains(document.activeElement)
    );
    closeTimer = setTimeout(() => {
        closeTimer = null;
        // Re-anchor the list on the opened row while it is still invisible, so a
        // tapped-but-not-centred row doesn't stay lit on touch devices.
        if (wasDetail) centerItem(scrollActiveItem);
        setMode('list');
        if (wasDetail) {
            body.classList.add('is-returning');
            returnTimer = setTimeout(() => body.classList.remove('is-returning'), RETURN_SEQUENCE_MS);
        }
        if (restoreFocus) activeItem?.focus({ preventScroll: true });
    }, CLOSE_DELAY_MS);
}

/* ── Pull-to-close (wheel + swipe drive --pull, then close) ───────────── */
let wheelTravel = 0;
let wheelIgnoring = true;
let lastWheelT = -Infinity;
let pullResetTimer = null;
let touchStartY = null;

// +1 = scrolling down closes; 0 = no pull gesture in list mode.
const closeDirection = () => (mode === 'list' ? 0 : 1);

// progress 0..1 → --pull 0..PULL_MAX_PX on <body>.
function setPull(progress) {
    const px = reducedMotion ? 0 : progress * PULL_MAX_PX;
    body.style.setProperty('--pull', px.toFixed(1));
}

function resetPullInstantly() {
    clearTimeout(pullResetTimer);
    const pulled = body.style.getPropertyValue('--pull');
    if (!pulled && !body.classList.contains('is-closing')) return;
    body.classList.add('is-pull-reset');
    body.style.removeProperty('--pull');
    body.classList.remove('is-closing');
    void body.offsetWidth;
    body.classList.remove('is-pull-reset');
}

function springBackLater() {
    clearTimeout(pullResetTimer);
    pullResetTimer = setTimeout(() => {
        if (closeTimer === null) setPull(0);
    }, GESTURE_GAP_MS * 2);
}

function pullToward(progress) {
    setPull(Math.min(progress, 1));
    if (progress < 1) return false;
    clearTimeout(pullResetTimer);
    backToList();
    return true;
}

window.addEventListener('wheel', (e) => {
    const gap = e.timeStamp - lastWheelT;
    lastWheelT = e.timeStamp;
    const dir = closeDirection();
    if (!dir || closeTimer !== null) return;
    // A new gesture only starts after a pause; trackpad inertia from the
    // scroll that opened the view is ignored.
    if (gap > GESTURE_GAP_MS) {
        wheelIgnoring = false;
        wheelTravel = 0;
    }
    if (wheelIgnoring) return;
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    if (Math.sign(dy) !== dir) {
        wheelTravel = 0;
        setPull(0);
        return;
    }
    wheelTravel += Math.abs(dy);
    springBackLater();
    if (pullToward(wheelTravel / WHEEL_CLOSE_PX)) wheelIgnoring = true;
}, { passive: true });

window.addEventListener('touchstart', (e) => {
    touchStartY = closeDirection() && e.touches.length === 1 ? e.touches[0].clientY : null;
}, { passive: true });

window.addEventListener('touchmove', (e) => {
    const dir = closeDirection();
    if (touchStartY === null || !dir || closeTimer !== null) return;
    const travel = (touchStartY - e.touches[0].clientY) * dir;
    if (pullToward(Math.max(travel, 0) / SWIPE_CLOSE_PX)) touchStartY = null;
}, { passive: true });

['touchend', 'touchcancel'].forEach((type) => {
    window.addEventListener(type, () => {
        if (touchStartY !== null && closeTimer === null) setPull(0);
        touchStartY = null;
    });
});

/* ── Click / keyboard wiring ──────────────────────────────────────────── */
function onActivateKey(node, action) {
    node.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        action();
    });
}

items.forEach((item) => {
    const open = () => openDetail(item.dataset.work, item);
    item.addEventListener('click', open);
    onActivateKey(item, open);
    item.addEventListener('focus', () => {
        if (mode !== 'list') return;
        centerItem(item, reducedMotion ? 'auto' : 'smooth');
    });
});

function toggleAbout() {
    if (mode === 'about') backToList();
    else openAbout();
}

// Native <button>s: Enter/Space already fire click.
[nameLabel, aboutLabel].forEach((node) => node.addEventListener('click', toggleAbout));

closeBtn.addEventListener('click', backToList);

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mode !== 'list') backToList();
});

// Clicking empty space closes; links still work.
aboutSection.addEventListener('click', (e) => {
    if (e.target.closest('a')) return;
    if (e.target.closest('.about__inner')) return;
    backToList();
});

mediaStack.addEventListener('click', (e) => {
    if (mode !== 'detail') return;
    if (e.target.closest('a')) return;
    backToList();
});

/* ── Mouse drag-to-scroll with momentum snap ──────────────────────────── */
let dragging = false;
let dragMoved = false;
let dragStartY = 0;
let dragStartScroll = 0;
let dragLastY = 0;
let dragLastT = 0;
let dragVelocity = 0;

list.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    dragging = true;
    dragMoved = false;
    dragStartY = dragLastY = e.clientY;
    dragStartScroll = list.scrollTop;
    dragLastT = e.timeStamp;
    dragVelocity = 0;
    e.preventDefault();
});

window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dy = e.clientY - dragStartY;
    if (!dragMoved && Math.abs(dy) > 3) {
        dragMoved = true;
        clearHover();
    }
    const dt = e.timeStamp - dragLastT;
    if (dt > 0) dragVelocity = 0.8 * ((e.clientY - dragLastY) / dt) + 0.2 * dragVelocity;
    dragLastY = e.clientY;
    dragLastT = e.timeStamp;
    list.scrollTop = dragStartScroll - dy;
});

window.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    if (!dragMoved) return;
    // If the release lands off the list no click reaches it; clear the flag after
    // the click would have fired so the next real click isn't swallowed.
    setTimeout(() => { dragMoved = false; }, 0);
    const idle = e.timeStamp - dragLastT > DRAG_RELEASE_IDLE_MS;
    const v = idle ? 0 : Math.max(-DRAG_MAX_VELOCITY, Math.min(DRAG_MAX_VELOCITY, dragVelocity));
    const projected = list.scrollTop - v * DRAG_GLIDE_MS;
    centerItem(items[nearestItemIndex(projected)], reducedMotion ? 'auto' : 'smooth');
});

window.addEventListener('pointercancel', () => { dragging = false; dragMoved = false; });

// A drag must not also count as a click on the row under the cursor.
list.addEventListener('click', (e) => {
    if (!dragMoved) return;
    e.preventDefault();
    e.stopPropagation();
    dragMoved = false;
}, true);

/* ── Swap clip when the device rotates or crosses the portrait breakpoint ── */
function refreshClipVariant() {
    layers.forEach((layer) => {
        loadPoster(layer);

        const video = layer.querySelector('.media-layer__video');
        if (!video || !video.dataset.activeSrc) return;   // not loaded yet: playLayer handles it
        const src = wantedClip(video);
        if (src === video.dataset.activeSrc) return;
        const wasPlaying = !video.paused;
        video.closest('.media-layer__frame').classList.remove('media-layer__frame--playing');   // show new poster while loading
        video.dataset.activeSrc = src;
        video.src = src;
        video.load();
        if (wasPlaying && layer.classList.contains('is-active')) video.play().catch(() => {});
    });
}

if (PORTRAIT_CLIP.addEventListener) PORTRAIT_CLIP.addEventListener('change', refreshClipVariant);
else PORTRAIT_CLIP.addListener(refreshClipVariant);   // Safari < 14

/* ── Boot ─────────────────────────────────────────────────────────────── */
paintGlow();
setActiveWork(items[0].dataset.work);
setActiveItem(items[0]);
syncInert();

let lastWidth = window.innerWidth;
let glowTimer = null;

window.addEventListener('resize', () => {
    const widthChanged = window.innerWidth !== lastWidth;
    lastWidth = window.innerWidth;
    if (!booted) return;
    measureItems();
    clearTimeout(glowTimer);
    glowTimer = setTimeout(() => {               // blob sizes follow the window
        const blob = mediaStack.querySelector('.glow-blob');
        if (blob && !glowFades.has(blob.offsetWidth)) paintGlow();
    }, 200);
    // Mobile URL-bar show/hide changes height only; don't yank the list then.
    if (!canHover && !widthChanged) return;
    centerItem(scrollActiveItem);
});

['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((type) => {
    window.addEventListener(type, () => { userScrolled = true; }, { passive: true, once: true });
});

// Start-up: centre the first row, start listeners, then add .is-loaded which
// triggers every load-in animation in CSS.
function boot() {
    if (booted) return;
    booted = true;
    measureItems();
    if (!userScrolled) centerItem(items[0]);
    updateScrollActive();
    list.addEventListener('scroll', startTracking, { passive: true });
    attachHoverListeners();
    // Two frames so the initial (hidden) styles are committed before transitions start.
    requestAnimationFrame(() => requestAnimationFrame(() => body.classList.add('is-loaded')));
    setTimeout(() => layers.forEach(loadPoster), 1500);   // the other rows' stills, once the intro is under way
}

if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
        if (!booted) return boot();
        // Fonts swapped in after the fallback boot: row heights changed.
        measureItems();
        updateScrollActive();
    });
} else {
    boot();
}
setTimeout(boot, 1200);
