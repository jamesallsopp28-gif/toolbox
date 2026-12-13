/* ================= LIFE & EVERYDAY (part 2) ================= */
const rnd = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
const lastNDays = (n, end = new Date()) => Array.from({ length: n }, (_, i) => isoOf(new Date(end.getFullYear(), end.getMonth(), end.getDate() - (n - 1 - i))));

/* ---------- Habit tracker ---------- */
CALC.streak = function (log, today = todayISO()) {
  let d = parseISO(today); if (!log[today]) d.setDate(d.getDate() - 1); let n = 0;
  while (log[isoOf(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
};
tool({
  id: 'habits', name: 'Habit tracker', group: 'Life', icon: '✅',
  desc: 'Tick off daily habits, keep streaks going and see how consistent you are this month.',
  render(root) {
    const [st, save] = persisted('habits', { habits: [] });
    const box = h('div');
    function draw() {
      clear(box); const days = lastNDays(7); const today = todayISO(); const mk = today.slice(0, 7); const dom = new Date().getDate();
      if (!st.habits.length) box.append(note('Add habits like "Revise 30 min", "Gym", "Read 10 pages", "Drink water".'));
      box.append(h('div', { class: 'list-out' }, st.habits.map(hb => {
        hb.log = hb.log || {}; const monthN = Object.keys(hb.log).filter(k => k.startsWith(mk)).length;
        return h('div', { class: 'item', style: 'display:block' },
          h('div', { style: 'display:flex;align-items:center;gap:8px' }, h('div', { class: 'grow t' }, hb.name), h('span', { class: 'small muted' }, `🔥 ${CALC.streak(hb.log)} · ${pct(monthN / dom, 0)} this month`),
            h('button', { class: 'icon-btn del', type: 'button', style: 'margin:0;width:32px;height:32px', 'aria-label': 'Delete habit', onclick: () => { const i = st.habits.indexOf(hb); st.habits.splice(i, 1); save(); draw(); undoable('Habit deleted', () => { st.habits.splice(i, 0, hb); save(); draw(); }); } }, '✕')),
          h('div', { class: 'habit-row' }, days.map(d => h('button', { type: 'button', class: 'hday' + (hb.log[d] ? ' on' : '') + (d === today ? ' today' : ''), 'aria-label': d, onclick: () => { if (hb.log[d]) delete hb.log[d]; else hb.log[d] = 1; save(); draw(); } },
            h('span', null, new Intl.DateTimeFormat('en-GB', { weekday: 'narrow' }).format(parseISO(d))), h('b', null, hb.log[d] ? '✓' : parseISO(d).getDate())))));
      })));
      const n = { name: '' }; const inp = bind(n, 'name', null, { type: 'text', placeholder: 'New habit' });
      const addH = () => { if (!n.name.trim()) return; st.habits.push({ id: uid(), name: n.name.trim(), log: {} }); save(); draw(); };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') addH(); });
      box.append(card(null, h('div', { style: 'display:flex;gap:8px' }, inp, h('button', { class: 'btn', type: 'button', onclick: addH }, 'Add'))));
    }
    root.append(box); draw();
  }
});

/* ---------- Workout log ---------- */
CALC.e1rm = (kg, reps) => num(reps) <= 1 ? num(kg) : num(kg) * (1 + num(reps) / 30);
tool({
  id: 'workouts', name: 'Workout log', group: 'Life', icon: '🏋️',
  desc: 'Log sets, reps and weights; see personal bests and progress per exercise.',
  render(root) {
    const [st, save] = persisted('workouts', { entries: [], ex: '' });
    const body = h('div');
    function draw() {
      clear(body);
      const names = [...new Set(st.entries.map(e => e.ex))].sort();
      const f = { date: todayISO(), ex: st.ex || '', sets: '3', reps: '8', kg: '' };
      const exIn = bind(f, 'ex', null, { type: 'text', placeholder: 'e.g. Squat', list: 'exlist' });
      body.append(card('Log a set', h('datalist', { id: 'exlist' }, names.map(n => h('option', { value: n }))), h('div', { class: 'grid g3' }, field('Exercise', exIn), nf('Sets', f, 'sets', null), nf('Reps', f, 'reps', null), nf('Weight (kg)', f, 'kg', null), tf('Date', f, 'date', null, { type: 'date' })),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: () => { if (!f.ex.trim()) return toast('Name the exercise'); st.ex = f.ex.trim(); st.entries.push({ id: uid(), date: f.date, ex: f.ex.trim(), sets: f.sets, reps: f.reps, kg: f.kg }); save(); draw(); toast('Logged'); } }, 'Log'))));
      if (!st.entries.length) return;
      const pr = names.map(n => { const es = st.entries.filter(e => e.ex === n); const best = es.reduce((a, e) => Math.max(a, num(e.kg)), 0); const e1 = es.reduce((a, e) => Math.max(a, CALC.e1rm(e.kg, e.reps)), 0); return [n, best ? fmt(best) + ' kg' : '—', e1 ? fmt(e1, 1) + ' kg' : '—', String(es.length)]; });
      body.append(card('Personal bests', table(['Exercise', 'Heaviest', 'Est. 1-rep max', 'Logs'], pr), note('1-rep max estimated with the Epley formula: weight × (1 + reps/30).')));
      const sel1 = { ex: names.includes(st.ex) ? st.ex : names[0] };
      const chartBox = h('div'); const drawChart = () => { clear(chartBox); const es = st.entries.filter(e => e.ex === sel1.ex); const byDate = {}; es.forEach(e => byDate[e.date] = Math.max(byDate[e.date] || 0, CALC.e1rm(e.kg, e.reps))); const ds = Object.keys(byDate).sort();
        chartBox.append(ds.length > 1 ? lineChart(ds.map(d => byDate[d]), { yFmt: v => fmt(v, 0) + 'kg', labelEvery: Math.max(1, Math.ceil(ds.length / 5)), xLabel: i => DFMT_S.format(parseISO(ds[i])) }) : note('Log this exercise on two or more days to see a chart.')); };
      body.append(card('Progress', sf('Exercise', sel1, 'ex', names, drawChart), chartBox)); drawChart();
      const byDay = {}; st.entries.forEach(e => (byDay[e.date] = byDay[e.date] || []).push(e));
      body.append(card('History', h('div', { class: 'list-out' }, Object.keys(byDay).sort().reverse().slice(0, 12).map(d => h('div', { class: 'item', style: 'display:block' }, h('div', { class: 't' }, DFMT.format(parseISO(d))),
        byDay[d].map(e => h('div', { style: 'display:flex;align-items:center;gap:6px', class: 'small' }, h('span', { class: 'grow' }, `${e.ex}: ${e.sets}×${e.reps}${has(e.kg) ? ' @ ' + e.kg + ' kg' : ''}`),
          h('button', { class: 'icon-btn del', type: 'button', style: 'margin:0;width:30px;height:30px', 'aria-label': 'Delete', onclick: () => { const i = st.entries.indexOf(e); st.entries.splice(i, 1); save(); draw(); undoable('Deleted', () => { st.entries.splice(i, 0, e); save(); draw(); }); } }, '✕'))))))));
    }
    root.append(body); draw();
  }
});

