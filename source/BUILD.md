# Building Toolbox

The app is built from the files in `src/`:

- `shell.html` – page structure and styles
- `core.js`, `icons.js`, `features.js`, `ux.js`, `receipt.js`, `money.js`, `money2.js`, `uni.js`, `study_core.js`, `everyday.js`, `life.js`, `home.js`, `app.js` – go into `index.html` and load at start
- `eng.js` + `eng2.js` → `eng.bundle.js`, `study2.js` → `study.bundle.js`, `vendor.js` + `qr.js` → `qr.bundle.js` – loaded the first time one of their tools is opened
- `icons.js` – Lucide icons (ISC licence)
- `vendor.js` – QR encoder (MIT)

`build.py` joins them, adds a placeholder for each on-demand tool so it shows in menus and search, checks the bundles don't clash with the main script, writes the manifest, service worker and icons, and copies the OCR engine (Tesseract.js, Apache-2.0) from npm.

The files at the root of this repository are the built app that GitHub Pages serves.
