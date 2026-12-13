/* ================= Shared app features: undo, sheets, share, calendar, charts, lock, sync, history ================= */
const pad2 = n => String(n).padStart(2, '0');

/* ---------- Undo snackbar ---------- */
function undoable(msg, undo, trash) {
  let el = document.getElementById('snack');
  if (!el) { el = h('div', { id: 'snack', class: 'snack', role: 'status' }); document.body.appendChild(el); }
  const tid = trash && typeof Trash !== 'undefined' ? Trash.add(trash.item, trash.arr, trash.idx, trash.items) : null;
  clear(el).append(h('span', null, msg), h('button', { type: 'button', onclick: () => { clearTimeout(undoable._t); el.classList.remove('show'); if (tid) Trash.remove(tid); undo(); toast('Restored'); } }, 'Undo'));
  el.classList.add('show'); clearTimeout(undoable._t); undoable._t = setTimeout(() => el.classList.remove('show'), 6000);
}

/* ---------- Bottom sheet ---------- */
function sheet(title, build) {
  const back = h('div', { class: 'sheet-back' });
  const close = () => { back.classList.remove('show'); setTimeout(() => back.remove(), 220); document.removeEventListener('keydown', esc); };
  const esc = e => { if (e.key === 'Escape') close(); };
  const box = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheet-head' }, h('h3', null, title), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, ic('x', 16))));
  add(box, [build(close)]);
  back.appendChild(box); back.addEventListener('click', e => { if (e.target === back) close(); });
  document.addEventListener('keydown', esc); document.body.appendChild(back);
  requestAnimationFrame(() => requestAnimationFrame(() => back.classList.add('show')));
  return close;
}

/* ---------- Share ---------- */
async function shareText(text, title) {
  if (navigator.share) { try { await navigator.share({ title, text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); toast('Copied – paste it anywhere'); } catch (e) { toast('Sharing is not available here'); }
}
function shareRow(getText, title = 'Toolbox') {
  return h('div', { class: 'btn-row' },
    h('button', { class: 'btn soft sm', type: 'button', onclick: () => shareText(getText(), title) }, '↗ Share'),
    h('a', { class: 'btn ghost sm', href: '#', onclick: e => { e.preventDefault(); window.open('https://wa.me/?text=' + encodeURIComponent(getText()), '_blank'); } }, 'WhatsApp'),
    h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { try { navigator.clipboard.writeText(getText()); toast('Copied'); } catch (e) { toast('Copy not available'); } } }, 'Copy'));
}

