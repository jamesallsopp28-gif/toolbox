/* ================= Receipt scanning for the bill splitter ================= */

/* ---------- OCR engine (Tesseract.js, self-hosted, loaded on first use) ---------- */
const OCR_FILES = ['tesseract.min.js', 'worker.min.js', 'eng.traineddata.gz'];
const OCR = {
  worker: null, loading: null, onLog: null,
  base() { return new URL('.', location.href).href.replace(/\/$/, ''); },
  async load() {
    if (this.worker) return this.worker;
    if (!this.loading) this.loading = (async () => {
      if (!window.Tesseract) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'tesseract.min.js'; s.onload = res; s.onerror = () => rej(new Error('The text reader files are missing – upload all the files from Toolbox.zip.')); document.head.appendChild(s); });
      const b = this.base();
      const w = await Tesseract.createWorker('eng', 1, { workerPath: b + '/worker.min.js', corePath: b, langPath: b, workerBlobURL: false, logger: m => this.onLog && this.onLog(m) });
      await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
      this.worker = w;
      try { for (const f of OCR_FILES) fetch(f).catch(() => {}); } catch (e) {} // warm the offline cache
      return w;
    })();
    try { return await this.loading; } catch (e) { this.loading = null; throw e; }
  },
  async read(canvas, psm, onLog) {
    this.onLog = onLog; const w = await this.load(); await w.setParameters({ tessedit_pageseg_mode: psm || '6' });
    const r = await w.recognize(canvas, {}, { text: true, tsv: true });
    return linesFromTSV(r.data.tsv) || r.data.text || '';
  }
};

