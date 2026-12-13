'use strict';
/* ================= Core: storage, DOM helpers, formatting ================= */
const APP_VERSION = '2.1.0';
const TOOLS = [];
const GROUPS = ['Money', 'Uni & study', 'Engineering', 'Life', 'Everyday'];
const CALC = {}; // pure calculation functions (exposed for testing)
function tool(def) { TOOLS.push(def); }

/* DOM append() would print "null" for empty optional parts – skip them everywhere instead. */
(() => { const ap = Element.prototype.append; Element.prototype.append = function (...nodes) { return ap.apply(this, nodes.flat(Infinity).filter(n => n != null && n !== false)); }; })();
const clone = o => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);

const NOSYNC = new Set(['_sync', '_lock', '_mtime', '_meta', '_recent', '_last']);
const Store = (() => {
  const mem = {};
  let ok = false;
  try { localStorage.setItem('tb:__t', '1'); localStorage.removeItem('tb:__t'); ok = true; } catch (e) { ok = false; }
  const P = 'tb:';
  return {
    get persistent() { return ok; },
    get(key, def) {
      try {
        const raw = ok ? localStorage.getItem(P + key) : mem[key];
        if (raw == null) return clone(def);
        return JSON.parse(raw);
      } catch (e) { return clone(def); }
    },
    set(key, val, mtime) {
      const s = JSON.stringify(val);
      try { if (ok) localStorage.setItem(P + key, s); else mem[key] = s; } catch (e) { mem[key] = s; if (/quota/i.test(e && e.name || '')) setTimeout(() => typeof toast === 'function' && toast('Storage full – remove some photos or old data'), 0); }
      if (!NOSYNC.has(key) && key !== '_mtime') {
        const mt = this.get('_mtime', {}); mt[key] = mtime || Date.now();
        try { const t = JSON.stringify(mt); if (ok) localStorage.setItem(P + '_mtime', t); else mem._mtime = t; } catch (e) {}
        if (!mtime && this.onChange) try { this.onChange(key); } catch (e) {}
      }
    },
    remove(key) { try { if (ok) localStorage.removeItem(P + key); else delete mem[key]; } catch (e) {} },
    keys() {
      if (!ok) return Object.keys(mem);
      const out = [];
      try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(P) && k !== 'tb:__t') out.push(k.slice(P.length)); } } catch (e) {}
      return out;
    },
    exportAll() { const o = {}; for (const k of this.keys()) o[k] = this.get(k, null); return { app: 'toolbox', version: APP_VERSION, exported: new Date().toISOString(), data: o }; },
    importAll(obj) { const d = obj && obj.data ? obj.data : obj; let n = 0; for (const k in d) { this.set(k, d[k]); n++; } return n; },
    clearAll() { for (const k of this.keys()) { try { if (ok) localStorage.removeItem(P + k); else delete mem[k]; } catch (e) {} } }
  };
})();

