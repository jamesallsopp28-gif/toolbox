/* ================= App shell: navigation, settings, routing ================= */
const $ = (s, r = document) => r.querySelector(s);
let cleanupFn = null;

function setTitle(t) { $('#title').textContent = t; document.title = t === 'Toolbox' ? 'Toolbox' : t + ' · Toolbox'; }
function openDrawer() { $('#drawer').classList.add('open'); $('#scrim').classList.add('show'); }
function closeDrawer() { $('#drawer').classList.remove('open'); $('#scrim').classList.remove('show'); }
const navLink = t => h('a', { href: '#/' + t.id, 'data-id': t.id }, toolIcon(t, 16), t.name);

function buildNav(filter = '') {
  const nav = clear($('#nav')); const q = filter.trim().toLowerCase(); const prefs = Prefs.get(); const col = prefs.collapsed || {};
  if (!q) {
    nav.appendChild(h('a', { href: '#/home', 'data-id': 'home' }, h('span', { class: 'tico g-act' }, ic('house', 16)), 'Home'));
    const fv = favs().map(id => TOOLS.find(t => t.id === id));
    if (fv.length) { nav.appendChild(h('h4', null, '★ Favourites')); fv.forEach(t => nav.appendChild(navLink(t))); }
  }
  for (const g of GROUPS) {
    const ts = visibleTools(g).filter(t => !q || (t.name + ' ' + t.desc).toLowerCase().includes(q));
    if (!ts.length) continue;
    const closed = !q && col[g];
    nav.appendChild(h('h4', { class: 'grp' + (closed ? ' closed' : ''), role: 'button', tabindex: '0', 'aria-expanded': String(!closed), onclick: () => { const p = Prefs.get(); p.collapsed = p.collapsed || {}; p.collapsed[g] = !p.collapsed[g]; Prefs.set(p); buildNav($('#navSearch').value); } },
      h('span', null, g), h('span', { class: 'cnt' }, String(ts.length)), h('span', { class: 'chev' }, '›')));
    if (!closed) ts.forEach(t => nav.appendChild(navLink(t)));
  }
  if (!q) nav.append(h('h4', null, 'App'), h('a', { href: '#/settings', 'data-id': 'settings' }, h('span', { class: 'tico g-act' }, ic('settings', 16)), 'Settings, sync & backup'), h('a', { href: '#/trash', 'data-id': 'trash' }, h('span', { class: 'tico g-act' }, ic('trash-2', 16)), 'Recently deleted'));
  markActive(currentId());
}
function markActive(id) {
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.dataset.id === id));
  const t = TOOLS.find(x => x.id === id); const grp = id === 'g' ? groupBySlug((location.hash.split('/')[2] || '')) : t ? t.group : null;
  document.querySelectorAll('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.g === (grp || (id === 'home' ? 'home' : ''))));
}
function buildTabbar() {
  const bar = clear($('#tabbar'));
  bar.append(h('button', { type: 'button', 'data-g': 'home', onclick: () => go('home') }, ic('house', 22), h('span', null, 'Home')),
    ...GROUPS.map(g => h('button', { type: 'button', 'data-g': g, onclick: () => { location.hash = '#/g/' + GROUP_META[g].slug; } }, ic(GROUP_META[g].icon, 22), h('span', null, GROUP_META[g].short))));
}
function currentId() { return (location.hash.match(/^#\/([\w-]+)/) || [])[1] || 'home'; }
function recordRecent(id) { const r = Store.get('_recent', []).filter(x => x !== id); r.unshift(id); Store.set('_recent', r.slice(0, 6)); bumpUsage(id); }
function paintFav(id) {
  const b = $('#favBtn'); const t = TOOLS.find(x => x.id === id);
  b.hidden = !t; if (!t) return; const on = favs().includes(id);
  clear(b).append(ic('star', 22)); b.classList.toggle('on', on); b.setAttribute('aria-label', on ? 'Remove from favourites' : 'Add to favourites');
}

function download(name, text, type = 'application/json') {
  const blob = new Blob([text], { type }); const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* everything with a date, for one calendar export */
function allCalendarEvents() {
  const ev = [], today = todayISO();
  for (const i of Store.get('deadlines', { items: [] }).items || []) if (!i.done && i.date >= today) ev.push({ title: i.name || 'Deadline', date: parseISO(i.date), time: i.time, remindDays: 1 });
  for (const i of Store.get('dates', { items: [] }).items || []) { const n = CALC.nextOccurrence(i.date); if (n) ev.push({ title: (i.kind === 'Birthday' ? '🎂 ' : '') + (i.name || 'Date'), date: n, rrule: 'FREQ=YEARLY', remindDays: 3 }); }
  for (const b of Store.get('bills', { bills: [] }).bills || []) { if (b.freq !== 'monthly' || !num(b.amount)) continue; const d = CALC.nextDueDay(b.day); if (d) ev.push({ title: `${b.name || 'Bill'} – ${gbp(num(b.amount))}`, date: d, rrule: `FREQ=MONTHLY;BYMONTHDAY=${Math.round(num(b.day)) > 28 ? -1 : Math.round(num(b.day))}` }); }
  for (const s of Store.get('subs', { subs: [] }).subs || []) { const d = CALC.nextRenewal(s.renew, s.cycle); if (d && num(s.cost)) ev.push({ title: `${s.name || 'Subscription'} renews – ${gbp(num(s.cost))}`, date: d, rrule: { weekly: 'FREQ=WEEKLY', monthly: 'FREQ=MONTHLY', quarterly: 'FREQ=MONTHLY;INTERVAL=3', yearly: 'FREQ=YEARLY' }[s.cycle] }); }
  for (const c of Store.get('car', { cars: [] }).cars || []) for (const [k, l] of CAR_DATES) if (c[k] && c[k] >= today) ev.push({ title: `${l}${c.reg ? ' – ' + c.reg.toUpperCase() : ''}`, date: parseISO(c[k]), remindDays: 14 });
  for (const w of Store.get('warranty', { items: [] }).items || []) { const d = parseISO(w.date); if (d && num(w.months)) { const e = addMonths(d, num(w.months)); if (e >= new Date()) ev.push({ title: `Warranty ends: ${w.name}`, date: e, remindDays: 14 }); } }
  return ev;
}

function renderSettings(main) {
  const prefs = Prefs.get();
  const savePrefs = () => Prefs.set(prefs);
  const applyTheme = () => { if (prefs.theme === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = prefs.theme; savePrefs(); };
  prefs.hide = prefs.hide || {};
  const paste = h('textarea', { placeholder: 'Paste backup text here', style: 'min-height:90px' });
  const fileIn = h('input', { type: 'file', accept: 'application/json,.json,text/plain', style: 'display:none' });
  const restore = async text => {
    let obj; try { obj = JSON.parse(text); } catch (e) { return toast('That does not look like a Toolbox backup'); }
    if (!(await ask('Restore this backup? It replaces data for any tools it contains.', 'Restore'))) return;
    const n = Store.importAll(obj); toast(`Restored ${n} items`); setTimeout(() => location.reload(), 700);
  };
  fileIn.addEventListener('change', () => { const f = fileIn.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => restore(r.result); r.readAsText(f); });
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;

  /* favourites */
  const favBox = h('div');
  const drawFavs = () => {
    clear(favBox); const p = Prefs.get(); const list = favs();
    if (!list.length) { favBox.append(h('p', { class: 'small muted' }, 'Tap ☆ at the top of any tool to add it here. Favourites appear first in the menu and on the home page.')); return; }
    favBox.append(h('div', { class: 'list-out' }, list.map((id, i) => { const t = TOOLS.find(x => x.id === id); const mv = d => { const a = favs(); [a[i], a[i + d]] = [a[i + d], a[i]]; p.favs = a; Prefs.set(p); drawFavs(); buildNav(); };
      return h('div', { class: 'item', style: 'padding:6px 10px' }, toolIcon(t, 16), h('div', { class: 'grow t' }, t.name),
        h('button', { class: 'icon-btn', type: 'button', disabled: i === 0, 'aria-label': 'Move up', onclick: () => mv(-1) }, '↑'), h('button', { class: 'icon-btn', type: 'button', disabled: i === list.length - 1, 'aria-label': 'Move down', onclick: () => mv(1) }, '↓'),
        h('button', { class: 'icon-btn del', type: 'button', style: 'margin:0', 'aria-label': 'Remove', onclick: () => { toggleFav(id); drawFavs(); buildNav(); } }, ic('x', 16))); })));
  };
  drawFavs();

  /* sync */
  const syncBox = h('div');
  const drawSync = () => {
    clear(syncBox); const c = Sync.cfg();
    if (!c.token) {
      const t = { token: '' };
      syncBox.append(h('p', { class: 'small' }, 'Keep your phone and laptop in step, with an automatic cloud backup. Your data is stored in a private (secret) Gist on your own GitHub account – no other server is involved.'),
        h('ol', { class: 'small steps' },
          h('li', null, 'Open ', h('a', { href: 'https://github.com/settings/tokens/new?scopes=gist&description=Toolbox%20sync', target: '_blank', rel: 'noopener' }, 'GitHub → New personal access token (classic)'), ' – it opens with only the “gist” box ticked.'),
          h('li', null, 'Choose an expiry (e.g. 1 year), tap Generate token and copy it.'),
          h('li', null, 'Paste it below and tap Connect. Do the same on your other devices with the same token.')),
        h('div', { style: 'display:flex;gap:8px' }, bind(t, 'token', null, { type: 'password', placeholder: 'ghp_…', autocomplete: 'off' }),
          h('button', { class: 'btn', type: 'button', onclick: async () => {
            if (!/^(ghp_|github_pat_|gho_)/.test(t.token.trim())) return toast('That does not look like a GitHub token');
            const cc = Sync.cfg(); cc.token = t.token.trim(); cc.auto = true; Sync.save(cc); drawSync();
            const r = await Sync.run('settings'); drawSync(); if (r) toast(r.pulled ? 'Connected – data merged from your other device' : 'Connected – backed up to GitHub'); if (r && r.pulled) setTimeout(() => location.reload(), 900);
          } }, 'Connect')),
        note('Anyone with this phone unlocked could read the token from the app, so it is limited to Gists only. Revoke it on GitHub at any time.'));
    } else {
      const o = { auto: c.auto !== false };
      syncBox.append(h('p', { class: 'small' }, c.error ? h('span', { class: 'bad' }, '⚠ ' + c.error) : h('span', { class: 'good' }, '✓ Connected'), c.last ? h('span', { class: 'muted' }, ' · last synced ' + new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(c.last))) : null),
        h('p', { class: 'small muted', id: 'syncStatus' }, Sync.status),
        cf('Sync automatically (on open, on close and after changes)', o, 'auto', () => { const cc = Sync.cfg(); cc.auto = o.auto; Sync.save(cc); }),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: async () => { const r = await Sync.run('manual'); drawSync(); if (r) toast(r.pulled ? `Pulled ${plural(r.pulled, 'tool')}` : r.pushed ? `Uploaded ${plural(r.pushed, 'tool')}` : 'Up to date'); if (r && r.pulled) route(); } }, 'Sync now'),
          c.url ? h('a', { class: 'btn ghost sm', href: c.url, target: '_blank', rel: 'noopener' }, 'View on GitHub') : null,
          h('button', { class: 'btn danger sm', type: 'button', onclick: async () => { if (await ask('Disconnect sync on this device? Your data stays here and in the Gist.', 'Disconnect')) { Sync.save({ token: '', gistId: '', auto: true, last: 0 }); drawSync(); } } }, 'Disconnect')));
    }
  };
  drawSync();

  /* app lock */
  const lockBox = h('div');
  const drawLock = () => {
    clear(lockBox); const c = Lock.cfg(); const f = { a: '', b: '', cur: '' };
    const pinIn = (k, ph) => bind(f, k, null, { type: 'password', inputmode: 'numeric', pattern: '[0-9]*', maxlength: '8', placeholder: ph, autocomplete: 'off' });
    if (!c) {
      lockBox.append(h('p', { class: 'small' }, 'Ask for a PIN when the app opens. Stops casual snooping – your data is not encrypted, so keep your phone lock on too.'),
        h('div', { class: 'grid' }, field('New PIN (4–8 digits)', pinIn('a', '••••')), field('Repeat PIN', pinIn('b', '••••'))),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: async () => {
          if (!/^\d{4,8}$/.test(f.a)) return toast('Use 4 to 8 digits'); if (f.a !== f.b) return toast('PINs do not match');
          await Lock.set(f.a, 0); toast('App lock on'); drawLock();
        } }, 'Turn on app lock')));
    } else {
      const o = { after: String(c.after ?? 0) };
      lockBox.append(h('p', { class: 'small good' }, '✓ App lock is on'), grid(sf('Lock again after leaving the app for', o, 'after', [['0', 'Immediately'], ['1', '1 minute'], ['5', '5 minutes'], ['15', '15 minutes'], ['60', '1 hour']], () => { const cc = Lock.cfg(); cc.after = num(o.after); Store.set('_lock', cc); toast('Saved'); })),
        h('div', { class: 'grid', style: 'margin-top:10px' }, field('Current PIN (to change or turn off)', pinIn('cur', '••••')), field('New PIN (optional)', pinIn('a', '••••'))),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn ghost sm', type: 'button', onclick: async () => { if (await Lock.hash(f.cur) !== c.hash) return toast('Current PIN is wrong'); if (!/^\d{4,8}$/.test(f.a)) return toast('New PIN: 4 to 8 digits'); await Lock.set(f.a, c.after); toast('PIN changed'); drawLock(); } }, 'Change PIN'),
          h('button', { class: 'btn danger sm', type: 'button', onclick: async () => { if (await Lock.hash(f.cur) !== c.hash) return toast('Current PIN is wrong'); Store.remove('_lock'); toast('App lock off'); drawLock(); } }, 'Turn off')));
    }
  };
  drawLock();

  const calCount = allCalendarEvents().length;
  const m = Meta.get();
  main.append(
    card('Appearance', grid(sf('Theme', prefs, 'theme', [['auto', 'Match phone'], ['light', 'Light'], ['dark', 'Dark']], applyTheme))),
    card('Home page', grid(tf('Your name (for the greeting)', prefs, 'name', savePrefs, { ph: 'Optional' })),
      h('div', { class: 'lbl small muted', style: 'margin:14px 0 8px;font-weight:550' }, 'Summary cards to show'),
      h('div', { class: 'grid' }, HOME_WIDGETS.map(([k, l]) => { const o = { on: !prefs.hide[k] }; return cf(l, o, 'on', () => { prefs.hide[k] = !o.on; savePrefs(); }); })),
      note('Your name is also used to work out what you owe or are owed in the bill splitter (otherwise it looks for "Me").')),
    card('Favourites', favBox),
    (() => { const box = h('div'); const hid = Object.assign({}, prefs.hidden || {});
      for (const g of GROUPS) { box.append(h('div', { class: 'home-group', style: 'margin-top:12px' }, g), h('div', { class: 'grid' }, TOOLS.filter(t => t.group === g).map(t => { const o = { on: !hid[t.id] }; return h('label', { class: 'field chk' }, h('span', { class: 'lbl', style: 'display:flex;align-items:center;gap:8px' }, toolIcon(t, 14), t.name), bind(o, 'on', () => { const p = Prefs.get(); p.hidden = p.hidden || {}; if (o.on) delete p.hidden[t.id]; else p.hidden[t.id] = true; Prefs.set(p); buildNav(); }, { type: 'checkbox' })); }))); }
      const c = card('Tools shown', h('p', { class: 'small muted', style: 'margin:0' }, 'Untick tools you don’t use. They disappear from Home, the tabs and the menu – nothing is deleted, and you can bring them back here any time.'), box); c.id = 'tools'; return c; })(),
    card('Recently deleted', h('p', { class: 'small', style: 'margin:0 0 10px' }, `Anything you delete is kept for 30 days. ${plural(Trash.get().length, 'item')} in the bin.`), h('a', { class: 'btn ghost sm', href: '#/trash' }, ic('history', 16), ' Open recently deleted')),
    card('Sync between devices & cloud backup', syncBox),
    card('App lock', lockBox),
    card('Calendar', h('p', { class: 'small' }, `Put every dated item into your phone’s calendar in one go – ${plural(calCount, 'event')}: deadlines, birthdays (yearly), monthly bills, subscription renewals, car dates and warranty expiries, with reminders.`),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', disabled: !calCount, onclick: () => addToCalendar(allCalendarEvents(), 'toolbox-calendar') }, '📅 Export to calendar')),
      note('Importing again later adds copies, so export once and then add new items one by one with the 📅 buttons.')),
    card('Back up to a file',
      h('p', { class: 'small' }, 'Everything stays on this device unless you turn on sync. ', m.lastBackup ? `Last backup: ${new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(m.lastBackup))}.` : 'No backup yet.'),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn', type: 'button', onclick: async () => { await saveBackup(); route(); } }, 'Save backup file'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => { try { navigator.clipboard.writeText(backupText()); markBackedUp(); toast('Backup copied'); } catch (e) { toast('Copy not available here'); } } }, 'Copy as text'))),
    card('Restore',
      h('div', { class: 'btn-row', style: 'margin-top:0' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => fileIn.click() }, 'Choose backup file'), fileIn),
      h('div', { style: 'height:10px' }), paste,
      h('div', { class: 'btn-row' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => paste.value.trim() && restore(paste.value) }, 'Restore from text'))),
    card('Install on your Home Screen', standalone ? h('p', { class: 'good' }, '✓ Running as an installed app.') : null,
      h('p', { class: 'small' }, h('b', null, 'iPhone: '), 'open this page in Safari → Share button → Add to Home Screen → Add.'),
      h('p', { class: 'small' }, h('b', null, 'Android: '), 'open in Chrome → ⋮ menu → Add to Home screen (or Install app).'),
      h('p', { class: 'small muted' }, 'Once installed it opens full screen and works offline.')),
    card('Reset', h('p', { class: 'small' }, 'Delete everything saved in every tool on this device.'),
      h('button', { class: 'btn danger', type: 'button', onclick: async () => { if (await ask('Delete ALL saved data in every tool on this device? This cannot be undone (sync copies on GitHub are kept).', 'Delete all')) { Store.clearAll(); toast('All data cleared'); setTimeout(() => location.reload(), 600); } } }, 'Clear all data')),
    h('p', { class: 'note', style: 'text-align:center' }, `Toolbox v${APP_VERSION} · ${TOOLS.length} tools · ${Store.persistent ? 'saving on this device' : 'storage unavailable – data will not be kept'}`));
}