/* Rebuild text lines from word positions, so a name and its price on the same printed line are joined even when OCR saw them as two columns. */
function linesFromTSV(tsv) {
  if (!tsv) return '';
  const words = tsv.split('\n').map(r => r.split('\t')).filter(c => c[0] === '5' && c[11] && c[11].trim() && +c[10] >= 0).map(c => ({ x: +c[6], y: +c[7], w: +c[8], h: +c[9], t: c[11].trim() }));
  if (!words.length) return '';
  const hs = words.map(w => w.h).sort((a, b) => a - b); const mh = hs[hs.length >> 1] || 10;
  words.sort((a, b) => (a.y + a.h / 2) - (b.y + b.h / 2));
  const lines = [];
  for (const w of words) { const cy = w.y + w.h / 2; let L = null, bd = Infinity; for (const l of lines) { const d = Math.abs(l.cy - cy); if (d < mh * 0.6 && d < bd) { bd = d; L = l; } } if (!L) { L = { cy, ws: [] }; lines.push(L); } L.ws.push(w); L.cy = L.ws.reduce((s, v) => s + v.y + v.h / 2, 0) / L.ws.length; }
  lines.sort((a, b) => a.cy - b.cy);
  return lines.map(l => { l.ws.sort((a, b) => a.x - b.x); let s = '', prev = null; for (const w of l.ws) { if (prev) s += (w.x - (prev.x + prev.w)) > mh * 1.5 ? '   ' : ' '; s += w.t; prev = w; } return s; }).join('\n');
}
/* Find the rotation that makes text rows sharpest (projection profile), on a small copy. */
function deskewAngle(src) {
  const s = 520 / Math.max(src.width, src.height), w = Math.max(1, Math.round(src.width * s)), h = Math.max(1, Math.round(src.height * s));
  const t = document.createElement('canvas'); t.width = w; t.height = h; const x = t.getContext('2d', { willReadFrequently: true });
  const score = a => { x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.translate(w / 2, h / 2); x.rotate(a * Math.PI / 180); x.translate(-w / 2, -h / 2); x.drawImage(src, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data; let prev = -1, sc = 0; for (let y = 0; y < h; y++) { let sum = 0; for (let i = y * w * 4, e = i + w * 4; i < e; i += 4) sum += 255 - d[i]; if (prev >= 0) sc += (sum - prev) ** 2; prev = sum; } return sc; };
  let best = 0, bs = -1; for (let a = -12; a <= 12; a += 1) { const v = score(a); if (v > bs) { bs = v; best = a; } }
  const c0 = best; for (let a = c0 - 0.75; a <= c0 + 0.75; a += 0.25) { const v = score(a); if (v > bs) { bs = v; best = a; } }
  return best;
}
function rotateCanvas(c, deg) {
  if (Math.abs(deg) < 0.2) return c; const r = deg * Math.PI / 180, W = c.width, H = c.height;
  const nw = Math.round(Math.abs(W * Math.cos(r)) + Math.abs(H * Math.sin(r))), nh = Math.round(Math.abs(W * Math.sin(r)) + Math.abs(H * Math.cos(r)));
  const o = document.createElement('canvas'); o.width = nw; o.height = nh; const x = o.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#000'; x.fillRect(0, 0, nw, nh); x.translate(nw / 2, nh / 2); x.rotate(r); x.drawImage(c, -W / 2, -H / 2); return o;
}
/* Crop to the bright paper if the photo has a darker background. */
function cropToPaper(c) {
  const W = c.width, H = c.height, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const step = Math.max(1, Math.round(Math.max(W, H) / 400)); const hist = new Uint32Array(256); let n = 0;
  for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) { hist[d[(y * W + x) * 4]]++; n++; }
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i]; let sB = 0, wB = 0, best = 0, thr = 128;
  for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; thr = t; } }
  const rowF = [], colF = new Array(Math.ceil(W / step)).fill(0); let rows = 0;
  for (let y = 0; y < H; y += step) { let b = 0, k = 0; for (let x = 0, j = 0; x < W; x += step, j++) { const on = d[(y * W + x) * 4] > thr; b += on; colF[j] += on; k++; } rowF.push(b / k); rows++; }
  const span = (arr, f) => { let s0 = -1, e0 = -1, bs = -1, be = -1; arr.forEach((v, i) => { if (v > f) { if (s0 < 0) s0 = i; e0 = i; if (e0 - s0 > be - bs) { bs = s0; be = e0; } } else s0 = -1; }); return [bs, be]; };
  const [r0, r1] = span(rowF, 0.25), [c0, c1] = span(colF.map(v => v / rows), 0.25);
  if (r0 < 0 || c0 < 0) return c;
  const x0 = Math.max(0, c0 * step - 12), y0 = Math.max(0, r0 * step - 12), x1 = Math.min(W, (c1 + 1) * step + 12), y1 = Math.min(H, (r1 + 1) * step + 12);
  if ((x1 - x0) * (y1 - y0) < W * H * 0.15 || (x1 - x0) * (y1 - y0) > W * H * 0.97) return c;
  const o = document.createElement('canvas'); o.width = x1 - x0; o.height = y1 - y0; o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height); return o;
}
/* Downscale/upscale, greyscale and stretch contrast; "enhance" adds adaptive thresholding for shadowy photos. */
function loadImageFile(file) { return new Promise((res, rej) => { const img = new Image(); const u = URL.createObjectURL(file); img.onload = () => { res(img); setTimeout(() => URL.revokeObjectURL(u), 1000); }; img.onerror = () => rej(new Error('Could not open that image')); img.src = u; }); }
async function prepReceipt(file, enhance) {
  const img = await loadImageFile(file); const big = Math.max(img.width, img.height);
  const k = big > 2400 ? 2400 / big : big < 1800 ? Math.min(3, 1800 / big) : 1;
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
  const id = x.getImageData(0, 0, c.width, c.height), d = id.data, n = c.width * c.height, g = new Uint8ClampedArray(n), hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) { const v = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000 | 0; g[i] = v; hist[v]++; }
  let lo = 0, hi = 255, acc = 0; for (; lo < 255 && (acc += hist[lo]) < n * 0.01; lo++); acc = 0; for (; hi > 0 && (acc += hist[hi]) < n * 0.01; hi--);
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < n; i++) g[i] = Math.max(0, Math.min(255, (g[i] - lo) * 255 / span));
  for (let i = 0; i < n; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = g[i]; d[i * 4 + 3] = 255; }
  x.putImageData(id, 0, 0);
  let out = flattenLight(cropToPaper(rotateCanvas(c, deskewAngle(c))));
  if (enhance) { const k2 = document.createElement('canvas'); k2.width = out.width; k2.height = out.height; k2.getContext('2d').drawImage(out, 0, 0); out = adaptiveThreshold(k2); }
  return out;
}
/* Even out shadows: divide by a smooth estimate of the paper brightness (local max, then blurred). */
function flattenLight(c) {
  const W = c.width, H = c.height, x = c.getContext('2d', { willReadFrequently: true }), id = x.getImageData(0, 0, W, H), d = id.data;
  const s = Math.max(1, Math.round(Math.max(W, H) / 120)), w = Math.ceil(W / s), h = Math.ceil(H / s), bg = new Float32Array(w * h);
  for (let by = 0; by < h; by++) for (let bx = 0; bx < w; bx++) { let m = 0; for (let y = by * s; y < Math.min(H, (by + 1) * s); y++) for (let xx = bx * s; xx < Math.min(W, (bx + 1) * s); xx++) { const v = d[(y * W + xx) * 4]; if (v > m) m = v; } bg[by * w + bx] = m; }
  const blur = (a, r) => { const o = new Float32Array(a.length); for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) { let sum = 0, k = 0; for (let dy = -r; dy <= r; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -r; dx <= r; dx++) { const x2 = xx + dx; if (x2 < 0 || x2 >= w) continue; sum += a[yy * w + x2]; k++; } } o[y * w + xx] = sum / k; } return o; };
  let b2 = new Float32Array(bg.length); for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) { let m = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = y + dy, x2 = xx + dx; if (yy >= 0 && yy < h && x2 >= 0 && x2 < w && bg[yy * w + x2] > m) m = bg[yy * w + x2]; } b2[y * w + xx] = m; }
  b2 = blur(b2, 3);
  for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) { const i = (y * W + xx) * 4; const b = Math.max(40, b2[Math.min(h - 1, (y / s) | 0) * w + Math.min(w - 1, (xx / s) | 0)]); const v = Math.max(0, Math.min(255, d[i] / b * 245)); d[i] = d[i + 1] = d[i + 2] = v; }
  x.putImageData(id, 0, 0); return c;
}
function adaptiveThreshold(c) {
  const W = c.width, H = c.height, x = c.getContext('2d', { willReadFrequently: true }), id = x.getImageData(0, 0, W, H), d = id.data, n = W * H, g = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) g[i] = d[i * 4];
  const S = Math.max(8, Math.round(W / 14)) >> 1, T = 0.12, I = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let row = 0; for (let xx = 0; xx < W; xx++) { row += g[y * W + xx]; I[(y + 1) * (W + 1) + xx + 1] = I[y * (W + 1) + xx + 1] + row; } }
  for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) {
    const x1 = Math.max(0, xx - S), x2 = Math.min(W - 1, xx + S), y1 = Math.max(0, y - S), y2 = Math.min(H - 1, y + S); const cnt = (x2 - x1 + 1) * (y2 - y1 + 1);
    const sum = I[(y2 + 1) * (W + 1) + x2 + 1] - I[y1 * (W + 1) + x2 + 1] - I[(y2 + 1) * (W + 1) + x1] + I[y1 * (W + 1) + x1];
    const v = g[y * W + xx] * cnt <= sum * (1 - T) ? 0 : 255; d[y * W * 4 + xx * 4] = d[y * W * 4 + xx * 4 + 1] = d[y * W * 4 + xx * 4 + 2] = v;
  }
  x.putImageData(id, 0, 0); return c;
}

