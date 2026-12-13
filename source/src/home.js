/* ================= Home: greeting, summary dashboard, tool overview ================= */
const HOME_WIDGETS = [['upcoming', 'Coming up'], ['money', 'Money'], ['study', 'Study'], ['habits', 'Habits'], ['notes', 'Notes & lists']];
function tileFor(t, big) { return big ? h('a', { class: 'tile', href: '#/' + t.id }, toolIcon(t, 20), h('span', { class: 'tx' }, h('span', { class: 'n' }, t.name), h('span', { class: 'd' }, t.desc)), ic('chevron-right', 18))
  : h('a', { class: 'tile', href: '#/' + t.id }, toolIcon(t, 18), h('span', { class: 'n' }, t.name)); }
const EMO = { '⏳': 'hourglass', '🎂': 'cake', '💞': 'calendar-days', '📅': 'calendar-days', '🧾': 'receipt-pound-sterling', '🔁': 'repeat', '🚙': 'car-front', '🛡️': 'shield-check', '🐷': 'piggy-bank', '💸': 'hand-coins', '☑︎': 'list-checks', '🗒': 'sticky-note' };
function findMe(people, prefs) {
  const want = [String(prefs.name || '').trim().toLowerCase(), 'me'].filter(Boolean);
  return people.find(p => want.includes(String(p.name).trim().toLowerCase()));
}

