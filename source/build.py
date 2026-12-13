"""Build the Toolbox PWA into dist/ and zip it."""
import json, os, re, shutil, zipfile, math
import cairocffi as cairo

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC, DIST = os.path.join(ROOT, 'src'), os.path.join(ROOT, 'dist')
VERSION = '3.0.0'
CORE = ['core.js', 'icons.js', 'features.js', 'ux.js', 'receipt.js', 'money.js', 'money2.js', 'uni.js', 'study_core.js', 'everyday.js', 'life.js', '__STUBS__', 'home.js', 'app.js']
# Loaded only when one of their tools is opened (faster start)
LAZY = {'eng': ['eng.js', 'eng2.js'], 'study': ['study2.js'], 'qr': ['vendor.js', 'qr.js']}

shutil.rmtree(DIST, ignore_errors=True)
os.makedirs(DIST)

def read(f): return open(os.path.join(SRC, f), encoding='utf-8').read()
def tops(code):
    return set(re.findall(r'^(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)', code, re.M))

src = open(os.path.join(SRC, 'core.js'), encoding='utf-8').read()
assert f"const APP_VERSION = '{VERSION}'" in src, 'APP_VERSION in core.js must match build VERSION'
HDR = re.compile(r"tool\(\{\s*id: '([^']+)', name: '((?:[^'\\]|\\.)*)', group: '([^']+)', icon: '([^']*)',\s*desc: '((?:[^'\\]|\\.)*)',")
stubs, core_names = [], set()
for f in CORE:
    if f != '__STUBS__': core_names |= tops(read(f))
for name, files in LAZY.items():
    code = '\n'.join(read(f) for f in files)
    clash = tops(code) & core_names
    assert not clash, f'{name} bundle redeclares {clash}'
    found = HDR.findall(code)
    assert len(found) == code.count('tool({'), f'{name}: could not read every tool header'
    for i, n, g, ic, d in found:
        stubs.append(f"tool({{ id: '{i}', name: '{n}', group: '{g}', icon: '{ic}', desc: '{d}', lazy: '{name}' }});")
    guard = f"if (APP_VERSION !== '{VERSION}') throw new Error('Toolbox has just updated – close it and open it again.');\n"
    open(os.path.join(DIST, f'{name}.bundle.js'), 'w', encoding='utf-8').write("'use strict';\n" + guard + code)
STUBS = '/* tools that load on demand */\n' + '\n'.join(stubs)
js = '\n'.join(STUBS if f == '__STUBS__' else read(f) for f in CORE)
js = js.replace('</script', '<\\/script')
html = open(os.path.join(SRC, 'shell.html'), encoding='utf-8').read().replace('/*__JS__*/', js)
open(os.path.join(DIST, 'index.html'), 'w', encoding='utf-8').write(html)

# ---------- icons ----------
def rrect(ctx, x, y, w, h, r):
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
    ctx.close_path()

def icon(size, name, inner=0.56, rounded=False):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, size, size)
    c = cairo.Context(s)
    if rounded:
        rrect(c, 0, 0, size, size, size * 0.22)
        c.clip()
    c.set_source_rgb(0x0f / 255, 0x76 / 255, 0x6e / 255)
    c.paint()
    # subtle top highlight
    g = cairo.LinearGradient(0, 0, 0, size)
    g.add_color_stop_rgba(0, 1, 1, 1, 0.10)
    g.add_color_stop_rgba(1, 1, 1, 1, 0.0)
    c.set_source(g); c.paint()
    box = size * inner; gap = box * 0.12; t = (box - gap) / 2
    x0 = y0 = (size - box) / 2
    cells = [(0, 0, (1, 1, 1, 1)), (1, 0, (1, 1, 1, 1)), (0, 1, (1, 1, 1, 1)), (1, 1, (0x99 / 255, 0xf6 / 255, 0xe4 / 255, 1))]
    for cx, cy, col in cells:
        c.set_source_rgba(*col)
        rrect(c, x0 + cx * (t + gap), y0 + cy * (t + gap), t, t, t * 0.26)
        c.fill()
    # small "+" in the accent tile
    c.set_source_rgb(0x0f / 255, 0x76 / 255, 0x6e / 255)
    px, py = x0 + t + gap + t / 2, y0 + t + gap + t / 2
    L, W = t * 0.42, t * 0.12
    c.rectangle(px - L / 2, py - W / 2, L, W); c.fill()
    c.rectangle(px - W / 2, py - L / 2, W, L); c.fill()
    s.write_to_png(os.path.join(DIST, name))

