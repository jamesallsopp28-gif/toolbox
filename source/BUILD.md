# Building Toolbox

The app is a single `index.html` built from the files in `src/`:

- `shell.html` – page structure and styles
- `core.js`, `features.js`, `receipt.js`, `money.js`, `money2.js`, `uni.js`, `study2.js`, `eng.js`, `eng2.js`, `everyday.js`, `life.js`, `home.js`, `app.js` – the tools and app features
- `vendor.js` – QR encoder (MIT) and passphrase words (EFF, CC BY 3.0 US)

`build.py` joins them into `index.html`, writes the manifest, service worker and icons, and copies the OCR engine (Tesseract.js, Apache-2.0) from npm.

The files at the root of this repository are the built app that GitHub Pages serves.