/** Builds the summary cards from what has been saved in each tool. Each card only appears when it has something to show. */
function homeSummary(prefs) {
  const hide = prefs.hide || {}; const keys = new Set(Store.keys()); const now = new Date(); const cards = [];
  const safe = fn => { try { fn(); } catch (e) { console.error('home widget', e); } };
  const row = (id, icon, title, sub, right, onclick) => { const t = TOOLS.find(x => x.id === id); return h('a', { class: 'item', href: '#/' + id, onclick },
    h('span', { class: 'tico ' + (t ? GROUP_META[t.group].hue : 'g-act') }, ic(EMO[icon] || TOOL_ICON[id] || 'circle-dot', 17)), h('div', { class: 'grow' }, h('div', { class: 't' }, title), sub ? h('div', { class: 's' }, sub) : null), right); };
  const tile = (k, v, id, hero) => h('a', { class: 'stat' + (hero ? ' hero' : ''), href: '#/' + id }, h('div', { class: 'k' }, k), h('div', { class: 'v' }, v));
  const mo = v => [v, h('small', { class: 'u' }, '/mo')];
  const when = d => d < 0 ? pill(plural(-d, 'day') + ' overdue', 'bad') : d === 0 ? pill('Today', 'warn') : d === 1 ? pill('Tomorrow', 'warn') : h('span', { class: 'small muted', style: 'white-space:nowrap' }, 'in ' + plural(d, 'day'));

  if (!hide.upcoming) safe(() => {
    const ev = [];
    for (const i of Store.get('deadlines', { items: [] }).items || []) {
      const d = parseISO(i.date); if (!d || i.done) continue; const days = daysBetween(now, d);
      if (days <= 14) ev.push({ days, icon: '⏳', t: i.name || 'Deadline', s: DFMT_S.format(d) + (i.time ? ' · ' + i.time : ''), tool: 'deadlines' });
    }
    for (const i of Store.get('dates', { items: [] }).items || []) {
      const n = CALC.nextOccurrence(i.date); if (!n) continue; const days = daysBetween(now, n); if (days > 30) continue;
      const yrs = n.getFullYear() - parseISO(i.date).getFullYear();
      const gp = (Store.get('gifts', { people: [] }).people || []).find(p => i.name && i.name.toLowerCase().includes(String(p.name).toLowerCase()));
      const gi = gp ? gp.ideas.filter(x => x.status === 'idea').length : 0, gb = gp ? gp.ideas.filter(x => x.status !== 'idea').length : 0;
      ev.push({ days, icon: i.kind === 'Birthday' ? '🎂' : i.kind === 'Anniversary' ? '💞' : '📅', t: i.name || 'Date', s: DFMT_S.format(n) + (yrs > 0 ? ' · ' + (i.kind === 'Birthday' ? 'turns ' + yrs : plural(yrs, 'year')) : '') + (gb ? ' · 🎁 bought' : gi ? ` · 🎁 ${plural(gi, 'idea')}` : ''), tool: gp ? 'gifts' : 'dates' });
    }
    for (const b of Store.get('bills', { bills: [] }).bills || []) {
      if (b.freq !== 'monthly' || !num(b.amount)) continue; const d = CALC.nextDueDay(b.day); if (!d) continue; const days = daysBetween(now, d);
      if (days <= 7) ev.push({ days, icon: '🧾', t: b.name || 'Bill', s: gbp(num(b.amount)) + ' due ' + DFMT_S.format(d), tool: 'bills' });
    }
    for (const s of Store.get('subs', { subs: [] }).subs || []) {
      if (!num(s.cost)) continue; const d = CALC.nextRenewal(s.renew, s.cycle); if (!d) continue; const days = daysBetween(now, d);
      if (days <= 7) ev.push({ days, icon: '🔁', t: s.name || 'Subscription', s: gbp(num(s.cost)) + ' renews ' + DFMT_S.format(d), tool: 'subs' });
    }
    for (const c of Store.get('car', { cars: [] }).cars || []) for (const [k, l] of CAR_DATES) { const d = parseISO(c[k]); if (!d) continue; const days = daysBetween(now, d); if (days <= 30) ev.push({ days, icon: '🚙', t: l, s: DFMT_S.format(d) + (c.reg ? ' · ' + c.reg.toUpperCase() : ''), tool: 'car' }); }
    for (const w of Store.get('warranty', { items: [] }).items || []) { const d = parseISO(w.date); if (!d || !num(w.months)) continue; const e = addMonths(d, num(w.months)); const days = daysBetween(now, e); if (days >= 0 && days <= 30) ev.push({ days, icon: '🛡️', t: 'Warranty ends: ' + w.name, s: DFMT_S.format(e), tool: 'warranty' }); }
    if (!ev.length) return;
    ev.sort((a, b) => a.days - b.days);
    cards.push(card('Coming up', h('div', { class: 'list-out' }, ev.slice(0, 7).map(e => row(e.tool, e.icon, e.t, e.s, when(e.days)))),
      ev.length > 7 ? note(`+ ${ev.length - 7} more`) : null));
  });

  if (!hide.money) safe(() => {
    const tiles = [], rows = [];
    const bills = keys.has('bills') ? Store.get('bills', { bills: [] }) : null;
    const billsM = bills ? (bills.bills || []).reduce((a, b) => a + CALC.perMonth(b.amount, b.freq), 0) : 0;
    const subsM = (Store.get('subs', { subs: [] }).subs || []).reduce((a, s) => a + num(s.cost) * (CYCLES.find(c => c[0] === s.cycle) || CYCLES[1])[2] / 12, 0);
    if (keys.has('pay')) { const r = CALC.takeHome(Store.get('pay', {})); if (r.net > 0) tiles.push(['Take-home pay', mo(gbp0(r.net / 12)), 'pay']); }
    if (billsM) tiles.push(['Bills', mo(gbp0(billsM)), 'bills']);
    if (subsM) tiles.push(['Subscriptions', mo(gbp0(subsM)), 'subs']);
    const spd = keys.has('spending') ? Store.get('spending', null) : null;
    if (spd && (spd.entries || []).length) { const spent = CALC.monthSpend(spd.entries, monthKey(now)); const bud = (spd.cats || []).reduce((a, c) => a + num(c.budget), 0); tiles.push(['Spent this month', h('span', { class: bud && spent > bud ? 'bad' : '' }, gbp0(spent), bud ? h('small', { class: 'u' }, ' / ' + gbp0(bud)) : null), 'spending']); }
    const inc = bills ? num(bills.income) : 0;
    if (inc && (billsM || subsM)) { const left = inc - billsM - subsM; tiles.push(['Left after bills & subs', h('span', { class: left < 0 ? 'bad' : '' }, mo(gbp0(left))), 'bills']); }
    const sv = keys.has('savings') ? Store.get('savings', {}) : null;
    if (sv && num(sv.target) > 0) {
      const prog = num(sv.current) / num(sv.target);
      rows.push(h('a', { class: 'item', href: '#/savings', style: 'display:block' },
        h('div', { style: 'display:flex;justify-content:space-between;gap:8px' }, h('span', { class: 't' }, sv.goal || 'Savings goal'), h('span', { class: 'small muted num' }, gbp0(num(sv.current)) + ' of ' + gbp0(num(sv.target)))), bar(prog)));
    }
    const sp = keys.has('split') ? Store.get('split', null) : null;
    if (sp && (sp.expenses || []).some(e => num(e.amount))) {
      const r = CALC.settle(sp.people || [], sp.expenses || []); const me = findMe(sp.people || [], prefs);
      let title, right;
      if (me) { const b = r.bal[me.id] || 0; title = b > 0.004 ? 'You’re owed' : b < -0.004 ? 'You owe' : 'Bill splitter: all square'; right = Math.abs(b) > 0.004 ? h('div', { class: 'r ' + (b > 0 ? 'good' : 'bad') }, gbp(Math.abs(b))) : null; }
      else { title = r.transfers.length ? `${plural(r.transfers.length, 'payment')} to settle` : 'Bill splitter: all square'; right = r.transfers.length ? h('div', { class: 'r' }, gbp(r.transfers.reduce((a, t) => a + t.amount, 0))) : null; }
      rows.push(row('split', '💸', title, me && right ? 'Bill splitter' : null, right));
    }
    if (!tiles.length && !rows.length) return;
    cards.push(card('Money', tiles.length ? h('div', { class: 'stats' }, tiles.map(([k, v, id], i) => tile(k, v, id, i === 0))) : null,
      rows.length ? h('div', { class: 'list-out', style: tiles.length ? 'margin-top:8px' : null }, rows) : null));
  });

  if (!hide.study) safe(() => {
    const tiles = [];
    const next = (Store.get('deadlines', { items: [] }).items || []).filter(i => !i.done && parseISO(i.date)).map(i => ({ ...i, d: daysBetween(now, parseISO(i.date)) })).filter(i => i.d >= 0).sort((a, b) => a.d - b.d)[0];
    if (next) tiles.push([next.name || 'Next deadline', next.d === 0 ? 'Today' : next.d === 1 ? 'Tomorrow' : plural(next.d, 'day'), 'deadlines']);
    if (keys.has('degree')) {
      const dg = Store.get('degree', {}); const r = CALC.degree(dg.modules || [], { 4: dg.w4, 5: dg.w5, 6: dg.w6 }, dg.target);
      if (isFinite(r.current)) tiles.push(['Degree average', fmtFixed(r.current, 1) + '% · ' + CALC.classify(r.current), 'degree']);
      if (r.remaining && isFinite(r.needed)) tiles.push([`Needed for ${fmt(num(dg.target))}%`, r.needed <= 0 ? 'Secured' : r.needed > 100 ? 'Out of reach' : fmtFixed(r.needed, 1) + '%', 'degree']);
    }
    const tt = Store.get('timetable', { classes: [] }).classes || [];
    if (tt.length) { const nx = CALC.nextClass(tt, now); if (nx && nx.delta <= 1) tiles.push([(nx.now ? 'On now: ' : nx.delta ? 'Tomorrow: ' : 'Next: ') + (nx.title || 'Class'), nx.start + (nx.room ? ' · ' + nx.room : ''), 'timetable']); }
    const rv = keys.has('revision') ? Store.get('revision', null) : null;
    if (rv) { const day = CALC.revisionPlan(rv).find(d => d.date === todayISO()); if (day) { const left = day.sessions.filter(s => !(rv.done || {})[`${day.date}|${s.exam}|${s.topic}|${s.pass}`]).length; tiles.push(['Revision today', left ? `${left} of ${day.sessions.length} left` : 'All done ✓', 'revision']); } }
    const fc = Store.get('flashcards', { decks: [] }).decks || []; const due = fc.reduce((a, d) => a + d.cards.filter(isDue).length, 0);
    if (due) tiles.push(['Flashcards due', String(due), 'flashcards']);
    const po = Store.get('pomodoro', null);
    if (po && ((po.day === todayISO() && po.count > 0) || po.running)) tiles.push(['Focus sessions today', (po.day === todayISO() ? po.count : 0) + (po.running ? ' · timer on' : ''), 'pomodoro']);
    if (!tiles.length) return;
    cards.push(card('Study', h('div', { class: 'stats' }, tiles.map(([k, v, id], i) => tile(k, v, id, i === 0 && !!next)))));
  });

  if (!hide.habits) safe(() => {
    const hs = Store.get('habits', { habits: [] }); if (!(hs.habits || []).length) return;
    const t = todayISO(); const done = hs.habits.filter(x => (x.log || {})[t]).length;
    const wrap = h('div', { class: 'chips' });
    hs.habits.forEach(hb => { hb.log = hb.log || {}; wrap.append(h('span', { class: 'chip' + (hb.log[t] ? ' on' : ''), role: 'button', onclick: () => { if (hb.log[t]) delete hb.log[t]; else hb.log[t] = 1; Store.set('habits', hs); route(); } }, (hb.log[t] ? '✓ ' : '') + hb.name, h('small', { style: 'opacity:.7' }, ' 🔥' + CALC.streak(hb.log)))); });
    cards.push(card(`Habits today · ${done}/${hs.habits.length}`, wrap));
  });

  if (!hide.notes) safe(() => {
    const ns = (Store.get('notes', { notes: [] }).notes || []).filter(n => n.pin || (n.type === 'list' && (n.items || []).some(i => !i.done)))
      .sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.updated - a.updated).slice(0, 4);
    if (!ns.length) return;
    cards.push(card('Notes & lists', h('div', { class: 'list-out' }, ns.map(n => {
      const left = n.type === 'list' ? n.items.filter(i => !i.done) : [];
      const sub = n.type === 'list' ? left.slice(0, 3).map(i => i.t).join(', ') + (left.length > 3 ? '…' : '') : (n.body || '').split('\n')[0].slice(0, 70);
      return row('notes', n.type === 'list' ? '☑︎' : '🗒', (n.pin ? '📌 ' : '') + (n.title || 'Untitled'), sub, n.type === 'list' ? h('span', { class: 'small muted', style: 'white-space:nowrap' }, `${left.length} left`) : null, () => { window._openNote = n.id; });
    }))));
  });
  return cards;
}