/* ---------- Meal planner → shopping list ---------- */
const MEAL_SLOTS = [['lunch', 'Lunch'], ['dinner', 'Dinner']];
CALC.shoppingFromMeals = function (library, week) {
  const counts = new Map();
  for (const d of WEEKDAYS) for (const [s] of MEAL_SLOTS) {
    const m = library.find(x => x.id === (week[d] || {})[s]); if (!m) continue;
    String(m.ingredients || '').split(/,|\n/).map(t => t.trim()).filter(Boolean).forEach(t => { const k = t.toLowerCase(); counts.set(k, { t, n: (counts.get(k)?.n || 0) + 1 }); });
  }
  return [...counts.values()].map(v => v.n > 1 ? `${v.t} ×${v.n}` : v.t).sort((a, b) => a.localeCompare(b));
};
tool({
  id: 'meals', name: 'Meal planner', group: 'Life', icon: '🥗',
  desc: 'Plan the week’s lunches and dinners from your own recipes, then turn it into a shopping list.',
  render(root) {
    const [st, save] = persisted('meals', { library: [{ id: 'm1', name: 'Spaghetti bolognese', ingredients: 'mince, spaghetti, chopped tomatoes, onion, garlic' }, { id: 'm2', name: 'Chicken stir fry', ingredients: 'chicken breast, noodles, peppers, soy sauce' }], week: {} });
    const planBox = h('div'); const changed = () => { save(); drawPlan(); };
    function drawPlan() {
      clear(planBox); const opts = [['', '—']].concat(st.library.filter(m => m.name).map(m => [m.id, m.name]));
      planBox.append(h('div', { class: 'list-out' }, WEEKDAYS.map(d => { st.week[d] = st.week[d] || {}; return h('div', { class: 'item', style: 'display:block' }, h('div', { class: 't', style: 'margin-bottom:6px' }, d),
        h('div', { class: 'grid', style: 'grid-template-columns:1fr 1fr' }, MEAL_SLOTS.map(([k, l]) => field(l, sel(st.week[d], k, opts, () => save()))))); })),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: () => {
          const items = CALC.shoppingFromMeals(st.library, st.week); if (!items.length) return toast('Plan some meals first');
          const ns = Store.get('notes', { notes: [] }); const mon = new Date(); mon.setDate(mon.getDate() - wdIndex(mon)); const title = `Shopping – week of ${DFMT_S.format(mon)}`;
          let l = ns.notes.find(n => n.type === 'list' && n.title === title); if (!l) { l = { id: uid(), title, type: 'list', body: '', items: [], updated: Date.now(), pin: true }; ns.notes.push(l); }
          const have = new Set(l.items.map(i => i.t.toLowerCase())); items.forEach(t => { if (!have.has(t.toLowerCase())) l.items.push({ id: uid(), t, done: false }); }); l.updated = Date.now();
          Store.set('notes', ns); toast(`${items.length} items → "${title}"`); window._openNote = l.id; location.hash = '#/notes';
        } }, '🛒 Make shopping list'), h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { const old = clone(st.week); st.week = {}; changed(); undoable('Week cleared', () => { st.week = old; changed(); }); } }, 'Clear week')));
    }
    root.append(card('This week', planBox), card('Your meals', listEditor({ rows: st.library, onChange: changed, addLabel: 'Add meal', make: () => ({ id: uid(), name: '', ingredients: '' }),
      fields: [{ key: 'name', label: 'Meal', ph: 'e.g. Chilli' }, { key: 'ingredients', label: 'Ingredients (comma separated)', wide: true }] })));
    drawPlan();
  }
});