/** Load persisted state for a tool, filling in any missing default keys. Returns [state, save]. */
function persisted(key, def) {
  const s = Store.get(key, def);
  const st = (s && typeof s === 'object') ? s : clone(def);
  for (const k in def) if (!(k in st)) st[k] = clone(def[k]);
  let t = null;
  const save = () => { clearTimeout(t); t = setTimeout(() => Store.set(key, st), 150); };
  return [st, save];
}

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  let value;
  if (props) for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') { if (typeof v === 'string') el.style.cssText = v; else Object.assign(el.style, v); }
    else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value') value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'textContent') el[k] = v;
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  if (value !== undefined) el.value = value;
  return el;
}
function add(el, kids) {
  for (const c of [kids].flat(Infinity)) {
    if (c == null || c === false) continue;
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
function svg(tag, attrs, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs || {}) el.setAttribute(k, attrs[k]);
  for (const c of kids.flat()) if (c) el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}

/* numbers */
const num = v => { if (typeof v === 'number') return isFinite(v) ? v : 0; const n = parseFloat(String(v ?? '').replace(/[,£$€\s]/g, '')); return isFinite(n) ? n : 0; };
const has = v => v !== '' && v != null && isFinite(parseFloat(String(v).replace(/[,£\s]/g, '')));
const GBPF = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
const gbp = n => (isFinite(n) ? GBPF.format(Math.abs(n) < 0.005 ? 0 : n) : '—');
const gbp0 = n => (isFinite(n) ? new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(n) : '—');
const fmt = (n, dp = 2) => (isFinite(n) ? Number(n).toLocaleString('en-GB', { maximumFractionDigits: dp, minimumFractionDigits: 0 }) : '—');
const fmtFixed = (n, dp = 2) => (isFinite(n) ? Number(n).toLocaleString('en-GB', { maximumFractionDigits: dp, minimumFractionDigits: dp }) : '—');
const pct = (n, dp = 1) => (isFinite(n) ? fmtFixed(n * 100, dp) + '%' : '—');
function sig(n, p = 6) {
  if (!isFinite(n)) return '—';
  if (n === 0) return '0';
  const a = Math.abs(n);
  if (a >= 1e9 || a < 1e-4) return n.toExponential(4).replace(/\.?0+e/, 'e');
  const s = Number(n.toPrecision(p));
  return s.toLocaleString('en-GB', { maximumFractionDigits: 10 });
}
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* dates */
const DAY = 86400000;
function todayISO() { const d = new Date(); return isoOf(d); }
function isoOf(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function parseISO(s) { if (!s) return null; const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (!m) return null; return new Date(+m[1], +m[2] - 1, +m[3]); }
function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function daysBetween(a, b) { return Math.round((startOfDay(b) - startOfDay(a)) / DAY); }
const DFMT = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const DFMT_S = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const MFMT = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
function addMonths(d, n) { const day = d.getDate(); const r = new Date(d.getFullYear(), d.getMonth() + n, 1); const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate(); r.setDate(Math.min(day, last)); return r; }

/* ================= UI building blocks ================= */
const NUM = { type: 'number', inputmode: 'decimal', step: 'any' };
function bind(state, key, onChange, attrs = {}) {
  const isCheck = attrs.type === 'checkbox';
  const el = h('input', attrs);
  if (isCheck) el.checked = !!state[key]; else el.value = state[key] ?? '';
  el.addEventListener(isCheck ? 'change' : 'input', () => { state[key] = isCheck ? el.checked : el.value; onChange && onChange(key); });
  return el;
}
function sel(state, key, options, onChange) {
  const el = h('select', null, options.map(o => Array.isArray(o) ? h('option', { value: o[0] }, o[1]) : h('option', { value: o }, o)));
  el.value = state[key];
  if (el.value !== String(state[key]) && options.length) { state[key] = el.value; }
  el.addEventListener('change', () => { state[key] = el.value; onChange && onChange(key); });
  return el;
}
function field(label, control, hint, cls) { return h('label', { class: 'field' + (cls ? ' ' + cls : '') }, h('span', { class: 'lbl' }, label), control, hint ? h('span', { class: 'hint' }, hint) : null); }
function nf(label, state, key, onChange, opts = {}) {
  return field(label, bind(state, key, onChange, Object.assign({}, NUM, { placeholder: opts.ph ?? '', min: opts.min, step: opts.step || 'any' })), opts.hint, opts.cls);
}
function tf(label, state, key, onChange, opts = {}) { return field(label, bind(state, key, onChange, { type: opts.type || 'text', placeholder: opts.ph || '' }), opts.hint, opts.cls); }
function sf(label, state, key, options, onChange, opts = {}) { return field(label, sel(state, key, options, onChange), opts.hint, opts.cls); }
function cf(label, state, key, onChange) { return field(label, bind(state, key, onChange, { type: 'checkbox' }), null, 'chk'); }
function card(title, ...kids) { return h('section', { class: 'card' }, title ? h('h3', null, title) : null, ...kids); }
function grid(...kids) { return h('div', { class: 'grid' }, ...kids); }
function stat(k, v, cls) { return h('div', { class: 'stat' + (cls ? ' ' + cls : '') }, h('div', { class: 'k' }, k), h('div', { class: 'v' }, v)); }
function stats(...items) { return h('div', { class: 'stats' }, ...items); }
function table(head, rows, opts = {}) {
  return h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
    head ? h('thead', null, h('tr', null, head.map(c => h('th', null, c)))) : null,
    h('tbody', null, rows.map(r => h('tr', { class: r.cls || null }, (r.cells || r).map(c => h('td', null, c)))))));
}
function bar(frac) { return h('div', { class: 'bar' }, h('i', { style: { width: Math.max(0, Math.min(1, frac || 0)) * 100 + '%' } })); }
function pill(text, tone) { return h('span', { class: 'pill' + (tone ? ' ' + tone : '') }, text); }
function note(...t) { return h('p', { class: 'note' }, ...t); }
function seg(options, value, onPick) {
  const wrap = h('div', { class: 'seg', role: 'tablist' });
  const draw = v => { clear(wrap); for (const [val, label] of options) wrap.appendChild(h('button', { class: val === v ? 'on' : null, type: 'button', onclick: () => { draw(val); onPick(val); } }, label)); };
  draw(value);
  return wrap;
}
/** In-page confirm dialog (works where the browser blocks confirm()). Resolves true/false. */
function ask(msg, okLabel = 'OK') {
  return new Promise(resolve => {
    const back = h('div', { class: 'modal-back' });
    const done = v => { back.remove(); document.removeEventListener('keydown', key); resolve(v); };
    const key = e => { if (e.key === 'Escape') done(false); };
    const ok = h('button', { class: 'btn dangerfill', type: 'button', onclick: () => done(true) }, okLabel);
    back.appendChild(h('div', { class: 'modal', role: 'alertdialog', 'aria-modal': 'true' }, h('p', null, msg),
      h('div', { class: 'btn-row', style: 'justify-content:flex-end' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => done(false) }, 'Cancel'), ok)));
    back.addEventListener('click', e => { if (e.target === back) done(false); });
    document.addEventListener('keydown', key);
    document.body.appendChild(back); ok.focus();
  });
}
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 1800); }
function out() { return h('div'); } // output container; tools fill it in update()