/* ---------- Parsing ---------- */
const RC = {
  price: /([-–—~])?\s*[£€$]?\s*(\d{1,4})\s?[.,]\s?(\d{2})\d?\s*([-–—])?\s*(?:[A-Z]{1,2}|\*|#)?\s*$/,
  discStrong: /saving|discount|\bdisc\b|coupon|voucher|price cut|clubcard price|nectar price|multi ?buy|multi ?save|\bpromo|\boffer\b|reduction|bogof|cashback|money off|lidl plus|asda price|member price|staff disc|\b\d+ for £?\d/i,
  qty: /^\s*(\d{1,3})\s*[x×X@*]\s*[£E]?\s*(\d{1,4}[.,]\d{2})\b/,
  weight: /\d+[.,]\d+\s*kg\b/i,
  disc: /sav(ing|e)|discount|\bdisc\b|\boff\b|coupon|voucher|promo|offer|reduc|price cut|clubcard|nectar|multi ?buy|multi ?save|\bdeal\b|member|reward|loyalty|staff|mix ?(&|and) ?match|bogof|cashback|refund|\bless\b|lidl plus|asda price|smart price|reduced/i,
  charge: /service( charge)?|gratuity|\btip\b|delivery|surcharge|admin fee|cover charge|bag levy/i,
  subtotal: /sub\s*-?\s*total/i,
  total: /^\s*(grand\s+)?(total|balance( due| to pay)?|amount (due|to pay)|to pay|total to pay|total due)\b/i,
  ignore: /visa|master\s?card|maestro|amex|debit|credit|contactless|card (payment|sale)|\bcash\b|change( due)?\b|tendered|\bauth|merchant|terminal|\baid\b|\bpan\b|\bvat\b|\btax\b|items? sold|no\.? of items|number of items|\bqty\b|receipt|\btel\b|phone|www\.|\.co\.uk|\.com|thank|\btill\b|\bop(erator)?\b|cashier|served by|\btable\b|covers?\b|\bref\b|transaction|points|you saved|savings today|total savings|apple pay|google pay|paid\b|\bpin\b|\bsale\b|\bcopy\b|\bstore\b|reg no|vat no/i
};
const STORES = ['Tesco', 'Sainsbury’s', 'Asda', 'Aldi', 'Lidl', 'Morrisons', 'Co-op', 'Waitrose', 'M&S', 'Iceland', 'Boots', 'Superdrug', 'Wilko', 'B&M', 'Home Bargains', 'Costa', 'Pret', 'Greggs', 'Wetherspoon', 'Spar', 'Farmfoods', 'Poundland', 'Ocado', 'Primark', 'Argos', 'Currys', 'IKEA', 'Nando’s', 'Wagamama', 'Pizza Express'];
const rcKey = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const rcNear = (a, b) => Math.abs(a - b) < 0.015;
function rcTidy(name) {
  let s = String(name || '').replace(/[|_~=`'"]+/g, ' ').replace(/^[^A-Za-z0-9£]+|[^A-Za-z0-9%)]+$/g, '').replace(/\s{2,}/g, ' ').trim();
  if (s && s === s.toUpperCase() && /[A-Z]{3}/.test(s)) s = s.toLowerCase().replace(/\b([a-z])/g, m => m.toUpperCase()).replace(/\b(\d+)(G|Kg|Ml|Pt|Pk)\b/gi, (m, a, b) => a + b.toLowerCase()).replace(/\b(\d+(?:\.\d+)?)l\b/gi, '$1L');
  return s;
}
function rcPrice(line) {
  const m = RC.price.exec(line); if (!m) return null;
  const value = parseFloat(m[2] + '.' + m[3]); if (!isFinite(value)) return null;
  const rest = line.slice(0, m.index).replace(/\s[£€$Eef]\s*$/, '').replace(/[£€$]\s*$/, '').trim();
  return { value, neg: !!(m[1] || m[4]), rest };
}
CALC.parseReceipt = function (text) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.replace(/\t/g, ' ').replace(/[“”]/g, '"').replace(/([-–—~])\s*[fFE]\s*£/g, '$1£').replace(/(^|\s|[-–—~])[fFE£]{1,2}(?=\d{1,4}[.,]\d{2}\b)/g, '$1£').replace(/\s+/g, ' ').trim()).filter(l => l.length > 1);
  const items = [], adj = []; let total = null, subtotal = null, store = '', date = '', ended = false, afterSub = false, last = null, lastKind = '', pendName = '', pendQty = null, summary = 0;
  const lead = lines.filter(l => /^\d{1,2}\s+[A-Za-z]{2}/.test(l) && rcPrice(l)).length, leadOne = lines.some(l => /^1\s+[A-Za-z]{2}/.test(l) && rcPrice(l));
  const leadingQty = leadOne && lead >= 2;
  const match = name => { const t = rcKey(name).split(' ').filter(w => w.length >= 3 && !/^(for|price|saving|savings|offer|clubcard|nectar|any|and)$/.test(w)); if (!t.length) return null; let best = null, bs = 0;
    for (const it of items) { const w = new Set(rcKey(it.name).split(' ')); const s = t.filter(x => w.has(x)).length / t.length; if (s > bs) { bs = s; best = it; } } return bs >= 0.5 ? best : null; };
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i];
    if (!date) { const dm = /\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})\b/.exec(L); if (dm) { let y = +dm[3]; if (y < 100) y += 2000; const dd = new Date(y, +dm[2] - 1, +dm[1]); if (!isNaN(dd) && +dm[2] <= 12) date = isoOf(dd); } }
    if (!store && i < 5) { const s = STORES.find(n => rcKey(L).includes(rcKey(n).replace(/ s$/, ''))); if (s) store = s; }
    if (ended) continue;
    const qm = RC.qty.exec(L);
    if (qm && !/[a-z]{3}/i.test(L.slice(0, qm.index))) {
      const q = +qm[1], u = parseFloat(qm[2].replace(',', '.')); const tail = rcPrice(L.slice(qm.index + qm[0].length));
      if (last && lastKind === 'item' && (rcNear(last.price, q * u) || rcNear(last.price, u))) { if (rcNear(last.price, u) && !rcNear(u, q * u)) last.price = +(q * u).toFixed(2); last.qty = q; }
      else if (tail && (pendName || /[a-z]{3}/i.test(tail.rest))) { const it = { id: uid(), name: rcTidy(pendName || tail.rest), qty: q, price: tail.value, people: {} }; items.push(it); last = it; lastKind = 'item'; pendName = ''; continue; }
      else { pendQty = { q, u }; if (last && lastKind === 'item') last.qtyHint = { q, u }; }
      lastKind = 'qty'; continue;
    }
    if (RC.weight.test(L) && /@|\/\s*kg/i.test(L)) { const p = rcPrice(L); if (pendName && p && !/\/\s*kg\s*$/i.test(L)) { const it = { id: uid(), name: rcTidy(pendName), qty: 1, price: p.value, people: {}, note: L }; items.push(it); last = it; lastKind = 'item'; pendName = ''; } else if (last && lastKind === 'item') last.note = L; continue; }
    const p = rcPrice(L);
    if (!p) { if (/[A-Za-z]{3}/.test(L) && !RC.ignore.test(L) && !RC.total.test(L) && !RC.disc.test(L)) pendName = L; else if (RC.disc.test(L) && /savings?$/i.test(L)) afterSub = true; continue; }
    const rest = p.rest, low = rest.toLowerCase();
    if (RC.subtotal.test(rest)) { subtotal = p.value; afterSub = true; lastKind = 'sub'; pendName = ''; continue; }
    if (/total|you saved|savings/i.test(rest) && RC.disc.test(rest)) { summary += p.value; continue; }
    if (RC.total.test(rest)) { total = p.value; ended = true; continue; }
    if (RC.charge.test(rest) && !p.neg) { adj.push({ id: uid(), name: rcTidy(rest) || 'Service charge', amount: p.value.toFixed(2), kind: 'charge', target: 'all', pre: !afterSub }); lastKind = 'charge'; continue; }
    if (p.neg || RC.discStrong.test(low)) {
      if (!p.value) continue;
      let tgt = !afterSub && last && (lastKind === 'item' || lastKind === 'qty') ? last : match(rest);
      adj.push({ id: uid(), name: rcTidy(rest) || 'Discount', amount: p.value.toFixed(2), kind: 'discount', target: tgt ? tgt.id : 'all', pre: !afterSub }); lastKind = 'disc'; continue;
    }
    if (RC.ignore.test(rest)) continue;
    let name = rest, qty = 1;
    if (!/[A-Za-z]{2}/.test(name)) { if (!pendName) continue; name = pendName; }
    else if (pendName && name.replace(/[^A-Za-z]/g, '').length < 3) name = pendName + ' ' + name;
    if (leadingQty) { const lm = /^(\d{1,2})\s+(.+)$/.exec(name); if (lm && +lm[1] >= 1 && +lm[1] <= 30) { qty = +lm[1]; name = lm[2]; } }
    name = name.replace(/^\d{4,}\s+/, '');
    if (pendQty && (rcNear(p.value, pendQty.q * pendQty.u))) qty = pendQty.q;
    const it = { id: uid(), name: rcTidy(name), qty, price: +p.value.toFixed(2), people: {} };
    items.push(it); last = it; lastKind = 'item'; pendName = ''; pendQty = null;
  }
  if (!adj.some(a => a.kind === 'discount') && summary > 0 && total != null) {
    const gross = items.reduce((a, b) => a + b.price, 0);
    if (rcNear(gross - summary, total) || gross - total > 0.01) adj.push({ id: uid(), name: 'Savings', amount: summary.toFixed(2), kind: 'discount', target: 'all' });
  }
  if (!store) { const first = lines.find(l => /[A-Za-z]{3}/.test(l) && !rcPrice(l)); store = first ? rcTidy(first).slice(0, 40) : ''; }
  const out = { store, date, items, adj, total: total ?? subtotal, subtotal };
  CALC.reconcileReceipt(out);
  for (const it of items) { if (it.qtyHint && it.qty === 1) { const { q, u } = it.qtyHint; if (rcNear(it.price, q * u) || rcAlts(u).some(v => rcNear(it.price, q * v))) it.qty = q; } delete it.qtyHint; }
  return out;
};
/* OCR digit look-alikes: alternative values for a price, each with a cost. */
const RC_CONF = { '6': ['0', '5', '8'], '0': ['6', '8', '9'], '8': ['0', '3', '6', '9'], '3': ['8', '9'], '5': ['6', '3', '9'], '1': ['7', '4'], '7': ['1'], '9': ['0', '8', '3'], '4': ['1'], '2': ['7'] };
function rcAlts(v) { const s = Number(v).toFixed(2), out = []; for (let i = 0; i < s.length; i++) for (const r of RC_CONF[s[i]] || []) { const n = parseFloat(s.slice(0, i) + r + s.slice(i + 1)); if (isFinite(n) && n >= 0) out.push(n); } return out; }
function rcFix(values, diffP, maxK = 3) {
  /* find up to maxK changes (distinct indices) whose penny deltas sum to diffP; cheapest first (6→0 style swaps are cheap) */
  const cands = []; values.forEach((v, idx) => { const s = Number(v).toFixed(2); for (let i = 0; i < s.length; i++) for (const r of RC_CONF[s[i]] || []) { const nv = parseFloat(s.slice(0, i) + r + s.slice(i + 1)); if (!isFinite(nv)) continue; cands.push({ idx, nv, d: Math.round(v * 100) - Math.round(nv * 100), c: (s[i] === '6' && r === '0') || (s[i] === '0' && r === '6') ? 1 : 1.6 }); } });
  let best = null; const better = (set, cost) => { if (!best || cost < best.cost) best = { set, cost }; };
  for (const a of cands) if (a.d === diffP) better([a], a.c);
  if (maxK >= 2) { const pairs = new Map(); for (let i = 0; i < cands.length; i++) for (let j = i + 1; j < cands.length; j++) { const a = cands[i], b = cands[j]; if (a.idx === b.idx) continue; const d = a.d + b.d, c = a.c + b.c + 0.5; if (d === diffP) better([a, b], c); if (maxK >= 3) { const l = pairs.get(d) || []; if (l.length < 4) { l.push([a, b, c]); pairs.set(d, l); } } }
    if (maxK >= 3 && (!best || best.set.length > 2)) for (const a of cands) for (const [x, y, c] of pairs.get(diffP - a.d) || []) if (a.idx !== x.idx && a.idx !== y.idx) better([a, x, y], c + a.c + 0.5); }
  return best ? best.set : null;
}
CALC.reconcileReceipt = function (p) {
  const items = p.items; if (!items.length) return;
  const sign = a => a.kind === 'charge' ? -1 : 1;
  const sumI = () => Math.round(items.reduce((s, i) => s + num(i.price), 0) * 100);
  const sumA = pre => Math.round(p.adj.filter(a => !pre || a.pre).reduce((s, a) => s + sign(a) * num(a.amount), 0) * 100);
  const S = p.subtotal != null ? Math.round(p.subtotal * 100) : null, T = p.total != null ? Math.round(p.total * 100) : null;
  const subOk = () => S == null || sumI() === S || sumI() - sumA(true) === S, totOk = () => T == null || sumI() - sumA() === T;
  if (subOk() && totOk()) return;
  const snap = items.map(i => [i.price, i.was]), snapA = p.adj.map(a => [a.amount, a.was]);
  const restore = () => { items.forEach((i, k) => { i.price = snap[k][0]; if (snap[k][1] === undefined) delete i.was; else i.was = snap[k][1]; }); p.adj.forEach((a, k) => { a.amount = snapA[k][0]; if (snapA[k][1] === undefined) delete a.was; else a.was = snapA[k][1]; }); };
  const fixItems = diff => { const fx = rcFix(items.map(i => i.price), diff); if (fx) fx.forEach(c => { const o = items[c.idx]; o.was = o.was ?? o.price; o.price = c.nv; }); return !!fx; };
  const fixAdj = () => { const di = p.adj.map((a, i) => a.kind === 'charge' ? -1 : i).filter(i => i >= 0); if (!di.length || T == null) return false;
    const fx = rcFix(di.map(i => num(p.adj[i].amount)), T - sumI() + sumA(), 2); if (fx) fx.forEach(c => { const a = p.adj[di[c.idx]]; a.was = a.was ?? a.amount; a.amount = c.nv.toFixed(2); }); return !!fx; };
  const tries = [];
  if (S != null) { tries.push(() => { fixItems(sumI() - S); if (!totOk()) fixAdj(); }); tries.push(() => { fixItems(sumI() - sumA(true) - S); if (!totOk()) fixAdj(); }); }
  if (T != null) { tries.push(() => fixAdj()); tries.push(() => fixItems(sumI() - sumA() - T)); }
  for (const t of tries) { t(); if (totOk() && subOk()) return; if (T == null && subOk()) return; restore(); }
};

/* ---------- Discount allocation, grouping and per-person shares ---------- */
CALC.receiptCalc = function (r, people = []) {
  const items = (r.items || []).filter(i => has(i.price));
  const key = new Map(items.map(i => [i.id, rcKey(i.name)]));
  const gross = new Map(items.map(i => [i.id, num(i.price)]));
  const disc = new Map(items.map(i => [i.id, 0]));
  let basket = 0, discTotal = 0, chargeTotal = 0;
  for (const a of r.adj || []) {
    const amt = num(a.amount) * (a.kind === 'charge' ? -1 : 1); if (!amt) continue;
    if (a.kind === 'charge') chargeTotal -= amt; else discTotal += amt;
    const t = items.find(i => i.id === a.target);
    if (!t || a.target === 'all') { basket += amt; continue; }
    const same = items.filter(i => key.get(i.id) === key.get(t.id)); const sumG = same.reduce((s, i) => s + gross.get(i.id), 0);
    same.forEach(i => disc.set(i.id, disc.get(i.id) + amt * (sumG ? gross.get(i.id) / sumG : 1 / same.length)));
  }
  const net = new Map(items.map(i => [i.id, gross.get(i.id) - disc.get(i.id)]));
  const base = items.reduce((s, i) => s + Math.max(0, net.get(i.id)), 0);
  const rows = items.map(i => { const share = base ? basket * Math.max(0, net.get(i.id)) / base : 0; const final = net.get(i.id) - share; const q = Math.max(1, num(i.qty) || 1);
    return { id: i.id, ids: [i.id], key: key.get(i.id), name: i.name, qty: q, gross: gross.get(i.id), disc: gross.get(i.id) - final, final, unit: final / q }; });
  const groups = []; const gm = new Map();
  for (const row of rows) { let g = gm.get(row.key); if (!g) { g = { ...row, ids: [], qty: 0, gross: 0, disc: 0, final: 0 }; gm.set(row.key, g); groups.push(g); } g.ids.push(row.id); g.qty += row.qty; g.gross += row.gross; g.disc += row.disc; g.final += row.final; }
  groups.forEach(g => g.unit = g.final / g.qty);
  const grossTotal = rows.reduce((s, r2) => s + r2.gross, 0), finalTotal = rows.reduce((s, r2) => s + r2.final, 0);
  /* per-person shares (weights are counts; nobody ticked = shared by all), rounded so pennies add up */
  const ids = people.map(p => p.id); const raw = Object.fromEntries(ids.map(id => [id, 0]));
  if (ids.length) for (const i of items) {
    const row = rows.find(x => x.id === i.id); const w = {}; let W = 0;
    for (const id of ids) { const v = Math.max(0, num((i.people || {})[id])); if (v) { w[id] = v; W += v; } }
    if (!W) { ids.forEach(id => w[id] = 1); W = ids.length; }
    for (const id in w) raw[id] += row.final * w[id] / W;
  }
  const target = Math.round(finalTotal * 100); const pence = {}; let sum = 0;
  ids.forEach(id => { pence[id] = Math.floor(raw[id] * 100 + 1e-6); sum += pence[id]; });
  ids.slice().sort((a, b) => (raw[b] * 100 - pence[b]) - (raw[a] * 100 - pence[a])).slice(0, Math.max(0, target - sum)).forEach(id => pence[id]++);
  const perPerson = Object.fromEntries(ids.map(id => [id, pence[id] / 100]));
  return { rows, groups, grossTotal, discTotal, chargeTotal, finalTotal, perPerson, check: has(r.total) ? finalTotal - num(r.total) : null };
};

/* ---------- Editor UI ---------- */
function countChips(people, map, max, onChange) {
  const wrap = h('div', { class: 'chips', style: 'margin-top:6px' });
  const draw = () => {
    clear(wrap);
    for (const p of people) { const n = Math.max(0, num(map[p.id])); wrap.append(h('span', { class: 'chip' + (n ? ' on' : ''), role: 'button', onclick: () => { let v = n + 1; if (v > Math.max(1, Math.round(max))) v = 0; if (v) map[p.id] = v; else delete map[p.id]; draw(); onChange(); } }, p.name + (n > 1 ? ' ×' + n : ''))); }
    if (!people.some(p => num(map[p.id]) > 0)) wrap.append(h('span', { class: 'tiny muted' }, 'shared by everyone'));
  };
  draw(); return wrap;
}
function receiptEditor(root, st, save, saveNow) {
  const people = st.people; const r = st.receiptDraft;
  r.items = r.items || []; r.adj = r.adj || []; if (!r.paidBy || !people.some(p => p.id === r.paidBy)) r.paidBy = (people[0] || {}).id;
  let lastFile = null; const finals = new Map();
  const status = h('div'), itemsBox = h('div'), adjBox = h('div'), checkBox = h('div'), whoBox = h('div'), rawBox = h('div'), photoBox = h('div');
  const persist = () => save();
  const name = id => (people.find(p => p.id === id) || { name: '?' }).name;
  const exit = () => { st.view = ''; st.receiptDraft = null; st.editing = null; saveNow(); route(); };

  function recalc() {
    const c = CALC.receiptCalc(r, people);
    for (const row of (r.group ? c.groups : c.rows)) { const el = finals.get(r.group ? row.key : row.id); if (el) { clear(el).append(row.disc > 0.004 ? h('span', { class: 'good' }, `−${gbp(row.disc)} → `) : row.disc < -0.004 ? h('span', { class: 'warn' }, `+${gbp(-row.disc)} → `) : null, h('b', null, gbp(row.final)), row.qty > 1 ? h('span', { class: 'muted' }, ` (${gbp(row.unit)} each)`) : null); } }
    clear(checkBox).append(table(null, [['Items', gbp(c.grossTotal)], c.discTotal ? ['Discounts', h('span', { class: 'good' }, '−' + gbp(c.discTotal))] : null, c.chargeTotal ? ['Service & charges', '+' + gbp(c.chargeTotal)] : null, { cls: 'total', cells: ['To pay', gbp(c.finalTotal)] }].filter(Boolean)),
      c.check == null ? note('Enter the receipt total to check nothing was missed.') : Math.abs(c.check) < 0.015 ? h('p', { class: 'small', style: 'margin-top:8px' }, pill('✓ Matches the receipt total', 'good')) : h('p', { class: 'small', style: 'margin-top:8px' }, pill(`${gbp(Math.abs(c.check))} ${c.check > 0 ? 'more' : 'less'} than the receipt total`, 'warn'), ' ', h('span', { class: 'muted' }, 'Check the items and discounts below against the photo.')));
    clear(whoBox).append(people.length ? h('div', { class: 'list-out' }, people.map(p => h('div', { class: 'item' }, h('div', { class: 'grow t' }, p.name + (p.id === r.paidBy ? ' (paid)' : '')), h('div', { class: 'r' }, gbp(c.perPerson[p.id] || 0))))) : note('Add people in the bill splitter first.'));
    return c;
  }
  function drawItems() {
    clear(itemsBox); finals.clear();
    const c = CALC.receiptCalc(r, people);
    itemsBox.append(h('label', { class: 'field chk', style: 'margin-bottom:8px' }, h('span', { class: 'lbl' }, 'Group identical items'), bind(r, 'group', () => { persist(); drawItems(); drawAdj(); }, { type: 'checkbox' })));
    if (!r.items.length) itemsBox.append(h('p', { class: 'muted small' }, 'No items yet – scan a photo or add them by hand.'));
    if (r.group) {
      for (const g of c.groups) {
        const members = r.items.filter(i => g.ids.includes(i.id)); const map = Object.assign({}, members[0] ? members[0].people : {});
        const fin = h('div', { class: 'small' }); finals.set(g.key, fin);
        itemsBox.append(h('div', { class: 'rc-row' }, h('div', { style: 'display:flex;gap:8px;align-items:baseline' }, h('div', { class: 'grow t' }, g.name || 'Item'), h('span', { class: 'small muted num' }, `${fmt(g.qty)} × · ${gbp(g.gross)}`)), fin,
          countChips(people, map, g.qty, () => { members.forEach(m => m.people = Object.assign({}, map)); persist(); recalc(); })));
      }
      itemsBox.append(note('Grouped view: tap a name once per item they had (Alex ×2 = two of them). Untick "Group" to edit names and prices.'));
    } else {
      r.items.forEach((it, idx) => {
        const fin = h('div', { class: 'small' }); finals.set(it.id, fin);
        let chips = countChips(people, it.people = it.people || {}, it.qty, () => { persist(); recalc(); });
        const chipBox = h('div', null, chips);
        const onQty = () => { persist(); recalc(); clear(chipBox).append(chips = countChips(people, it.people, num(it.qty) || 1, () => { persist(); recalc(); })); };
        const rowEl = h('div', { class: 'rc-row' }, h('div', { style: 'display:flex;gap:6px;align-items:flex-end' },
          h('div', { class: 'lgrid', style: 'grid-template-columns:minmax(0,3fr) minmax(0,1fr) minmax(0,1.4fr)' }, field('Item', bind(it, 'name', () => { persist(); recalc(); }, { type: 'text' })), field('Qty', bind(it, 'qty', onQty, Object.assign({}, NUM)), null, null, { stepper: true, min: 1 }), field('Price £', bind(it, 'price', () => { delete it.was; persist(); recalc(); }, Object.assign({}, NUM)))),
          h('button', { class: 'icon-btn del', type: 'button', style: 'margin:0 0 4px', 'aria-label': 'Remove item', onclick: () => { const [gone] = r.items.splice(idx, 1); persist(); drawItems(); drawAdj(); undoable('Item removed', () => { r.items.splice(idx, 0, gone); persist(); drawItems(); drawAdj(); }, { item: gone, arr: r.items, idx: idx }); } }, ic('x', 16))),
          it.was ? h('div', { class: 'tiny warn' }, `Auto-corrected from £${num(it.was).toFixed(2)} so the receipt adds up – check against the photo`) : null,
          it.note ? h('div', { class: 'tiny muted' }, it.note) : null, fin, chipBox);
        itemsBox.append(swipeable(rowEl, { left: () => { const d = rowEl.querySelector('.icon-btn.del'); if (d) d.click(); } }));
      });
      itemsBox.append(h('button', { class: 'btn ghost sm', type: 'button', style: 'margin-top:8px', onclick: () => { r.items.push({ id: uid(), name: '', qty: 1, price: '', people: {} }); persist(); drawItems(); drawAdj(); const ins = itemsBox.querySelectorAll('.rc-row input[type=text]'); if (ins.length) ins[ins.length - 1].focus(); } }, '+ Add item'),
        note('Price is the line total as printed. Tap names to say who had it – tap again for ×2, ×3… Nobody ticked = shared by everyone.'));
    }
    recalc();
  }
  function drawAdj() {
    clear(adjBox);
    const opts = () => { const seen = new Set(); const o = [['all', 'Whole receipt (spread by price)']]; r.items.forEach(i => { const k = rcKey(i.name); if (!seen.has(k) && i.name) { seen.add(k); o.push([i.id, i.name]); } }); return o; };
    if (!r.adj.length) adjBox.append(h('p', { class: 'muted small' }, 'No discounts or charges found.'));
    r.adj.forEach((a, idx) => {
      if (a.target !== 'all') { const t = r.items.find(i => i.id === a.target); if (!t) a.target = 'all'; else { const first = r.items.find(i => rcKey(i.name) === rcKey(t.name)); if (first) a.target = first.id; } }
      adjBox.append(h('div', { class: 'lrow' }, h('div', { class: 'lgrid' },
        field(a.kind === 'charge' ? 'Charge' : 'Discount', bind(a, 'name', persist, { type: 'text' })), field('£', bind(a, 'amount', () => { persist(); recalc(); }, Object.assign({}, NUM))),
        field('Type', sel(a, 'kind', [['discount', '− Discount'], ['charge', '+ Charge / service']], () => { persist(); drawAdj(); recalc(); })),
        field('Applies to', sel(a, 'target', opts(), () => { persist(); recalc(); }))),
        h('button', { class: 'icon-btn del', type: 'button', 'aria-label': 'Remove', onclick: () => { const [gone] = r.adj.splice(idx, 1); persist(); drawAdj(); recalc(); undoable('Removed', () => { r.adj.splice(idx, 0, gone); persist(); drawAdj(); recalc(); }, { item: gone, arr: r.adj, idx: idx }); } }, ic('x', 16))),
        a.was ? h('div', { class: 'tiny warn', style: 'margin:-4px 0 6px' }, `Auto-corrected from £${num(a.was).toFixed(2)} – check against the photo`) : null);
    });
    adjBox.append(h('div', { class: 'btn-row' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { r.adj.push({ id: uid(), name: 'Discount', amount: '', kind: 'discount', target: 'all' }); persist(); drawAdj(); } }, '+ Discount'),
      h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { r.adj.push({ id: uid(), name: 'Service charge', amount: '', kind: 'charge', target: 'all' }); persist(); drawAdj(); } }, '+ Charge')),
      note('Item discounts (e.g. Clubcard or Nectar prices) come off that item – shared between identical items. Whole-receipt discounts, coupons and service charges are spread across items in proportion to price.'));
  }
  function drawRaw() {
    clear(rawBox); if (!r.raw) return;
    const ta = h('textarea', { style: 'min-height:160px;font-family:ui-monospace,Menlo,monospace;font-size:13px' }); ta.value = r.raw;
    rawBox.append(h('details', null, h('summary', { class: 'small', style: 'cursor:pointer;font-weight:600' }, 'Text read from the photo (fix mistakes here)'), ta,
      h('div', { class: 'btn-row' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: async () => { r.raw = ta.value; if (r.items.length && !(await ask('Re-read the items from this text? Your edits to items and discounts will be replaced.', 'Re-read'))) return; applyParse(); } }, 'Re-read items from text'))));
  }
  function drawPhoto() {
    clear(photoBox);
    const fileIn = h('input', { type: 'file', accept: 'image/*', style: 'display:none' }); let appendMode = false;
    fileIn.addEventListener('change', () => { const f = fileIn.files[0]; fileIn.value = ''; if (f) scan(f, appendMode); });
    photoBox.append(fileIn, h('div', { class: 'btn-row', style: 'margin-top:0' },
      h('button', { class: 'btn', type: 'button', onclick: () => { appendMode = false; fileIn.click(); } }, r.raw ? '📷 Scan a different photo' : '📷 Take or choose a photo'),
      r.raw ? h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { appendMode = true; fileIn.click(); } }, '+ Add next part (long receipt)') : null,
      lastFile ? h('button', { class: 'btn ghost sm', type: 'button', onclick: () => scan(lastFile, false) }, 'Read photo again') : null),
      r.photo ? h('img', { src: r.photo, alt: 'Receipt', class: 'rc-photo', onclick: () => sheet('Receipt', () => h('img', { src: r.photo, alt: 'Receipt', style: 'width:100%;border-radius:12px' })) }) : null,
      status, note('Tips: flat receipt, good light, fill the frame, no shadows. Reading happens on your phone – the photo is not uploaded anywhere.'));
  }
  function applyParse() {
    const p = CALC.parseReceipt(r.raw);
    p.items.forEach(i => i.price = Number(i.price).toFixed(2));
    r.items = p.items; r.adj = p.adj; if (p.total != null) r.total = p.total.toFixed(2); if (p.store && !r.storeEdited) r.store = p.store; if (p.date) r.date = p.date;
    persist(); drawAll();
    toast(p.items.length ? `Found ${plural(p.items.length, 'item')}${p.adj.length ? ' and ' + plural(p.adj.length, 'adjustment') : ''}` : 'No items found – check the text or add items by hand');
  }
  async function scan(file, append) {
    lastFile = file;
    const prog = h('div', { class: 'bar', style: 'margin-top:8px' }, h('i', { style: { width: '3%' } })); const msg = h('p', { class: 'small', style: 'margin:8px 0 0' }, 'Preparing photo…');
    clear(status).append(msg, prog);
    const LBL = { 'loading tesseract core': 'Loading the text reader (first time only)…', 'initializing tesseract': 'Starting the text reader…', 'loading language traineddata': 'Loading English text model (first time only)…', 'initializing api': 'Starting…', 'recognizing text': 'Reading the receipt…' };
    try {
      const base = await prepReceipt(file, false); let enh = null;
      if (!append || !r.photo) { try { r.photo = await shrinkImage(file, 700, 0.55); } catch (e) {} }
      const passes = [{ e: false, psm: '6', t: '' }, { e: true, psm: '6', t: ' – trying stronger contrast' }, { e: false, psm: '11', t: ' – trying another layout' }, { e: true, psm: '11', t: ' – one more try' }];
      let best = null;
      for (let k = 0; k < passes.length; k++) {
        const ps = passes[k]; if (ps.e && !enh) { const k2 = document.createElement('canvas'); k2.width = base.width; k2.height = base.height; k2.getContext('2d').drawImage(base, 0, 0); enh = adaptiveThreshold(k2); }
        const text = await OCR.read(ps.e ? enh : base, ps.psm, m => { if (m.status) msg.textContent = (LBL[m.status] || m.status) + (m.status === 'recognizing text' ? ps.t : ''); if (typeof m.progress === 'number') prog.firstChild.style.width = Math.round((m.status === 'recognizing text' ? 0.3 + 0.7 * (k + m.progress) / passes.length : m.progress * 0.3) * 100) + '%'; });
        const pr = CALC.parseReceipt(append && r.raw ? r.raw + '\n' + text : text); const cc = CALC.receiptCalc(pr, []);
        const ok = pr.total != null && pr.items.length > 0 && Math.abs(cc.finalTotal - pr.total) < 0.015;
        const score = (ok ? 1000 : 0) + pr.items.length * 10 + (pr.total != null ? 5 : 0) + pr.adj.length;
        if (!best || score > best.score) best = { text, score, ok };
        if (ok) break;
      }
      const text = best.text;
      r.raw = append && r.raw ? r.raw.replace(/\n?$/, '\n') + text : text;
      clear(status); applyParse();
    } catch (e) { console.error(e); clear(status).append(h('p', { class: 'err small' }, 'Could not read the photo: ' + (e.message || e) + (location.protocol === 'file:' ? ' (open the app from its web address, not as a file)' : ''))); }
  }
  function drawAll() { drawPhoto(); drawRaw(); drawItems(); drawAdj(); detailsDraw(); }
  const detailsBox = h('div');
  function detailsDraw() {
    clear(detailsBox).append(grid(field('Description', bind(r, 'store', () => { r.storeEdited = true; persist(); }, { type: 'text', placeholder: 'e.g. Tesco shop' })), tf('Date', r, 'date', persist, { type: 'date' }),
      people.length ? sf('Paid by', r, 'paidBy', people.map(p => [p.id, p.name]), () => { persist(); recalc(); }) : null, nf('Receipt total £ (to check)', r, 'total', () => { persist(); recalc(); })),
      (() => { if (r.logSpend === undefined) r.logSpend = true; const me = findMe(people, Prefs.get()); return h('div', { style: 'margin-top:10px' }, cf(me ? `Add ${me.name === 'Me' ? 'my' : me.name + '’s'} share to Spending tracker` : 'Add my share to Spending tracker', r, 'logSpend', persist), me ? null : note('Name yourself "Me" in People (or set your name in Settings) so it knows which share is yours.')); })());
  }
  function commit() {
    const c = CALC.receiptCalc(r, people);
    if (!r.items.length || !(c.finalTotal > 0)) return toast('Add at least one item');
    if (!people.length) return toast('Add people first');
    const w = {}; people.forEach(p => w[p.id] = Math.round((c.perPerson[p.id] || 0) * 100));
    const data = { desc: r.store || 'Receipt', amount: c.finalTotal.toFixed(2), paidBy: r.paidBy, w, uneven: true, receipt: clone(r) };
    let e = st.editing && st.expenses.find(x => x.id === st.editing);
    if (e) Object.assign(e, data); else { e = { id: uid(), ...data }; st.expenses.push(e); }
    const me = findMe(people, Prefs.get());
    if (r.logSpend !== false && me && c.perPerson[me.id] > 0) {
      const sp = Store.get('spending', null) || { cats: clone(SPEND_CATS), entries: [], rules: SPEND_RULES, tab: 'month', month: monthKey(new Date()) };
      const names = (sp.cats || SPEND_CATS).map(x => x.name); let cat = CALC.categorise(r.store || '', sp.rules || SPEND_RULES);
      if ((cat === 'Other' || !names.includes(cat)) && STORES.slice(0, 13).some(n => rcKey(r.store).includes(rcKey(n).replace(/ s$/, '')))) cat = 'Groceries';
      if (!names.includes(cat)) cat = names.includes('Other') ? 'Other' : names[0];
      const entry = { id: 'rc-' + e.id, date: r.date || todayISO(), amount: c.perPerson[me.id].toFixed(2), cat, note: `${r.store || 'Receipt'} (my share)`, auto: 'receipt' };
      sp.entries = sp.entries || []; const i = sp.entries.findIndex(x => x.id === entry.id); if (i >= 0) sp.entries[i] = entry; else sp.entries.push(entry); Store.set('spending', sp);
    }
    toast(`${st.editing ? 'Updated' : 'Added'} ${gbp(c.finalTotal)} – split by item`); exit();
  }
  root.append(h('div', { class: 'btn-row', style: 'margin:0 0 12px' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: async () => { if (!r.items.length || await ask('Leave without adding this receipt? Your progress is kept for next time.', 'Leave')) { st.view = ''; if (st.editing) { st.receiptDraft = null; st.editing = null; } saveNow(); route(); } } }, '‹ Bill splitter'),
    h('button', { class: 'btn danger sm', type: 'button', onclick: async () => { if (await ask('Discard this receipt?', 'Discard')) exit(); } }, 'Discard')),
    card('Receipt', photoBox, rawBox), card('Details', detailsBox), card('Items', itemsBox), card('Discounts & charges', adjBox), card('Check', checkBox), card('Who pays what', whoBox),
    h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', style: 'flex:1', onclick: commit }, st.editing ? 'Save changes' : 'Add to bill splitter')));
  drawAll();
}