/* ---------- Car reminders ---------- */
const CAR_DATES = [['mot', 'MOT due'], ['service', 'Service due'], ['tax', 'Road tax due'], ['insurance', 'Insurance renewal'], ['breakdown', 'Breakdown cover renewal']];
tool({
  id: 'car', name: 'Car reminders', group: 'Life', icon: '🚙',
  desc: 'MOT, service, road tax and insurance dates with countdowns and calendar reminders.',
  render(root) {
    const [st, save] = persisted('car', { cars: [{ name: 'My car', reg: '', mot: '', service: '', tax: '', insurance: '', breakdown: '', mileage: '' }] });
    const box = h('div'); const res = out();
    const changed = () => { save(); update(); };
    function draw() {
      clear(box); st.cars.forEach((c, i) => box.append(card(c.name || 'Car', grid(tf('Name', c, 'name', changed), tf('Registration', c, 'reg', changed), ...CAR_DATES.map(([k, l]) => tf(l, c, k, changed, { type: 'date' })), nf('Mileage', c, 'mileage', changed)),
        h('div', { class: 'btn-row' }, h('a', { class: 'btn ghost sm', href: 'https://www.check-mot.service.gov.uk/', target: '_blank', rel: 'noopener' }, 'MOT history (GOV.UK)'),
          st.cars.length > 1 ? h('button', { class: 'btn danger sm', type: 'button', onclick: () => { const gone = st.cars.splice(i, 1)[0]; save(); draw(); update(); undoable('Car removed', () => { st.cars.splice(i, 0, gone); save(); draw(); update(); }); } }, 'Remove car') : null))));
      box.append(h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { st.cars.push({ name: 'Car ' + (st.cars.length + 1) }); save(); draw(); } }, '+ Add another vehicle'));
    }
    function update() {
      clear(res); const now = new Date(); const rows = [];
      st.cars.forEach(c => CAR_DATES.forEach(([k, l]) => { const d = parseISO(c[k]); if (d) rows.push({ c, l, d, days: daysBetween(now, d) }); }));
      if (!rows.length) return; rows.sort((a, b) => a.d - b.d);
      res.append(card('Coming up', h('div', { class: 'list-out' }, rows.map(r => h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 't' }, `${r.l}${st.cars.length > 1 ? ' · ' + (r.c.name || '') : ''}`), h('div', { class: 's' }, DFMT.format(r.d) + (r.c.reg ? ' · ' + r.c.reg.toUpperCase() : ''))),
        r.days < 0 ? pill(plural(-r.days, 'day') + ' overdue', 'bad') : pill(r.days === 0 ? 'Today' : 'in ' + plural(r.days, 'day'), r.days <= 30 ? 'warn' : 'good'),
        calBtn(() => ({ title: `${r.l}${r.c.reg ? ' – ' + r.c.reg.toUpperCase() : ''}`, date: r.d, remindDays: 14, notes: 'From Toolbox car reminders' })))))));
    }
    root.append(box, res); draw(); update();
  }
});