icon(192, 'icon-192.png', rounded=False)
icon(512, 'icon-512.png', rounded=False)
icon(512, 'icon-maskable-512.png', inner=0.46)
icon(180, 'apple-touch-icon.png')
icon(64, 'favicon.png', rounded=True)

# ---------- manifest ----------
shortcuts = [('Bill splitter', 'split'), ('Monthly bills', 'bills'), ('Focus timer', 'pomodoro'), ('Unit converter', 'units')]
manifest = {
    'name': 'Toolbox', 'short_name': 'Toolbox', 'description': 'Money, study, engineering and everyday calculators in one place.',
    'id': './', 'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'any',
    'background_color': '#f4f5f2', 'theme_color': '#0f766e',
    'icons': [
        {'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png', 'purpose': 'any'},
        {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any'},
        {'src': 'icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}],
    'shortcuts': [{'name': n, 'url': './#/' + i, 'icons': [{'src': 'icon-192.png', 'sizes': '192x192'}]} for n, i in shortcuts]
}
json.dump(manifest, open(os.path.join(DIST, 'manifest.webmanifest'), 'w'), indent=2)

# ---------- service worker ----------
assets = ['./', './index.html'] + [f'./{n}.bundle.js' for n in LAZY] + ['./manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './favicon.png']
sw = f"""// Toolbox service worker – offline support. Shows the cached app instantly, then updates it in the background.
const CACHE = 'toolbox-v{VERSION}';
const ASSETS = {json.dumps(assets)};
self.addEventListener('install', e => {{
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
}});
self.addEventListener('activate', e => {{
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
}});
self.addEventListener('fetch', e => {{
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {{
    const cached = await cache.match(req, {{ ignoreSearch: true }});
    const network = fetch(req).then(res => {{ if (res && res.ok) cache.put(req, res.clone()); return res; }}).catch(() => null);
    if (cached) {{ e.waitUntil(network); return cached; }}
    const res = await network;
    if (res) return res;
    if (req.mode === 'navigate') return cache.match('./index.html');
    return new Response('', {{ status: 504 }});
  }}));
}});
"""
open(os.path.join(DIST, 'sw.js'), 'w').write(sw)
html = open(os.path.join(DIST, 'index.html'), encoding='utf-8').read().replace('href="icon-192.png"', 'href="favicon.png"').replace('sizes="192x192" href="favicon.png"', 'sizes="64x64" href="favicon.png"')
open(os.path.join(DIST, 'index.html'), 'w', encoding='utf-8').write(html)

shutil.copy(os.path.join(ROOT, 'README.md'), os.path.join(DIST, 'README.md'))

# ---------- OCR engine (Tesseract.js, Apache-2.0) – loaded only when a receipt is scanned ----------
V = '/home/claude/vendor/node_modules/'
for src, dst in [('tesseract.js/dist/tesseract.min.js', 'tesseract.min.js'), ('tesseract.js/dist/worker.min.js', 'worker.min.js'),
                 ('tesseract.js/node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm.js'), ('tesseract.js/node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'),
                 ('tesseract.js/node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js'),
                 ('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'eng.traineddata.gz')]:
    shutil.copy(V + src, os.path.join(DIST, dst))

# ---------- zip (flat, so every file can be uploaded from a phone) ----------
zpath = os.path.join(ROOT, 'Toolbox.zip')
if os.path.exists(zpath): os.remove(zpath)
with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(os.listdir(DIST)):
        z.write(os.path.join(DIST, f), 'Toolbox/' + f)
print('built', sorted(os.listdir(DIST)), os.path.getsize(os.path.join(DIST, 'index.html')), 'bytes html')