/**
 * Editable list of rows. Edits update the row objects in place and call onChange
 * (the list itself re-renders only on add/remove so typing never loses focus).
 */
function listEditor({ rows, fields, make, onChange, addLabel = 'Add', empty }) {
  const body = h('div');
  function render() {
    clear(body);
    if (!rows.length && empty) body.appendChild(h('p', { class: 'muted small' }, empty));
    rows.forEach((r, i) => {
      const g = h('div', { class: 'lgrid' });
      for (const f of fields) {
        let c;
        if (f.type === 'select') c = sel(r, f.key, typeof f.options === 'function' ? f.options() : f.options, () => onChange());
        else if (f.type === 'check') c = bind(r, f.key, () => onChange(), { type: 'checkbox' });
        else if (f.type === 'num') c = bind(r, f.key, () => onChange(), Object.assign({}, NUM, { placeholder: f.ph || '' }));
        else c = bind(r, f.key, () => onChange(), { type: f.type || 'text', placeholder: f.ph || '' });
        g.appendChild(h('label', { class: 'field' + (f.wide ? ' wide' : '') + (f.type === 'check' ? ' chk' : '') }, h('span', { class: 'lbl' }, f.label), c));
      }
      body.appendChild(h('div', { class: 'lrow' }, g, h('button', { class: 'icon-btn del', type: 'button', 'aria-label': 'Remove', onclick: () => { const [gone] = rows.splice(i, 1); render(); onChange(); undoable('Removed', () => { rows.splice(i, 0, gone); render(); onChange(); }); } }, '✕')));
    });
  }
  render();
  const wrap = h('div', null, body, h('button', {
    class: 'btn ghost sm', type: 'button', style: 'margin-top:6px', onclick: () => {
      rows.push(make()); render(); onChange();
      const inp = body.lastElementChild && body.lastElementChild.querySelector('input,select'); if (inp) inp.focus();
    }
  }, '+ ' + addLabel));
  wrap.refresh = render;
  return wrap;
}