/* ---------- Gift ideas ---------- */
tool({
  id: 'gifts', name: 'Gift ideas', group: 'Life', icon: '🎁',
  desc: 'Jot down gift ideas for each person, with budget and status – linked to their birthday countdown.',
  render(root) {
    const [st, save] = persisted('gifts', { people: [] });
    const box = h('div');
    const nextBday = name => { const ds = Store.get('dates', { items: [] }).items || []; const it = ds.find(i => i.name && name && i.name.toLowerCase().includes(name.toLowerCase())); if (!it) return null; const n = CALC.nextOccurrence(it.date); return n ? { n, days: daysBetween(new Date(), n), label: it.name } : null; };
    function draw() {
      clear(box);
      const np = { name: '', budget: '' };
      box.append(card('Add a person', h('div', { class: 'grid g3' }, tf('Name', np, 'name', null, { ph: 'e.g. Mum' }), nf('Budget £', np, 'budget', null)), h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: () => { if (!np.name.trim()) return; st.people.push({ id: uid(), name: np.name.trim(), budget: np.budget, ideas: [] }); save(); draw(); } }, 'Add'))));
      st.people.forEach((p, pi) => {
        const b = nextBday(p.name); const spent = p.ideas.filter(i => i.status !== 'idea').reduce((a, i) => a + num(i.price), 0);
        const ni = { t: '', price: '', url: '' }; const tIn = bind(ni, 't', null, { type: 'text', placeholder: 'Idea' });
        const addI = () => { if (!ni.t.trim()) return; p.ideas.push({ id: uid(), t: ni.t.trim(), price: ni.price, url: ni.url, status: 'idea' }); save(); draw(); };
        tIn.addEventListener('keydown', e => { if (e.key === 'Enter') addI(); });
        box.append(card(null, h('h3', null, h('span', null, '🎁 ' + p.name), h('button', { class: 'icon-btn del', type: 'button', style: 'margin:0', 'aria-label': 'Remove person', onclick: () => { st.people.splice(pi, 1); save(); draw(); undoable(`Removed ${p.name}`, () => { st.people.splice(pi, 0, p); save(); draw(); }); } }, '✕')),
          h('p', { class: 'small muted' }, [b ? `${b.label}: ${b.days === 0 ? 'today!' : 'in ' + plural(b.days, 'day')} (${DFMT_S.format(b.n)})` : 'Tip: add their birthday in Birthdays & dates with the same name', has(p.budget) ? `Budget ${gbp0(num(p.budget))} · bought ${gbp0(spent)}` : ''].filter(Boolean).join(' · ')),
          h('div', { class: 'list-out' }, p.ideas.map((i, ii) => h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 't', style: i.status === 'given' ? 'text-decoration:line-through;opacity:.6' : null }, i.url ? h('a', { href: i.url, target: '_blank', rel: 'noopener' }, i.t) : i.t), has(i.price) ? h('div', { class: 's' }, gbp(num(i.price))) : null),
            h('button', { class: 'pill' + (i.status === 'bought' ? ' good' : i.status === 'given' ? '' : ' warn'), type: 'button', style: 'border:0;cursor:pointer', onclick: () => { i.status = { idea: 'bought', bought: 'given', given: 'idea' }[i.status]; save(); draw(); } }, i.status),
            h('button', { class: 'icon-btn del', type: 'button', style: 'margin:0', 'aria-label': 'Delete idea', onclick: () => { p.ideas.splice(ii, 1); save(); draw(); undoable('Idea deleted', () => { p.ideas.splice(ii, 0, i); save(); draw(); }); } }, '✕')))),
          h('div', { class: 'grid g3', style: 'margin-top:8px' }, field('Idea', tIn), nf('£', ni, 'price', null), tf('Link', ni, 'url', null, { type: 'url', ph: 'https://' })), h('div', { class: 'btn-row' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: addI }, '+ Add idea'))));
      });
      if (st.people.length) box.append(note('Tap a status to move it on: idea → bought → given.'));
    }
    root.append(box); draw();
  }
});