const ALIAS = { resistor: 'electronics' };
const BUNDLES = {};
function loadBundle(name) {
  return BUNDLES[name] || (BUNDLES[name] = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = name + '.bundle.js?v=' + APP_VERSION; sc.onload = res; sc.onerror = () => { delete BUNDLES[name]; rej(new Error('Could not load this tool – check your connection and try again.')); }; document.head.appendChild(sc); }));
}
const PLACE = {}; let lastKey = null;
const routeKey = () => location.hash || '#/home';
function renderGroup(main, g) {
  const list = byUse(visibleTools(g)); const hidden = TOOLS.filter(t => t.group === g).length - list.length;
  const tiles = h('div', { class: 'tiles big' }, list.map(t => tileFor(t, true)));
  main.append(searchBox(tiles, { placeholder: `Search ${GROUP_META[g].short.toLowerCase()} tools`, toolsList: list }), h('div', { class: 'home-group' }, 'Most used first'), tiles,
    hidden ? h('p', { class: 'note', style: 'text-align:center' }, `${plural(hidden, 'tool')} hidden · `, h('a', { href: '#/settings' }, 'show or hide tools')) : null);
}
function toolHead(t) {
  const meta = Meta.get(); meta.seen = meta.seen || {}; const first = !meta.seen[t.id];
  if (first) { meta.seen[t.id] = 1; Meta.set(meta); }
  const how = HOWTO[t.id];
  const d = how ? h('details', { class: 'howto', open: first }, h('summary', null, ic('circle-help', 16), ' How to use'), h('ol', null, how.map(x => h('li', null, x))),
    TIPS[t.id] ? h('p', { class: 'tip' }, ic('lightbulb', 15), ' ', TIPS[t.id]) : null,
    first ? h('button', { class: 'btn sm soft', type: 'button', onclick: e => { e.preventDefault(); d.open = false; e.target.remove(); } }, 'Got it') : null) : null;
  return h('div', { class: 'tool-head' }, h('p', { class: 'muted small' }, t.desc), d, exampleBanner(t.id));
}
async function route() {
  if (ALIAS[currentId()]) { location.replace('#/' + ALIAS[currentId()]); return; }
  if (lastKey) PLACE[lastKey] = window.scrollY;
  const key = routeKey(); lastKey = key;
  const id = currentId(); const main = $('#main'); routeAt = Date.now();
  if (cleanupFn) { try { cleanupFn(); } catch (e) {} cleanupFn = null; }
  clear(main); window.scrollTo(0, 0);
  const t = TOOLS.find(x => x.id === id);
  if (id === 'settings') { setTitle('Settings'); renderSettings(main); }
  else if (id === 'trash') { setTitle('Recently deleted'); renderTrash(main); }
  else if (id === 'g' && groupBySlug(location.hash.split('/')[2] || '')) { const g = groupBySlug(location.hash.split('/')[2]); setTitle(g); renderGroup(main, g); }
  else if (!t) { setTitle('Toolbox'); const c = renderHome(main); cleanupFn = typeof c === 'function' ? c : null; }
  else {
    setTitle(t.name);
    if (t.lazy) {
      main.append(h('div', { class: 'loading' }, h('div', { class: 'spin' }), 'Loading…'));
      try { await loadBundle(t.lazy); } catch (e) { clear(main).append(card(null, h('p', { class: 'err' }, e.message), h('button', { class: 'btn', type: 'button', onclick: route }, 'Try again'))); return; }
      if (routeKey() !== key) return; clear(main);
      if (t.lazy) { main.append(card(null, h('p', { class: 'err' }, 'Toolbox has just updated – close it and open it again to use this tool.'))); return; }
    }
    main.appendChild(toolHead(t));
    const body = h('div'); main.appendChild(body);
    try { const c = t.render(body); cleanupFn = typeof c === 'function' ? c : null; }
    catch (e) { console.error(e); body.appendChild(card(null, h('p', { class: 'err' }, 'Something went wrong: ' + e.message))); }
    recordRecent(id); Store.set('_last', id);
  }
  paintFav(id); markActive(id); closeDrawer();
  const y = PLACE[key]; if (y) requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, y)));
}