function renderHome(main) {
  const prefs = Store.get('_prefs', { theme: 'auto' });
  const now = new Date(), hr = now.getHours();
  const greet = (hr < 5 ? 'Good evening' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening') + (prefs.name ? ', ' + prefs.name : '');
  main.append(h('div', { class: 'hello' }, h('h2', null, greet), h('p', { class: 'muted' }, new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now))));
  const rest = h('div');
  main.append(searchBox(rest), rest);
  if (backupDue()) rest.append(h('div', { class: 'card nudge' }, h('h3', null, h('span', { style: 'display:flex;gap:8px;align-items:center' }, ic('cloud', 18), 'Time for a backup')), h('p', { class: 'small' }, Meta.get().lastBackup ? 'It has been over a month since your last backup.' : 'Your data only lives on this phone so far.'),
    h('div', { class: 'btn-row' }, h('button', { class: 'btn sm', type: 'button', onclick: async () => { await saveBackup(); route(); } }, 'Back up now'), h('a', { class: 'btn ghost sm', href: '#/settings' }, 'Set up auto-sync'),
      h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { const m = Meta.get(); m.snooze = Date.now() + 7 * DAY; Meta.set(m); route(); } }, 'Later'))));
  const hid = hiddenTools(); const fv = favs().filter(id => !hid[id]).map(id => TOOLS.find(t => t.id === id));
  if (fv.length) rest.append(h('div', { class: 'fav-row' }, fv.map(t => h('a', { class: 'fav', href: '#/' + t.id }, toolIcon(t, 15), h('span', null, t.name)))));
  main.append(h('button', { class: 'fab', type: 'button', 'aria-label': 'Quick add', onclick: () => quickAdd() }, ic('plus', 28)));
  const used = byUse(visibleTools()).filter(t => usageScore(t.id) > 0 && !fv.includes(t)).slice(0, 6);
  if (used.length) rest.append(h('div', { class: 'home-group' }, 'Your most used'), h('div', { class: 'tiles compact' }, used.map(t => tileFor(t))));
  const cards = homeSummary(prefs);
  if (cards.length) rest.append(h('div', { class: 'dash' }, cards));
  else if (Object.keys(prefs.hide || {}).filter(k => prefs.hide[k]).length < HOME_WIDGETS.length) {
    const starts = ['bills', 'deadlines', 'dates', 'pay', 'savings', 'notes'].map(id => TOOLS.find(t => t.id === id)).filter(t => t && !hid[t.id]);
    rest.append(card('Your summary', h('p', { class: 'small' }, 'This page fills in as you use the tools – bills due, deadlines, birthdays, money left each month, savings progress and open checklists. Most tools have “Try with example data” so you can see how they work. Good places to start:'),
      h('div', { class: 'chips' }, starts.map(t => h('a', { class: 'chip', href: '#/' + t.id, style: 'text-decoration:none;color:inherit' }, toolIcon(t, 14), t.name)))));
  }
  rest.append(h('h2', { class: 'section-title' }, 'All tools'));
  for (const g of GROUPS) { const ts = byUse(visibleTools(g)); if (ts.length) rest.append(h('a', { class: 'home-group link', href: '#/g/' + GROUP_META[g].slug }, g, ic('chevron-right', 14)), h('div', { class: 'tiles compact' }, ts.map(t => tileFor(t)))); }
}