/* ---------- Tip calculator ---------- */
CALC.tip = ({ bill, pct, people, roundUp }) => { const b = num(bill), t = b * num(pct) / 100, n = Math.max(1, Math.round(num(people)) || 1); let each = (b + t) / n; if (roundUp) each = Math.ceil(each); return { tip: t, total: b + t, each, paid: each * n }; };
tool({
  id: 'tip', name: 'Tip calculator', group: 'Everyday', icon: '🍽️',
  desc: 'Work out the tip and each person’s share, with optional rounding up.',
  render(root) {
    const [st, save] = persisted('tip', { bill: '', pct: '12.5', people: '2', roundUp: false });
    const res = out(), form = h('div'); const changed = () => { save(); update(); };
    function drawForm() { clear(form).append(grid(nf('Bill (£)', st, 'bill', changed, { ph: '0.00' }), nf('Tip %', st, 'pct', changed), nf('People', st, 'people', changed)), h('div', { class: 'chips', style: 'margin-top:10px' }, ['0', '10', '12.5', '15', '20'].map(p => h('span', { class: 'chip' + (st.pct === p ? ' on' : ''), onclick: () => { st.pct = p; drawForm(); changed(); } }, p + '%'))), h('div', { style: 'margin-top:10px' }, cf('Round each share up to the nearest pound', st, 'roundUp', changed))); }
    function update() {
      clear(res); if (!has(st.bill)) return; const r = CALC.tip(st);
      res.append(card(null, stats(stat('Each pays', gbp(r.each), 'hero'), stat('Tip', gbp(r.tip)), stat('Total', gbp(r.total)), st.roundUp ? stat('Collected', gbp(r.paid)) : null), note('Many UK restaurants add a 12.5% service charge already – check the bill so you do not tip twice.'), shareRow(() => `Bill ${gbp(num(st.bill))} + ${st.pct}% tip = ${gbp(r.total)}. Split ${st.people} ways: ${gbp(r.each)} each.`, 'Tip')));
    }
    drawForm(); root.append(card(null, form), res); update();
  }
});

/* ---------- Time zones ---------- */
const TZ_COMMON = ['Europe/London', 'Europe/Dublin', 'Europe/Paris', 'Europe/Berlin', 'Europe/Madrid', 'Europe/Athens', 'Europe/Istanbul', 'Africa/Johannesburg', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Shanghai', 'Asia/Hong_Kong', 'Asia/Singapore', 'Asia/Tokyo', 'Asia/Seoul', 'Australia/Perth', 'Australia/Sydney', 'Pacific/Auckland', 'America/Sao_Paulo', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Toronto', 'America/Mexico_City', 'UTC'];
CALC.tzOffset = function (tz, date) {
  const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(date).forEach(x => p[x.type] = x.value);
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(date.getTime() / 1000) * 1000;
};
CALC.zonedToDate = function (iso, tz) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(iso); if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]); let t = guess - CALC.tzOffset(tz, new Date(guess)); t = guess - CALC.tzOffset(tz, new Date(t)); return new Date(t);
};
tool({
  id: 'timezones', name: 'Time zones', group: 'Everyday', icon: '🌍',
  desc: 'Current time around the world, or convert a meeting time between zones (handles daylight saving).',
  render(root) {
    const [st, save] = persisted('timezones', { base: 'Europe/London', when: '', zones: ['America/New_York', 'Europe/Berlin', 'Asia/Shanghai', 'Asia/Tokyo'] });
    const all = (() => { try { return Intl.supportedValuesOf('timeZone'); } catch (e) { return TZ_COMMON; } })();
    const opts = [...new Set([...TZ_COMMON, ...all])].map(z => [z, z.replace(/_/g, ' ')]);
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res); const t = st.when ? CALC.zonedToDate(st.when, st.base) : new Date(); if (!t) return;
      const fmtZ = z => new Intl.DateTimeFormat('en-GB', { timeZone: z, weekday: 'short', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }).format(t);
      const offH = z => { const o = (CALC.tzOffset(z, t) - CALC.tzOffset(st.base, t)) / 3600000; return o === 0 ? 'same' : (o > 0 ? '+' : '') + fmt(o, 2) + 'h'; };
      res.append(card(st.when ? 'Converted' : 'Right now', h('div', { class: 'list-out' }, [st.base, ...st.zones].map((z, i) => h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 't' }, z.split('/').pop().replace(/_/g, ' ')), h('div', { class: 's' }, i ? offH(z) + ' vs ' + st.base.split('/').pop().replace(/_/g, ' ') : 'Base zone')),
        h('div', { class: 'r' }, fmtZ(z)), i ? h('button', { class: 'icon-btn del', type: 'button', style: 'margin:0', 'aria-label': 'Remove', onclick: () => { st.zones.splice(i - 1, 1); changed(); } }, '✕') : null)))));
    }
    const pick = { z: 'Asia/Dubai' };
    root.append(card(null, grid(sf('Base zone', st, 'base', opts, changed), tf('Time to convert (blank = now)', st, 'when', changed, { type: 'datetime-local' }))),
      card('Add a zone', h('div', { style: 'display:flex;gap:8px' }, sel(pick, 'z', opts, null), h('button', { class: 'btn', type: 'button', onclick: () => { if (!st.zones.includes(pick.z)) st.zones.push(pick.z); changed(); } }, 'Add'))), res);
    update(); const t = setInterval(() => { if (!st.when) update(); }, 30000); return () => clearInterval(t);
  }
});