function boot() {
  const prefs = Prefs.get(); if (prefs.theme && prefs.theme !== 'auto') document.documentElement.dataset.theme = prefs.theme;
  Lock.init();
  $('#menuBtn').addEventListener('click', openDrawer);
  $('#scrim').addEventListener('click', closeDrawer);
  buildTabbar();
  $('#syncDot').addEventListener('click', () => go('settings'));
  try { new MutationObserver(ms => { for (const m of ms) m.addedNodes.forEach(autoSwipe); }).observe($('#main'), { childList: true, subtree: true }); } catch (e) {}
  window.addEventListener('online', () => { paintOnline(); Sync.run('show'); }); window.addEventListener('offline', paintOnline); paintOnline();
  /* tap a number box to replace its value */
  document.addEventListener('focusin', e => { const el = e.target; if (el.matches && el.matches('input[inputmode=decimal], input[type=number]')) setTimeout(() => { try { el.select(); if (el.setSelectionRange && el.type === 'text') el.setSelectionRange(0, el.value.length); } catch (x) {} }, 30); });
  $('#favBtn').addEventListener('click', () => { const id = currentId(); const on = toggleFav(id); paintFav(id); buildNav($('#navSearch').value); toast(on ? 'Added to favourites' : 'Removed from favourites'); });
  $('#navSearch').addEventListener('input', e => buildNav(e.target.value));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
  window.addEventListener('hashchange', route);
  recordHistory();
  try { autoBills(); } catch (e) { console.error(e); }
  buildNav();
  route();
  Sync.init();
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) { navigator.serviceWorker.register('sw.js').catch(() => {}); }
}
window.TB = { CALC, TOOLS, Store, Sync, Lock, loadBundle, Trash };
boot();
