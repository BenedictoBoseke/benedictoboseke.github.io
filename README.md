# benedictoboseke.github.io

Personal website for **Benedicto Ruatta**.

## Structure

- `index.html` — Page layout, fixed top-center identity header, About overlay, and Detail view.
- `style/home.css` — Dark atmospheric styling, typography, and view transitions.
- `script/main.js` — Section data (`PORTFOLIO_SECTIONS`), glow colours, and view state handling.
- `asset/` — Favicons, web manifest, `asset/fonts/` (Montserrat and Newsreader, Latin letters, weights 400 to 600) and `asset/video/` background clips with WebP stills.
- `la-noire/` — Lockhart, an L.A. Noire interactive map at `/la-noire/`: `index.html`, `style.css` (colours and sizes at the top) and `app.js` (pin colours, glass and zoom settings at the top). `data/` holds the MapGenie map snapshot and the photo list, `img/` the L.A. Noire Wiki pictures, `lib/` local copies of MapLibre and markdown-it. Map tiles and fonts load from their CDNs. Progress is stored in the browser's localStorage, seeded once from `data/progress-seed.js`, with up to 12 earlier saves to go back to. After every change it is also saved online under a random code (service `lockhart-saves` on the WYSE PC, address `SAVE_URL` in `app.js`), and devices linked from the menu share that copy. It can be exported/imported as JSON (`{ "locations": { "<id>": true } }`).

## Updating Content & Background Glow

1. Edit `PORTFOLIO_SECTIONS` in `script/main.js` to customize **Experiences**, **Helios One**, **Lockhart**, and **Certifications** (or add individual projects directly to the list).
2. Update your bio, company, tenure, and contact email inside `#about-view` in `index.html`.
3. Give each section a `glow` of three colours — `glow: ['#8fd3ef', '#0b5fa8', '#6e2442']`. The backdrop is three blurred blobs tinted with those colours and it crossfades to the next section's palette as you move through the list.
   - Tune softness with `--glow-blur` and drift speed with the `22s / 26s / 30s` values on `.is-glowing .glow-blob--*` in `style/home.css`.
   - `images: [...]` still works if you want a hard-cut slideshow instead; `bright: true` dims the glow further in detail view.
4. For a video backdrop, self-host a clip and set `video:` + `poster:` on a section (Helios One uses this, in `asset/video/`). The clip is muted, looped, cover-scaled, downloaded only when the section first appears, and paused whenever it leaves the screen. Encode around: `ffmpeg -i in.mp4 -an -vf "scale=1280:-2" -c:v libx264 -crf 30 -movflags +faststart out.mp4`. The Helios One and Lockhart clips are 60 fps screen recordings.

## Motion

Modelled on honest.fi: boot push-in and staggered rise/unblur, scroll-centred list with snap, hover override and mouse drag-with-momentum, per-section crossfading glow backgrounds, reveal-on-open captions, blur-out close sequence, wheel/swipe pull-to-close (`--pull`), and a frosted About overlay. All of it respects `prefers-reduced-motion`.

Phones and tablets get the same look with less drawing: no film grain, no colour filter on the clips, and About uses one small blurred picture instead of live frosted glass (`LIGHT` in `script/main.js`, and the matching block near the end of `style/home.css`). The glow blur is worked out once on every device (`paintGlow`).