/* ---------- Calendar (.ics and Google Calendar) ---------- */
const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const icsDay = d => `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
const icsDT = d => `${icsDay(d)}T${pad2(d.getHours())}${pad2(d.getMinutes())}00`;
/** ev: {title, date: Date, time?: 'HH:MM', minutes?, rrule?, notes?, remindDays?} */
CALC.makeICS = function (events) {
  const now = new Date(); const stamp = `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(now.getUTCDate())}T${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}00Z`;
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Toolbox//Personal tools//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const ev of events) {
    if (!ev.date) continue;
    const d = new Date(ev.date); L.push('BEGIN:VEVENT', 'UID:' + uid() + '@toolbox', 'DTSTAMP:' + stamp, 'SUMMARY:' + icsEsc(ev.title));
    if (ev.time && /^\d\d:\d\d/.test(ev.time)) {
      const [hh, mm] = ev.time.split(':').map(Number); d.setHours(hh, mm, 0, 0); const e = new Date(d.getTime() + (ev.minutes || 60) * 60000);
      L.push('DTSTART:' + icsDT(d), 'DTEND:' + icsDT(e));
    } else { const e = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); L.push('DTSTART;VALUE=DATE:' + icsDay(d), 'DTEND;VALUE=DATE:' + icsDay(e)); }
    if (ev.rrule) L.push('RRULE:' + ev.rrule);
    if (ev.notes) L.push('DESCRIPTION:' + icsEsc(ev.notes));
    const rd = ev.remindDays ?? 1;
    if (rd !== null && rd !== false) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(ev.title), ev.time ? `TRIGGER:-P${rd}D` : `TRIGGER:-PT${Math.max(0, rd * 24 - 9)}H`, 'END:VALARM');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.join('\r\n') + '\r\n';
};
function gcalLink(ev) {
  const d = new Date(ev.date); let dates;
  if (ev.time && /^\d\d:\d\d/.test(ev.time)) { const [hh, mm] = ev.time.split(':').map(Number); d.setHours(hh, mm); dates = icsDT(d) + '/' + icsDT(new Date(d.getTime() + (ev.minutes || 60) * 60000)); }
  else dates = icsDay(d) + '/' + icsDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));
  const p = new URLSearchParams({ action: 'TEMPLATE', text: ev.title, dates, details: ev.notes || 'Added from Toolbox', ctz: 'Europe/London' });
  if (ev.rrule) p.set('recur', 'RRULE:' + ev.rrule);
  return 'https://calendar.google.com/calendar/render?' + p.toString();
}
function saveICS(events, name) {
  const text = CALC.makeICS(events); const fname = (name || 'toolbox').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() + '.ics';
  try {
    const file = new File([text], fname, { type: 'text/calendar' });
    if (/iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(() => download(fname, text, 'text/calendar')); return; }
  } catch (e) {}
  download(fname, text, 'text/calendar');
}
function addToCalendar(events, name) {
  events = (Array.isArray(events) ? events : [events]).filter(e => e && e.date);
  if (!events.length) return toast('Add a date first');
  sheet(events.length === 1 ? 'Add to calendar' : `Add ${events.length} events to calendar`, close => h('div', null,
    h('p', { class: 'small muted' }, events.length === 1 ? events[0].title + ' · ' + DFMT.format(events[0].date) + (events[0].time ? ' ' + events[0].time : '') + (events[0].rrule ? ' · repeats' : '') : 'Includes reminders the day before.'),
    h('div', { class: 'list-out' },
      h('button', { class: 'btn', type: 'button', onclick: () => { saveICS(events, name || events[0].title); close(); } }, '📅 Apple / Outlook / any calendar (.ics)'),
      events.length === 1 ? h('a', { class: 'btn ghost', href: gcalLink(events[0]), target: '_blank', rel: 'noopener', onclick: () => close() }, 'Google Calendar') : null),
    note('On iPhone, choose Calendar in the share sheet (or open the downloaded file) and tap Add. On Android, open the downloaded file with your calendar app.')));
}
function calBtn(getEvents, name) { return h('button', { class: 'icon-btn cal-btn', type: 'button', 'aria-label': 'Add to calendar', title: 'Add to calendar', onclick: e => { e.preventDefault(); e.stopPropagation(); addToCalendar(getEvents(), name); } }, ic('calendar-plus', 18)); }

/* ---------- Charts ---------- */
function barChart(items, { fmtV = gbp0, height = 160, color = 'var(--accent)', line } = {}) {
  const W = 340, H = height, pad = { l: 44, r: 6, t: 10, b: 22 }; const n = items.length || 1;
  const max = Math.max(1, ...items.map(i => i.value || 0), line || 0);
  const bw = (W - pad.l - pad.r) / n; const y = v => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img' });
  for (const f of [0, 0.5, 1]) {
    s.appendChild(svg('line', { x1: pad.l, x2: W - pad.r, y1: y(max * f), y2: y(max * f), stroke: 'var(--line)' }));
    s.appendChild(svg('text', { x: pad.l - 5, y: y(max * f) + 4, 'text-anchor': 'end', 'font-size': 10, fill: 'var(--muted)' }, fmtV(max * f)));
  }
  items.forEach((it, i) => {
    const v = Math.max(0, it.value || 0); const x = pad.l + i * bw + bw * 0.18, w = bw * 0.64;
    s.appendChild(svg('rect', { x, y: y(v), width: w, height: Math.max(0, y(0) - y(v)), rx: 3, fill: it.color || color, opacity: it.dim ? .45 : 1 }));
    s.appendChild(svg('text', { x: x + w / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--muted)' }, it.label));
  });
  if (line) { s.appendChild(svg('line', { x1: pad.l, x2: W - pad.r, y1: y(line), y2: y(line), stroke: 'var(--warn)', 'stroke-dasharray': '5 4', 'stroke-width': 1.5 })); }
  return s;
}

/* ---------- Favourites & prefs ---------- */
const Prefs = { get() { return Store.get('_prefs', { theme: 'auto' }); }, set(p) { Store.set('_prefs', p); } };
const favs = () => [...new Set((Prefs.get().favs || []).map(id => id === 'resistor' ? 'electronics' : id))].filter(id => TOOLS.some(t => t.id === id));
function toggleFav(id) { const p = Prefs.get(); p.favs = p.favs || []; const i = p.favs.indexOf(id); if (i >= 0) p.favs.splice(i, 1); else p.favs.push(id); Prefs.set(p); return i < 0; }

/* ---------- Backups ---------- */
const Meta = { get() { return Store.get('_meta', {}); }, set(m) { Store.set('_meta', m); } };
function markBackedUp() { const m = Meta.get(); m.lastBackup = Date.now(); Meta.set(m); }
function backupDue() {
  const m = Meta.get(); const s = Store.get('_sync', {});
  if (s.token) return false;
  const dataKeys = Store.keys().filter(k => k[0] !== '_' && k !== 'history');
  if (dataKeys.length < 3) return false;
  if (m.snooze && Date.now() < m.snooze) return false;
  return !m.lastBackup || Date.now() - m.lastBackup > 30 * DAY;
}
function backupName() { return `toolbox-backup-${todayISO()}.json`; }
function backupText() { return JSON.stringify(Store.exportAll(), null, 2); }
async function saveBackup() {
  const text = backupText();
  try { const file = new File([text], backupName(), { type: 'application/json' }); if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Toolbox backup' }); markBackedUp(); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  download(backupName(), text); markBackedUp();
}

/* ---------- Monthly history (for trends) ---------- */
function recordHistory() {
  try {
    const key = todayISO().slice(0, 7); const hist = Store.get('history', {}); const snap = {};
    const bills = Store.get('bills', null); if (bills) snap.bills = Math.round((bills.bills || []).reduce((a, b) => a + CALC.perMonth(b.amount, b.freq), 0));
    const subs = Store.get('subs', null); if (subs) snap.subs = Math.round((subs.subs || []).reduce((a, s) => a + num(s.cost) * (CYCLES.find(c => c[0] === s.cycle) || CYCLES[1])[2] / 12, 0));
    const sv = Store.get('savings', null); if (sv && has(sv.current)) snap.savings = num(sv.current);
    const nw = Store.get('networth', null); if (nw && CALC.netWorth) { const r = CALC.netWorth(nw.items || []); if (r.assets || r.debts) { snap.networth = r.net; snap.assets = r.assets; snap.debts = r.debts; } }
    if (!Object.keys(snap).length) return;
    const prev = hist[key] || {};
    if (JSON.stringify(prev) !== JSON.stringify(snap)) { hist[key] = snap; Store.set('history', hist); }
  } catch (e) { console.error('history', e); }
}

/* ---------- App lock (PIN) ---------- */
const Lock = {
  cfg() { return Store.get('_lock', null); },
  async hash(pin) {
    const txt = 'toolbox-pin:' + pin;
    try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
    catch (e) { let a = 5381; for (const c of txt) a = ((a << 5) + a + c.charCodeAt(0)) | 0; return 'f' + (a >>> 0).toString(16); }
  },
  async set(pin, after) { Store.set('_lock', { hash: await this.hash(pin), len: pin.length, after: after ?? 0 }); },
  shown: false, hiddenAt: 0,
  show() {
    const c = this.cfg(); if (!c || this.shown) return; this.shown = true;
    let entry = ''; const dots = h('div', { class: 'pin-dots' });
    const paint = (err) => { clear(dots); for (let i = 0; i < c.len; i++) dots.appendChild(h('i', { class: i < entry.length ? 'on' : null })); dots.classList.toggle('shake', !!err); };
    const ov = h('div', { class: 'lock', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Locked' });
    const press = async k => {
      if (k === 'del') entry = entry.slice(0, -1); else if (entry.length < c.len) entry += k;
      paint();
      if (entry.length === c.len) {
        if (await this.hash(entry) === c.hash) { ov.remove(); this.shown = false; document.removeEventListener('keydown', kb); }
        else { entry = ''; paint(true); try { navigator.vibrate && navigator.vibrate(120); } catch (e) {} }
      }
    };
    const kb = e => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); };
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
    ov.append(h('div', { class: 'lock-box' }, h('div', { class: 'brand-mark', style: 'width:48px;height:48px;font-size:24px;border-radius:14px;margin:0 auto 12px' }, '⚒'),
      h('h2', null, 'Enter PIN'), dots,
      h('div', { class: 'pin-pad' }, keys.map(k => k === '' ? h('span') : h('button', { type: 'button', 'aria-label': k === 'del' ? 'Delete' : k, onclick: () => press(k) }, k === 'del' ? '⌫' : k))),
      h('button', { class: 'btn ghost sm', type: 'button', style: 'margin-top:18px', onclick: async () => {
        if (await ask('Forgot your PIN? The only way in is to erase everything stored in Toolbox on this device. If you use sync, your data comes back when you reconnect.', 'Erase and unlock')) { Store.clearAll(); Store.remove('_lock'); Store.remove('_sync'); location.reload(); }
      } }, 'Forgot PIN?')));
    document.body.appendChild(ov); document.addEventListener('keydown', kb); paint();
  },
  init() {
    if (this.cfg()) this.show();
    document.addEventListener('visibilitychange', () => {
      const c = this.cfg(); if (!c) return;
      if (document.hidden) this.hiddenAt = Date.now();
      else if (this.hiddenAt && Date.now() - this.hiddenAt >= (num(c.after) * 60000)) this.show();
    });
  }
};

/* ---------- Cloud sync via a private GitHub Gist ---------- */
const GIST_DESC = 'Toolbox sync (private data – do not edit)';
const Sync = {
  cfg() { return Store.get('_sync', { token: '', gistId: '', auto: true, last: 0, url: '' }); },
  save(c) { Store.set('_sync', c); },
  busy: false, timer: null, status: '', pending: false,
  async api(path, opts = {}) {
    const c = this.cfg();
    const r = await fetch('https://api.github.com' + path, Object.assign({}, opts, { headers: Object.assign({ Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + c.token, 'X-GitHub-Api-Version': '2022-11-28' }, opts.body ? { 'Content-Type': 'application/json' } : {}) }));
    if (!r.ok) { let m = r.status + ''; try { m = r.status + ' ' + ((await r.json()).message || ''); } catch (e) {} throw new Error(r.status === 401 ? 'GitHub rejected the token (401). Check it has the "gist" scope and has not expired.' : 'GitHub error ' + m); }
    return r.status === 204 ? null : r.json();
  },
  local() {
    const mt = Store.get('_mtime', {}); const data = {}, mtime = {};
    for (const k of Store.keys()) if (!NOSYNC.has(k)) { data[k] = Store.get(k, null); mtime[k] = mt[k] || 1; }
    return { app: 'toolbox', v: 2, data, mtime };
  },
  async ensureGist() {
    const c = this.cfg(); if (c.gistId) return c.gistId;
    for (let page = 1; page <= 3; page++) {
      const list = await this.api(`/gists?per_page=100&page=${page}`);
      const g = list.find(x => x.description === GIST_DESC && x.files && x.files['toolbox.json']);
      if (g) { c.gistId = g.id; c.url = g.html_url; this.save(c); return g.id; }
      if (list.length < 100) break;
    }
    const g = await this.api('/gists', { method: 'POST', body: JSON.stringify({ description: GIST_DESC, public: false, files: { 'toolbox.json': { content: JSON.stringify(this.local()) } } }) });
    c.gistId = g.id; c.url = g.html_url; this.save(c); return g.id;
  },
  async run(reason) {
    const c = this.cfg(); if (!c.token || this.busy) return null;
    this.busy = true; this.status = 'Syncing…'; this.pending = false; this.paint();
    try {
      const id = await this.ensureGist();
      const g = await this.api('/gists/' + id);
      const f = g.files['toolbox.json']; let txt = f ? f.content : '{}';
      if (f && f.truncated) txt = await (await fetch(f.raw_url)).text();
      let remote; try { remote = JSON.parse(txt || '{}'); } catch (e) { remote = {}; }
      const rd = remote.data || {}, rm = remote.mtime || {};
      const loc = this.local(); let pulled = 0, pushed = 0;
      for (const k of new Set([...Object.keys(rd), ...Object.keys(loc.data)])) {
        if (NOSYNC.has(k)) continue;
        const rt = rm[k] || 0, lt = loc.mtime[k] || 0;
        if (k in rd && rt > lt) { Store.set(k, rd[k], rt); pulled++; } else if (k in loc.data && lt > rt) pushed++;
      }
      if (pushed || !f) await this.api('/gists/' + id, { method: 'PATCH', body: JSON.stringify({ files: { 'toolbox.json': { content: JSON.stringify(this.local()) } } }) });
      const c2 = this.cfg(); c2.last = Date.now(); c2.error = ''; c2.url = g.html_url || c2.url; this.save(c2); markBackedUp();
      this.status = pulled ? `Updated ${plural(pulled, 'tool')} from your other device` : 'Up to date';
      if (pulled && reason !== 'settings') { const p = Prefs.get(); if (p.theme && p.theme !== 'auto') document.documentElement.dataset.theme = p.theme; if (typeof route === 'function') route(); toast(this.status); }
      return { pulled, pushed };
    } catch (e) {
      const c2 = this.cfg(); c2.error = String(e.message || e); this.save(c2);
      this.status = 'Sync failed: ' + c2.error; if (reason === 'manual' || reason === 'settings') toast('Sync failed');
      return null;
    } finally { this.busy = false; this.paint(); }
  },
  schedule() { const c = this.cfg(); if (!c.token || !c.auto) return; this.pending = true; this.paint(); clearTimeout(this.timer); this.timer = setTimeout(() => this.run('auto'), 15000); },
  paint() { const el = document.getElementById('syncStatus'); if (el) el.textContent = this.status || ''; if (typeof paintSyncDot === 'function') paintSyncDot(); },
  init() {
    Store.onChange = () => this.schedule();
    const c = this.cfg();
    if (c.token && c.auto) setTimeout(() => this.run('boot'), 800);
    document.addEventListener('visibilitychange', () => { const c = this.cfg(); if (!c.token || !c.auto) return; if (document.hidden) { clearTimeout(this.timer); this.run('hide'); } else this.run('show'); });
  }
};

/* ---------- Quick add (home) ---------- */
function quickAdd(startTab = 'spend', prefill = {}) {
  sheet('Quick add', close => {
    const box = h('div');
    const forms = {
      spend() {
        const spSt = Store.get('spending', { cats: clone(SPEND_CATS) }); const cats = (spSt.cats || SPEND_CATS).map(c => c.name);
        const s = { amount: '', cat: cats[0] || 'Other', note: '', date: todayISO() };
        const form = h('div');
        const drawForm = () => clear(form).append(h('div', { class: 'grid' }, nf('Amount (£)', s, 'amount', null, { ph: '0.00' }), sf('Category', s, 'cat', cats.includes(s.cat) ? cats : cats.concat([s.cat]), null), tf('Shop / note', s, 'note', null, { ph: 'Optional' }), tf('Date', s, 'date', null, { type: 'date' })));
        const ta = h('textarea', { placeholder: 'Type it like a text: “£12 Tesco”, “coffee 3.10 yesterday”… or paste a bank notification', style: 'min-height:64px' });
        const hintEl = h('p', { class: 'small', style: 'margin:6px 0 0;min-height:1.4em' });
        const fromText = () => { const p = CALC.parseSpend(ta.value, (spSt.rules || SPEND_RULES), spSt.cats); clear(hintEl);
          if (!ta.value.trim()) return; if (!p) { hintEl.append(h('span', { class: 'muted' }, 'No amount found yet.')); return; } if (p.income) { hintEl.append(h('span', { class: 'warn' }, 'That looks like money coming in, not spending.')); return; }
          Object.assign(s, { amount: p.amount.toFixed(2), cat: p.cat, note: p.merchant, date: p.date }); drawForm(); hintEl.append(ic('check', 14), ` ${gbp(p.amount)} · ${p.merchant || 'no shop'} · ${p.cat}${p.date !== todayISO() ? ' · ' + DFMT_S.format(parseISO(p.date)) : ''}`); };
        ta.addEventListener('input', fromText);
        const paste = h('button', { class: 'btn ghost sm', type: 'button', onclick: async () => { try { const t = await navigator.clipboard.readText(); if (t) { ta.value = t; fromText(); } } catch (e) { toast('Long-press the box and choose Paste'); } } }, ic('clipboard-paste', 16), 'Paste');
        const again = recentSpends(4);
        const add = () => { if (!(num(s.amount) > 0)) return toast('Enter an amount'); addSpend(s); close(); toast(`Added ${gbp(num(s.amount))}`); route(); };
        if (prefill.text) { ta.value = prefill.text; setTimeout(fromText, 0); }
        drawForm();
        return [ta, h('div', { style: 'display:flex;align-items:center;gap:8px;justify-content:space-between' }, hintEl, paste),
          again.length ? h('div', { style: 'margin:8px 0 4px' }, h('div', { class: 'lbl small muted', style: 'font-weight:550;margin-bottom:6px' }, 'Same again'), h('div', { class: 'chips' }, again.map(e => h('span', { class: 'chip', role: 'button', onclick: () => { addSpend({ amount: e.amount, cat: e.cat, note: e.note, date: todayISO() }); close(); toast(`Added ${gbp(num(e.amount))} ${e.note || e.cat}`); route(); } }, `${gbp(num(e.amount))} ${e.note || e.cat}`)))) : null,
          h('div', { style: 'height:8px' }), form, h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: add }, 'Add spending'))];
      },
      deadline() {
        const s = { name: '', date: '', time: '' };
        return [grid(tf('What', s, 'name', null, { ph: 'e.g. Lab report' }), tf('Date', s, 'date', null, { type: 'date' }), tf('Time (optional)', s, 'time', null, { type: 'time' })),
          h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: () => {
            if (!s.name.trim() || !s.date) return toast('Add a name and date');
            const st = Store.get('deadlines', { items: [] }); st.items.push({ name: s.name.trim(), date: s.date, time: s.time, done: false }); Store.set('deadlines', st); close(); toast('Deadline added'); route();
          } }, 'Add deadline'))];
      },
      note() {
        const ta = h('textarea', { placeholder: 'Type a note – the first line becomes its title', style: 'min-height:140px' });
        setTimeout(() => ta.focus(), 250);
        return [ta, h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: () => {
          const t = ta.value.trim(); if (!t) return toast('Note is empty');
          const st = Store.get('notes', { notes: [] }); const [first, ...rest] = t.split('\n');
          st.notes.push({ id: uid(), title: first.slice(0, 80), type: 'note', body: rest.join('\n').trim() || (first.length > 80 ? t : ''), items: [], updated: Date.now(), pin: false }); Store.set('notes', st); close(); toast('Note saved'); route();
        } }, 'Save note'))];
      },
      item() {
        const st0 = Store.get('notes', { notes: [] }); const lists = st0.notes.filter(n => n.type === 'list');
        const s = { t: '', list: (lists.find(l => /shop/i.test(l.title)) || lists[0] || { id: 'new' }).id };
        const inp = bind(s, 't', null, { type: 'text', placeholder: 'e.g. Milk', enterkeyhint: 'done' }); setTimeout(() => inp.focus(), 250);
        const addIt = () => {
          const t = s.t.trim(); if (!t) return;
          const st = Store.get('notes', { notes: [] }); let l = st.notes.find(n => n.id === s.list);
          if (!l) { l = { id: uid(), title: 'Shopping', type: 'list', body: '', items: [], updated: Date.now(), pin: false }; st.notes.push(l); s.list = l.id; }
          l.items.push({ id: uid(), t, done: false }); l.updated = Date.now(); Store.set('notes', st); s.t = ''; inp.value = ''; toast(`Added to ${l.title || 'list'}`); inp.focus();
        };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addIt(); } });
        return [grid(field('Item', inp), sf('List', s, 'list', lists.length ? lists.map(l => [l.id, l.title || 'Untitled']) : [['new', 'New "Shopping" list']], null)),
          h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: addIt }, 'Add item'), h('button', { class: 'btn ghost', type: 'button', onclick: () => { close(); route(); } }, 'Done'))];
      }
    };
    const show = k => { clear(box).append(...forms[k]()); };
    const tabs = seg([['spend', 'Spending'], ['deadline', 'Deadline'], ['note', 'Note'], ['item', 'List item']], startTab, show);
    show(startTab);
    return h('div', null, tabs, box);
  });
}