/* ---------- Password generator ---------- */
CALC.password = function ({ len, upper, lower, digits, symbols, noAmbig }) {
  let pools = []; const A = s => noAmbig ? s.replace(/[O0Il1|]/g, '') : s;
  if (lower) pools.push(A('abcdefghijkmnopqrstuvwxyz' + (noAmbig ? '' : 'l'))); if (upper) pools.push(A('ABCDEFGHIJKLMNOPQRSTUVWXYZ')); if (digits) pools.push(A('0123456789')); if (symbols) pools.push('!@#$%^&*-_=+?');
  if (!pools.length) pools = ['abcdefghijkmnopqrstuvwxyz'];
  const all = pools.join(''); const n = Math.max(pools.length, Math.round(num(len)) || 16);
  const chars = pools.map(p => p[rnd(p.length)]); while (chars.length < n) chars.push(all[rnd(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) { const j = rnd(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return { pw: chars.join(''), bits: n * Math.log2(all.length) };
};
CALC.passphrase = function ({ words, sep, cap, num: addNum }) {
  const n = Math.max(3, Math.round(num(words)) || 5); const w = Array.from({ length: n }, () => EFF_WORDS[rnd(EFF_WORDS.length)]).map(x => cap ? x[0].toUpperCase() + x.slice(1) : x);
  if (addNum) w.push(String(rnd(90) + 10));
  return { pw: w.join(sep ?? '-'), bits: n * Math.log2(EFF_WORDS.length) + (addNum ? Math.log2(90) : 0) };
};
tool({
  id: 'password', name: 'Password generator', group: 'Everyday', icon: '🔑',
  desc: 'Strong random passwords or memorable passphrases, generated on your phone (nothing is sent anywhere).',
  render(root) {
    const [st, save] = persisted('password', { mode: 'phrase', len: '20', upper: true, lower: true, digits: true, symbols: true, noAmbig: true, words: '5', sep: '-', cap: true, num: true });
    const form = h('div'), res = out(); let cur = null;
    const gen = () => { cur = st.mode === 'phrase' ? CALC.passphrase(st) : CALC.password(st); paint(); };
    const changed = () => { save(); gen(); };
    function drawForm() {
      clear(form).append(seg([['phrase', 'Passphrase'], ['random', 'Random characters']], st.mode, v => { st.mode = v; drawForm(); changed(); }),
        st.mode === 'phrase' ? h('div', null, h('div', { class: 'grid g3' }, nf('Words', st, 'words', changed), sf('Separator', st, 'sep', [['-', 'hyphen -'], ['.', 'dot .'], [' ', 'space'], ['_', 'underscore _'], ['', 'none']], changed)), h('div', { class: 'grid', style: 'margin-top:10px' }, cf('Capitalise words', st, 'cap', changed), cf('Add a number', st, 'num', changed)))
          : h('div', null, grid(nf('Length', st, 'len', changed)), h('div', { class: 'grid', style: 'margin-top:10px' }, cf('Lowercase', st, 'lower', changed), cf('Uppercase', st, 'upper', changed), cf('Numbers', st, 'digits', changed), cf('Symbols', st, 'symbols', changed), cf('Avoid look-alikes (0/O, 1/l)', st, 'noAmbig', changed))));
    }
    function paint() {
      clear(res); if (!cur) return; const strength = cur.bits >= 80 ? ['Very strong', 'good'] : cur.bits >= 60 ? ['Strong', 'good'] : cur.bits >= 45 ? ['OK', 'warn'] : ['Weak', 'bad'];
      res.append(card(null, h('div', { class: 'pw' }, cur.pw), h('p', { class: 'small' }, pill(strength[0], strength[1]), ' ', h('span', { class: 'muted' }, `≈${Math.round(cur.bits)} bits of entropy`)),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: () => { try { navigator.clipboard.writeText(cur.pw); toast('Copied'); } catch (e) { toast('Copy not available'); } } }, 'Copy'), h('button', { class: 'btn ghost', type: 'button', onclick: gen }, '↻ New')),
        note('Passwords are not saved. Use a password manager to store them.')));
    }
    drawForm(); root.append(card(null, form), res); gen();
  }
});

/* ---------- QR code maker ---------- */
CALC.qrPayload = function (st) {
  const e = s => String(s || '').replace(/([\\;,:"])/g, '\\$1');
  if (st.mode === 'wifi') return `WIFI:T:${st.sec};S:${e(st.ssid)};P:${e(st.pass)};${st.hidden ? 'H:true;' : ''};`;
  if (st.mode === 'contact') return `MECARD:N:${e(st.cname)};TEL:${e(st.tel)};EMAIL:${e(st.email)};;`;
  return st.text || '';
};
function qrSvg(text, ec = 'M') {
  if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  const q = qrcode(0, ec); q.addData(text); q.make(); const n = q.getModuleCount(), m = 4; let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
tool({
  id: 'qr', name: 'QR code maker', group: 'Everyday', icon: '🔳',
  desc: 'Make QR codes for links, text, Wi-Fi logins and contact cards – works offline.',
  render(root) {
    const [st, save] = persisted('qr', { mode: 'text', text: 'https://', ssid: '', pass: '', sec: 'WPA', hidden: false, cname: '', tel: '', email: '' });
    const form = h('div'), res = out(); const changed = () => { save(); update(); };
    function drawForm() {
      clear(form).append(seg([['text', 'Link / text'], ['wifi', 'Wi-Fi'], ['contact', 'Contact']], st.mode, v => { st.mode = v; drawForm(); changed(); }),
        st.mode === 'wifi' ? grid(tf('Network name (SSID)', st, 'ssid', changed), tf('Password', st, 'pass', changed), sf('Security', st, 'sec', [['WPA', 'WPA/WPA2/WPA3'], ['WEP', 'WEP'], ['nopass', 'None']], changed), cf('Hidden network', st, 'hidden', changed))
          : st.mode === 'contact' ? grid(tf('Name', st, 'cname', changed), tf('Phone', st, 'tel', changed, { type: 'tel' }), tf('Email', st, 'email', changed, { type: 'email' }))
            : (() => { const ta = h('textarea', { style: 'min-height:80px' }); ta.value = st.text; ta.addEventListener('input', () => { st.text = ta.value; changed(); }); return ta; })());
    }
    function update() {
      clear(res); const p = CALC.qrPayload(st); if (!p || p === 'https://') return;
      let svgText; try { svgText = qrSvg(p); } catch (e) { res.append(card(null, h('p', { class: 'err' }, 'Too much text for a QR code.'))); return; }
      const toPng = () => new Promise(resolve => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, 1024, 1024); c.toBlob(resolve, 'image/png'); }; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText); });
      res.append(card(null, h('div', { class: 'qr', html: svgText }), h('div', { class: 'btn-row', style: 'justify-content:center' },
        h('button', { class: 'btn', type: 'button', onclick: async () => { const b = await toPng(); const f = new File([b], 'qr-code.png', { type: 'image/png' }); try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; } const u = URL.createObjectURL(b); const a = h('a', { href: u, download: 'qr-code.png' }); document.body.append(a); a.click(); a.remove(); } }, 'Save image'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => { try { navigator.clipboard.writeText(svgText); toast('SVG copied'); } catch (e) {} } }, 'Copy SVG')),
        note('Test the code with your camera before printing it.')));
    }
    drawForm(); root.append(card(null, form), res); update();
  }
});

