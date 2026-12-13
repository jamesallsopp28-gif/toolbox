'use strict';
/* ================= Core: storage, DOM helpers, formatting ================= */
const APP_VERSION = '3.0.0';
const TOOLS = [];
const GROUPS = ['Money', 'Uni & study', 'Engineering', 'Everyday'];
const CALC = {}; // pure calculation functions (exposed for testing)
function tool(def) { const i = TOOLS.findIndex(t => t.id === def.id); if (i >= 0) { Object.assign(TOOLS[i], def); delete TOOLS[i].lazy; } else TOOLS.push(def); }

/* DOM append() would print "null" for empty optional parts – skip them everywhere instead. */
(() => { const ap = Element.prototype.append; Element.prototype.append = function (...nodes) { return ap.apply(this, nodes.flat(Infinity).filter(n => n != null && n !== false)); }; })();
const clone = o => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);

const NOSYNC = new Set(['_sync', '_lock', '_mtime', '_meta', '_recent', '_last', '_usage', '_trash']);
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
        if (!mtime && key[0] !== '_' && key !== 'history' && typeof savedFlash === 'function') savedFlash();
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
const PERSIST = {};
function persisted(key, def) {
  const s = Store.get(key, def);
  const st = (s && typeof s === 'object') ? s : clone(def);
  for (const k in def) if (!(k in st)) st[k] = clone(def[k]);
  let t = null;
  PERSIST[key] = st;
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
const NUM = { type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done' };   // decimal keypad; text so a tap can select the old value
const NUMNEG = { type: 'number', step: 'any', enterkeyhint: 'done' };                            // keyboard with a minus sign
/* Explain a term in a small sheet (ⓘ buttons) */
function infoBtn(term, text) { return h('button', { class: 'info-btn', type: 'button', 'aria-label': 'What is ' + term + '?', onclick: e => { e.preventDefault(); e.stopPropagation(); sheet(term, () => h('p', { style: 'font-size:16px;line-height:1.5' }, text)); } }, 'i'); }
function glossFor(label) { if (typeof GLOSS === 'undefined' || typeof label !== 'string') return null; for (const [re, term, text] of GLOSS_RE()) if (re.test(label)) return [term, text]; return null; }
/* Inline validation for number boxes */
function validateNum(input, opts = {}) {
  const msg = h('span', { class: 'err-msg', role: 'alert' });
  const check = () => {
    const v = String(input.value || '').trim(); let m = '';
    if (v !== '') { const n = parseFloat(v.replace(/[,£\s]/g, '')); if (!isFinite(n) || !/^[-+]?[£]?\s*[\d,]*\.?\d*\s*$/.test(v)) m = 'Enter a number, e.g. 12.5';
      else if (opts.min != null && n < opts.min) m = opts.min === 0 ? 'Can’t be negative' : `Must be at least ${opts.min}`;
      else if (opts.max != null && n > opts.max) m = `Must be ${opts.max} or less`; }
    msg.textContent = m; input.classList.toggle('invalid', !!m);
  };
  input.addEventListener('input', check); input.addEventListener('blur', check); setTimeout(check, 0);
  return msg;
}
function stepperWrap(input, opts = {}) {
  const by = opts.stepBy || 1, min = opts.min ?? 0, max = opts.max ?? Infinity;
  const go = d => { let v = num(input.value) + d * by; v = Math.min(max, Math.max(min, Math.round(v * 1000) / 1000)); input.value = String(v); input.dispatchEvent(new Event('input', { bubbles: true })); };
  return h('div', { class: 'stepper' }, h('button', { type: 'button', 'aria-label': 'Decrease', onclick: e => { e.preventDefault(); go(-1); } }, '−'), input, h('button', { type: 'button', 'aria-label': 'Increase', onclick: e => { e.preventDefault(); go(1); } }, '+'));
}
/* Collapsible sections */
function more(...kids) { return h('details', { class: 'more' }, h('summary', null, 'More options'), h('div', { class: 'grid', style: 'margin-top:10px' }, ...kids)); }
function fold(title, ...kids) { return h('details', { class: 'more' }, h('summary', null, title), h('div', { style: 'margin-top:10px' }, ...kids)); }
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
function field(label, control, hint, cls, opts = {}) {
  const g = glossFor(label);
  const isNum = control && control.tagName === 'INPUT' && (control.inputMode === 'decimal' || control.type === 'number');
  const inner = isNum && opts.stepper ? stepperWrap(control, opts) : control;
  return h('label', { class: 'field' + (cls ? ' ' + cls : '') }, h('span', { class: 'lbl' }, label, g ? infoBtn(g[0], g[1]) : null), inner,
    isNum ? validateNum(control, { min: opts.neg ? null : (opts.min ?? 0), max: opts.max }) : null, hint ? h('span', { class: 'hint' }, hint) : null);
}
function nf(label, state, key, onChange, opts = {}) {
  return field(label, bind(state, key, onChange, Object.assign({}, opts.neg ? NUMNEG : NUM, { placeholder: opts.ph ?? '' })), opts.hint, opts.cls, opts);
}
function tf(label, state, key, onChange, opts = {}) { return field(label, bind(state, key, onChange, { type: opts.type || 'text', placeholder: opts.ph || '' }), opts.hint, opts.cls); }
function sf(label, state, key, options, onChange, opts = {}) { return field(label, sel(state, key, options, onChange), opts.hint, opts.cls); }
function cf(label, state, key, onChange) { return field(label, bind(state, key, onChange, { type: 'checkbox' }), null, 'chk'); }
function card(title, ...kids) { return h('section', { class: 'card' }, title ? h('h3', null, title) : null, ...kids); }
function grid(...kids) { return h('div', { class: 'grid' }, ...kids); }
function stat(k, v, cls) { const g = glossFor(k); return h('div', { class: 'stat' + (cls ? ' ' + cls : '') }, h('div', { class: 'k' }, k, g ? infoBtn(g[0], g[1]) : null), h('div', { class: 'v' }, v)); }
function stats(...items) { return h('div', { class: 'stats' }, ...items); }
function table(head, rows, opts = {}) {
  return h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
    head ? h('thead', null, h('tr', null, head.map(c => h('th', null, c)))) : null,
    h('tbody', null, rows.map(r => h('tr', { class: r.cls || null }, (r.cells || r).map(c => h('td', null, c)))))));
}
function bar(frac) { return h('div', { class: 'bar' }, h('i', { style: { width: Math.max(0, Math.min(1, frac || 0)) * 100 + '%' } })); }
function pill(text, tone) { return h('span', { class: 'pill' + (tone ? ' ' + tone : '') }, text); }
/* Small print: short notes stay visible; long ones fold behind ⓘ so screens stay clean. Warnings always show. */
function note(...t) {
  const txt = t.map(x => typeof x === 'string' ? x : (x && x.textContent) || '').join('');
  const urgent = t.some(x => x && x.nodeType === 1 && /\b(warn|bad|err)\b/.test(x.className || ''));
  if (urgent || txt.length <= 95) return h('p', { class: 'note' }, ...t);
  const first = (txt.match(/^.{20,70}?[.:!?](\s|$)/) || [txt.slice(0, 60).replace(/\s\S*$/, '') + '…'])[0].trim();
  return h('details', { class: 'fine' }, h('summary', null, h('span', { class: 'fi' }, 'i'), first), h('p', { class: 'note', style: 'margin-top:4px' }, ...t));
}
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
function listEditor({ rows, fields, make, onChange, addLabel = 'Add', empty, dup }) {
  const body = h('div');
  const doneKey = (fields.find(f => f.type === 'check' && f.key === 'done') || {}).key;
  function render() {
    clear(body);
    if (!rows.length && empty) body.appendChild(h('p', { class: 'muted small' }, empty));
    rows.forEach((r, i) => {
      const g = h('div', { class: 'lgrid' });
      for (const f of fields) {
        let c;
        if (f.type === 'select') c = sel(r, f.key, typeof f.options === 'function' ? f.options() : f.options, () => onChange());
        else if (f.type === 'check') c = bind(r, f.key, () => onChange(), { type: 'checkbox' });
        else if (f.type === 'num') { c = bind(r, f.key, () => onChange(), Object.assign({}, f.neg ? NUMNEG : NUM, { placeholder: f.ph || '' })); g.appendChild(field(f.label, c, null, f.wide ? 'wide' : null, { stepper: f.stepper, min: f.min, max: f.max, neg: f.neg })); continue; }
        else c = bind(r, f.key, () => onChange(), { type: f.type || 'text', placeholder: f.ph || '' });
        const warn = f.future ? h('span', { class: 'err-msg warn-msg' }) : null;
        if (warn) { const chk = () => { warn.textContent = c.value && c.value < todayISO() && !(doneKey && r[doneKey]) ? 'This date has passed' : ''; }; c.addEventListener('input', chk); chk(); }
        g.appendChild(h('label', { class: 'field' + (f.wide ? ' wide' : '') + (f.type === 'check' ? ' chk' : '') }, h('span', { class: 'lbl' }, f.label, glossFor(f.label) ? infoBtn(...glossFor(f.label)) : null), c, warn));
      }
      const del = () => { const [gone] = rows.splice(i, 1); render(); onChange(); undoable('Removed', () => { rows.splice(i, 0, gone); render(); onChange(); }, { item: gone, arr: rows, idx: i }); };
      const row = h('div', { class: 'lrow' }, g, h('div', { class: 'row-acts' },
        dup ? h('button', { class: 'icon-btn del', type: 'button', 'aria-label': 'Duplicate', title: 'Same again', onclick: () => { const c2 = clone(r); if ('id' in c2) c2.id = uid(); if ('date' in c2) c2.date = todayISO(); rows.splice(i + 1, 0, c2); render(); onChange(); toast('Duplicated'); } }, ic('copy', 16)) : null,
        h('button', { class: 'icon-btn del', type: 'button', 'aria-label': 'Remove', onclick: del }, ic('x', 16))));
      body.appendChild(swipeable(row, { left: del, right: doneKey ? () => { r[doneKey] = !r[doneKey]; render(); onChange(); toast(r[doneKey] ? 'Marked done' : 'Marked not done'); } : null }));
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
    for (const p of people) chips.appendChild(h('span', { class: 'chip', role: 'button', title: 'Edit', onclick: () => personSheet(p) }, p.name, p.pay ? h('span', { class: 'x' }, ic('link', 12)) : null, h('span', { class: 'x' }, ic('pencil', 12))));
    if (!people.length) chips.appendChild(h('span', { class: 'muted small' }, 'No one added yet'));
  }
  function personSheet(p) {
    sheet(p.name, close => { const f = { name: p.name, pay: p.pay || '' };
      return h('div', null, grid(tf('Name', f, 'name', null), tf('Payment link or bank details (optional)', f, 'pay', null, { ph: 'e.g. monzo.me/alex or Sort 12-34-56 Acc 12345678', cls: 'wide' })),
        note('Shown on settle-up so people can pay this person in one tap. Monzo.me and PayPal.me links open with the amount filled in. Stored on your phone only.'),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: () => { p.name = f.name.trim() || p.name; p.pay = f.pay.trim(); draw(); onChange(); close(); } }, 'Save'),
          h('button', { class: 'btn danger', type: 'button', onclick: () => { const i = people.indexOf(p); people.splice(i, 1); draw(); onChange(); close(); undoable(`Removed ${p.name}`, () => { people.splice(i, 0, p); draw(); onChange(); }, { item: p, arr: people, idx: i }); } }, 'Remove'))); });
  }
  draw();
  return card(label, chips, h('div', { style: 'display:flex;gap:8px;margin-top:10px' }, inp, h('button', { class: 'btn', type: 'button', onclick: addP }, 'Add')), note('Tap a name to rename it, add a payment link, or remove it.'));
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
