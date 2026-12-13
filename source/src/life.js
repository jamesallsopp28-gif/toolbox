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
  id: 'habits', name: 'Habit tracker', group: 'Everyday', icon: '✅',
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
          h('div', { style: 'display:flex;align-items:center;gap:8px' }, h('div', { class: 'grow t' }, hb.name), h('span', { class: 'small muted', style: 'display:inline-flex;align-items:center;gap:3px' }, ic('flame', 14), `${CALC.streak(hb.log)} · ${pct(monthN / dom, 0)} this month`),
            h('button', { class: 'icon-btn del', type: 'button', style: 'margin:0;width:32px;height:32px', 'aria-label': 'Delete habit', onclick: () => { const i = st.habits.indexOf(hb); st.habits.splice(i, 1); save(); draw(); undoable('Habit deleted', () => { st.habits.splice(i, 0, hb); save(); draw(); }, { item: hb, arr: st.habits, idx: i }); } }, ic('x', 16))),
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

/* ---------- Car reminders ---------- */
const CAR_DATES = [['mot', 'MOT due'], ['service', 'Service due'], ['tax', 'Road tax due'], ['insurance', 'Insurance renewal'], ['breakdown', 'Breakdown cover renewal']];
tool({
  id: 'car', name: 'Car reminders', group: 'Everyday', icon: '🚙',
  desc: 'MOT, service, road tax and insurance dates with countdowns and calendar reminders.',
  render(root) {
    const [st, save] = persisted('car', { cars: [{ name: 'My car', reg: '', mot: '', service: '', tax: '', insurance: '', breakdown: '', mileage: '' }] });
    const box = h('div'); const res = out();
    const changed = () => { save(); update(); };
    function draw() {
      clear(box); st.cars.forEach((c, i) => box.append(card(c.name || 'Car', grid(tf('Name', c, 'name', changed), tf('Registration', c, 'reg', changed), ...CAR_DATES.map(([k, l]) => tf(l, c, k, changed, { type: 'date' })), nf('Mileage', c, 'mileage', changed)),
        h('div', { class: 'btn-row' }, h('a', { class: 'btn ghost sm', href: 'https://www.check-mot.service.gov.uk/', target: '_blank', rel: 'noopener' }, 'MOT history (GOV.UK)'),
          st.cars.length > 1 ? h('button', { class: 'btn danger sm', type: 'button', onclick: () => { const gone = st.cars.splice(i, 1)[0]; save(); draw(); update(); undoable('Car removed', () => { st.cars.splice(i, 0, gone); save(); draw(); update(); }, { item: gone, arr: st.cars, idx: i }); } }, 'Remove car') : null))));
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
  id: 'gifts', name: 'Gift ideas', group: 'Everyday', icon: '🎁',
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
        box.append(card(null, h('h3', null, h('span', { style: 'display:inline-flex;align-items:center;gap:6px' }, ic('gift', 17), p.name), h('button', { class: 'icon-btn del', type: 'button', style: 'margin:0', 'aria-label': 'Remove person', onclick: () => { st.people.splice(pi, 1); save(); draw(); undoable(`Removed ${p.name}`, () => { st.people.splice(pi, 0, p); save(); draw(); }, { item: p, arr: st.people, idx: pi }); } }, ic('x', 16))),
          h('p', { class: 'small muted' }, [b ? `${b.label}: ${b.days === 0 ? 'today!' : 'in ' + plural(b.days, 'day')} (${DFMT_S.format(b.n)})` : 'Tip: add their birthday in Birthdays & dates with the same name', has(p.budget) ? `Budget ${gbp0(num(p.budget))} · bought ${gbp0(spent)}` : ''].filter(Boolean).join(' · ')),
          h('div', { class: 'list-out' }, p.ideas.map((i, ii) => h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 't', style: i.status === 'given' ? 'text-decoration:line-through;opacity:.6' : null }, i.url ? h('a', { href: i.url, target: '_blank', rel: 'noopener' }, i.t) : i.t), has(i.price) ? h('div', { class: 's' }, gbp(num(i.price))) : null),
            h('button', { class: 'pill' + (i.status === 'bought' ? ' good' : i.status === 'given' ? '' : ' warn'), type: 'button', style: 'border:0;cursor:pointer', onclick: () => { i.status = { idea: 'bought', bought: 'given', given: 'idea' }[i.status]; save(); draw(); } }, i.status),
            h('button', { class: 'icon-btn del', type: 'button', style: 'margin:0', 'aria-label': 'Delete idea', onclick: () => { p.ideas.splice(ii, 1); save(); draw(); undoable('Idea deleted', () => { p.ideas.splice(ii, 0, i); save(); draw(); }, { item: i, arr: p.ideas, idx: ii }); } }, ic('x', 16))))),
          h('div', { class: 'grid g3', style: 'margin-top:8px' }, field('Idea', tIn), nf('£', ni, 'price', null), tf('Link', ni, 'url', null, { type: 'url', ph: 'https://' })), h('div', { class: 'btn-row' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: addI }, '+ Add idea'))));
      });
      if (st.people.length) box.append(note('Tap a status to move it on: idea → bought → given.'));
    }
    root.append(box); draw();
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
        body.append(card('Options (one per line)', ta, h('div', { class: 'grid', style: 'margin-top:10px' }, nf('Teams / groups', st, 'teams', () => save(), { stepper: true, min: 1 })), h('div', { class: 'btn-row' },
          h('button', { class: 'btn', type: 'button', onclick: () => { const it = items(); if (!it.length) return; clear(res).append(big(it[rnd(it.length)], `from ${plural(it.length, 'option')}`)); } }, 'Pick one'),
          h('button', { class: 'btn soft', type: 'button', onclick: () => { const it = items().slice(); for (let i = it.length - 1; i > 0; i--) { const j = rnd(i + 1); [it[i], it[j]] = [it[j], it[i]]; } const k = Math.max(1, Math.round(num(st.teams))); const g = Array.from({ length: k }, () => []); it.forEach((x, i) => g[i % k].push(x));
            clear(res).append(card('Teams', h('div', { class: 'list-out' }, g.map((t, i) => h('div', { class: 'item', style: 'display:block' }, h('div', { class: 't' }, 'Team ' + (i + 1)), h('div', { class: 's' }, t.join(', ')))))), shareRow(() => g.map((t, i) => `Team ${i + 1}: ${t.join(', ')}`).join('\n'), 'Teams')); } }, 'Make teams'),
          h('button', { class: 'btn ghost', type: 'button', onclick: () => { const it = items().slice(); for (let i = it.length - 1; i > 0; i--) { const j = rnd(i + 1); [it[i], it[j]] = [it[j], it[i]]; } clear(res).append(card('Shuffled order', h('ol', null, it.map(x => h('li', null, x))))); } }, 'Shuffle'))));
      } else if (st.tab === 'dice') {
        body.append(card(null, h('div', { class: 'grid g3' }, nf('Dice', st, 'dice', () => save(), { stepper: true, min: 1, max: 50 }), sf('Sides', st, 'sides', ['4', '6', '8', '10', '12', '20', '100'], () => save())),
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