/* ---------- Random picker & dice ---------- */
tool({
  id: 'random', name: 'Random picker & dice', group: 'Everyday', icon: '🎲',
  desc: 'Pick from a list, split into teams, roll dice, flip a coin or draw a random number.',
  render(root) {
    const [st, save] = persisted('random', { tab: 'pick', list: 'Pizza\nCurry\nBurgers\nSushi', teams: '2', dice: '2', sides: '6', lo: '1', hi: '100' });
    const body = h('div'), res = out();
    const big = (t, sub) => card(null, h('div', { class: 'rand-big' }, t), sub ? h('p', { class: 'muted small', style: 'text-align:center' }, sub) : null);
    function draw() {
      clear(body); clear(res);
      const items = () => st.list.split('\n').map(s => s.trim()).filter(Boolean);
      if (st.tab === 'pick') {
        const ta = h('textarea', { style: 'min-height:120px' }); ta.value = st.list; ta.addEventListener('input', () => { st.list = ta.value; save(); });
        body.append(card('Options (one per line)', ta, h('div', { class: 'grid', style: 'margin-top:10px' }, nf('Teams / groups', st, 'teams', () => save())), h('div', { class: 'btn-row' },
          h('button', { class: 'btn', type: 'button', onclick: () => { const it = items(); if (!it.length) return; clear(res).append(big(it[rnd(it.length)], `from ${plural(it.length, 'option')}`)); } }, 'Pick one'),
          h('button', { class: 'btn soft', type: 'button', onclick: () => { const it = items().slice(); for (let i = it.length - 1; i > 0; i--) { const j = rnd(i + 1); [it[i], it[j]] = [it[j], it[i]]; } const k = Math.max(1, Math.round(num(st.teams))); const g = Array.from({ length: k }, () => []); it.forEach((x, i) => g[i % k].push(x));
            clear(res).append(card('Teams', h('div', { class: 'list-out' }, g.map((t, i) => h('div', { class: 'item', style: 'display:block' }, h('div', { class: 't' }, 'Team ' + (i + 1)), h('div', { class: 's' }, t.join(', ')))))), shareRow(() => g.map((t, i) => `Team ${i + 1}: ${t.join(', ')}`).join('\n'), 'Teams')); } }, 'Make teams'),
          h('button', { class: 'btn ghost', type: 'button', onclick: () => { const it = items().slice(); for (let i = it.length - 1; i > 0; i--) { const j = rnd(i + 1); [it[i], it[j]] = [it[j], it[i]]; } clear(res).append(card('Shuffled order', h('ol', null, it.map(x => h('li', null, x))))); } }, 'Shuffle'))));
      } else if (st.tab === 'dice') {
        body.append(card(null, h('div', { class: 'grid g3' }, nf('Dice', st, 'dice', () => save()), sf('Sides', st, 'sides', ['4', '6', '8', '10', '12', '20', '100'], () => save())),
          h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: () => { const n = Math.min(50, Math.max(1, Math.round(num(st.dice)))); const r = Array.from({ length: n }, () => rnd(num(st.sides)) + 1); clear(res).append(big(r.join('  '), n > 1 ? 'Total ' + r.reduce((a, b) => a + b, 0) : `d${st.sides}`)); try { navigator.vibrate && navigator.vibrate(30); } catch (e) {} } }, '🎲 Roll'),
            h('button', { class: 'btn soft', type: 'button', onclick: () => clear(res).append(big(rnd(2) ? 'Heads' : 'Tails', 'Coin flip')) }, '🪙 Flip a coin'))));
      } else {
        body.append(card(null, h('div', { class: 'grid g3' }, nf('From', st, 'lo', () => save()), nf('To', st, 'hi', () => save())), h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: () => { const lo = Math.ceil(num(st.lo)), hi = Math.floor(num(st.hi)); if (hi < lo) return toast('"To" must be bigger'); clear(res).append(big(String(lo + rnd(hi - lo + 1)), `between ${lo} and ${hi}`)); } }, 'Generate'))));
      }
      body.append(res);
    }
    root.append(seg([['pick', 'Pick / teams'], ['dice', 'Dice & coin'], ['number', 'Number']], st.tab, v => { st.tab = v; save(); draw(); }), body);
    draw();
  }
});