/** Editable list of people as chips. people: [{id,name}] */
function peopleEditor(people, onChange, label = 'People') {
  const chips = h('div', { class: 'chips' });
  const inp = h('input', { type: 'text', placeholder: 'Add a name', enterkeyhint: 'done' });
  const addP = () => { const n = inp.value.trim(); if (!n) return; people.push({ id: uid(), name: n }); inp.value = ''; draw(); onChange(); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addP(); } });
  function draw() {
    clear(chips);
    for (const p of people) chips.appendChild(h('span', { class: 'chip', title: 'Remove', onclick: () => { const i = people.indexOf(p); people.splice(i, 1); draw(); onChange(); undoable(`Removed ${p.name}`, () => { people.splice(i, 0, p); draw(); onChange(); }); } }, p.name, h('span', { class: 'x' }, '✕')));
    if (!people.length) chips.appendChild(h('span', { class: 'muted small' }, 'No one added yet'));
  }
  draw();
  return card(label, chips, h('div', { style: 'display:flex;gap:8px;margin-top:10px' }, inp, h('button', { class: 'btn', type: 'button', onclick: addP }, 'Add')));
}

/** Toggle chips to choose a subset of people. sel: object {id:true} */
function pickPeople(people, chosen, onChange) {
  const wrap = h('div', { class: 'chips' });
  const draw = () => {
    clear(wrap);
    for (const p of people) wrap.appendChild(h('span', { class: 'chip' + (chosen[p.id] ? ' on' : ''), onclick: () => { if (chosen[p.id]) delete chosen[p.id]; else chosen[p.id] = true; draw(); onChange(); } }, p.name));
  };
  draw();
  return wrap;
}

/** Minimal line chart (SVG). series: [{values:[...], color}] */
function lineChart(values, { height = 140, labelEvery = 5, yFmt = gbp0, xLabel = i => i } = {}) {
  const W = 340, H = height, pad = { l: 46, r: 8, t: 8, b: 20 };
  const max = Math.max(1, ...values), n = values.length;
  const x = i => pad.l + (n <= 1 ? 0 : i * (W - pad.l - pad.r) / (n - 1));
  const y = v => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const d = values.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img' });
  for (const f of [0, 0.5, 1]) {
    s.appendChild(svg('line', { x1: pad.l, x2: W - pad.r, y1: y(max * f), y2: y(max * f), stroke: 'var(--line)', 'stroke-width': 1 }));
    s.appendChild(svg('text', { x: pad.l - 6, y: y(max * f) + 4, 'text-anchor': 'end', 'font-size': 10, fill: 'var(--muted)' }, yFmt(max * f)));
  }
  for (let i = 0; i < n; i += labelEvery) s.appendChild(svg('text', { x: x(i), y: H - 5, 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--muted)' }, xLabel(i)));
  s.appendChild(svg('path', { d: d + ` L${x(n - 1)} ${y(0)} L${x(0)} ${y(0)} Z`, fill: 'var(--accent)', opacity: .12 }));
  s.appendChild(svg('path', { d, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.2, 'stroke-linejoin': 'round' }));
  return s;
}

function beep(times = 3) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = beep.ctx || (beep.ctx = new AC());
    if (ctx.state === 'suspended') ctx.resume();
    for (let i = 0; i < times; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain(); const t0 = ctx.currentTime + i * 0.32;
      o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.3, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);
      o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + 0.27);
    }
  } catch (e) {}
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {}
}
