/* ================= MONEY (part 2) ================= */
const monthKey = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
const monthLabel = k => { const [y, m] = k.split('-').map(Number); return new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(new Date(y, m - 1, 1)); };
const shiftMonth = (k, n) => { const [y, m] = k.split('-').map(Number); return monthKey(new Date(y, m - 1 + n, 1)); };

/* ---------- Spending tracker (budgets, CSV import, rules) ---------- */
const SPEND_CATS = [['Groceries', '200'], ['Eating out', '80'], ['Transport', '100'], ['Shopping', '80'], ['Fun', '60'], ['Health', '30'], ['Bills', ''], ['Other', '50']].map(([name, budget]) => ({ name, budget }));
const SPEND_RULES = `tesco, sainsbury, aldi, lidl, asda, morrisons, co-op, waitrose, iceland, m&s food = Groceries
deliveroo, just eat, uber eats, mcdonald, kfc, nando, greggs, costa, starbucks, pret, domino, pizza, subway, wetherspoon = Eating out
shell, bp, esso, texaco, uber, trainline, gwr, swr, national rail, stagecoach, morebus, parking, tfl, petrol = Transport
amazon, ebay, argos, asos, primark, currys, ikea, b&q, screwfix, h&m, zara = Shopping
netflix, spotify, disney, prime video, xbox, playstation, steam, cinema, odeon, vue, ticketmaster = Fun
boots, superdrug, pharmacy, dentist, gym, puregym = Health
council tax, octopus, british gas, edf, ee, vodafone, o2, three, virgin media, bt, sky, tv licence, water = Bills`;
CALC.categorise = function (desc, rules) {
  const d = ' ' + String(desc || '').toLowerCase() + ' ';
  for (const line of String(rules || '').split('\n')) {
    const m = line.split('='); if (m.length < 2) continue; const cat = m[1].trim();
    for (const kw of m[0].split(',')) {
      const k = kw.trim().toLowerCase(); if (!k) continue;
      const re = new RegExp('(^|[^a-z0-9])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (k.length <= 3 ? '($|[^a-z0-9])' : ''));
      if (re.test(d)) return cat;
    }
  }
  return 'Other';
};
CALC.parseCSV = function (text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',' || c === ';' && !text.includes(',')) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
};
CALC.parseDate = function (s) {
  s = String(s || '').trim(); let m;
  const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) return new Date(+m[1], +m[2] - 1, +m[3]);
  if ((m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/.exec(s))) { let y = +m[3]; if (y < 100) y += 2000; return new Date(y, +m[2] - 1, +m[1]); }
  if ((m = /^(\d{1,2})[\s\-]([A-Za-z]{3})[A-Za-z]*[\s\-,]+(\d{2,4})/.exec(s))) { let y = +m[3]; if (y < 100) y += 2000; const mo = MON[m[2].toLowerCase()]; if (mo != null) return new Date(y, mo, +m[1]); }
  return null;
};
CALC.importBank = function (text, { positiveSpend = false, rules = SPEND_RULES } = {}) {
  const rows = CALC.parseCSV(text); if (!rows.length) return { items: [], error: 'No rows found' };
  let hi = rows.findIndex(r => r.some(c => /date/i.test(c)));
  let head = hi >= 0 ? rows[hi].map(c => c.trim().toLowerCase()) : null;
  const data = rows.slice(hi >= 0 ? hi + 1 : 0);
  const col = re => head ? head.findIndex(c => re.test(c)) : -1;
  let iDate = col(/date/), iDesc = col(/desc|narrative|details|merchant|payee|name|reference|memo|transaction/), iAmt = col(/^amount|^value|amount \(|^net/), iOut = col(/debit|paid out|money out|^out|withdraw/), iIn = col(/credit|paid in|money in|^in$|deposit/);
  if (iDate < 0) { const f = data[0] || []; iDate = f.findIndex(c => CALC.parseDate(c)); iAmt = f.findIndex((c, i) => i !== iDate && /^-?£?\d[\d,]*\.\d\d$/.test(c.trim())); iDesc = f.findIndex((c, i) => i !== iDate && i !== iAmt && /[a-z]/i.test(c)); }
  if (iDate < 0 || (iAmt < 0 && iOut < 0)) return { items: [], error: 'Could not find date and amount columns. Export as CSV with a header row.' };
  const items = [];
  for (const r of data) {
    const d = CALC.parseDate(r[iDate]); if (!d) continue;
    let spend = 0;
    if (iOut >= 0 && has(r[iOut])) spend = Math.abs(num(r[iOut]));
    else if (iAmt >= 0 && has(r[iAmt])) { const a = num(r[iAmt]); spend = positiveSpend ? (a > 0 ? a : 0) : (a < 0 ? -a : 0); }
    if (!(spend > 0)) continue;
    const desc = (iDesc >= 0 ? r[iDesc] : '').trim();
    items.push({ date: isoOf(d), amount: spend.toFixed(2), note: desc, cat: CALC.categorise(desc, rules) });
  }
  return { items, error: items.length ? '' : 'No spending rows found – try ticking "spending shows as positive".' };
};
CALC.monthSpend = (entries, key) => entries.filter(e => String(e.date).slice(0, 7) === key).reduce((a, e) => a + num(e.amount), 0);

tool({
  id: 'spending', name: 'Spending tracker', group: 'Money', icon: '💳',
  desc: 'Log spending in seconds, set budgets per category, import bank statements (CSV) and see monthly charts.',
  render(root) {
    const [st, save] = persisted('spending', { cats: clone(SPEND_CATS), entries: [], rules: SPEND_RULES, tab: 'month', month: monthKey(new Date()), pos: false });
    if (!st.month) st.month = monthKey(new Date());
    const body = h('div'); const changed = () => { save(); };
    const catNames = () => st.cats.map(c => c.name).concat(st.cats.some(c => c.name === 'Other') ? [] : ['Other']);
    function monthView() {
      const k = st.month; const list = st.entries.filter(e => String(e.date).slice(0, 7) === k).sort((a, b) => String(b.date).localeCompare(a.date));
      const spent = list.reduce((a, e) => a + num(e.amount), 0); const budget = st.cats.reduce((a, c) => a + num(c.budget), 0);
      const byCat = {}; list.forEach(e => byCat[e.cat || 'Other'] = (byCat[e.cat || 'Other'] || 0) + num(e.amount));
      const nav = h('div', { class: 'month-nav' }, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Previous month', onclick: () => { st.month = shiftMonth(k, -1); save(); draw(); } }, '‹'),
        h('b', null, MFMT.format(new Date(+k.slice(0, 4), +k.slice(5) - 1, 1))), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Next month', onclick: () => { st.month = shiftMonth(k, 1); save(); draw(); } }, '›'));
      const a = { amount: '', cat: catNames()[0], note: '', date: k === monthKey(new Date()) ? todayISO() : k + '-01' };
      const addForm = card('Add spending', h('div', { class: 'grid g3' }, nf('Amount £', a, 'amount', null, { ph: '0.00' }), sf('Category', a, 'cat', catNames(), null), tf('Note', a, 'note', null), tf('Date', a, 'date', null, { type: 'date' })),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: () => { if (!(num(a.amount) > 0)) return toast('Enter an amount'); st.entries.push({ id: uid(), date: a.date || todayISO(), amount: a.amount, cat: a.cat, note: a.note }); save(); draw(); toast('Added'); } }, 'Add')));
      const months = Array.from({ length: 6 }, (_, i) => shiftMonth(k, i - 5));
      const chart = barChart(months.map(m => ({ label: monthLabel(m), value: CALC.monthSpend(st.entries, m), dim: m !== k })), { line: budget || undefined });
      const catRows = st.cats.filter(c => byCat[c.name] || num(c.budget)).map(c => { const v = byCat[c.name] || 0, b = num(c.budget); return h('div', null, h('div', { style: 'display:flex;justify-content:space-between;font-size:14px;gap:8px' }, h('span', null, c.name), h('b', { class: 'num ' + (b && v > b ? 'bad' : '') }, gbp0(v) + (b ? ' / ' + gbp0(b) : ''))), bar(b ? v / b : v / (spent || 1))); });
      Object.keys(byCat).filter(n => !st.cats.some(c => c.name === n)).forEach(n => catRows.push(h('div', null, h('div', { style: 'display:flex;justify-content:space-between;font-size:14px' }, h('span', null, n), h('b', { class: 'num' }, gbp0(byCat[n]))), bar(byCat[n] / (spent || 1)))));
      const listEl = h('div', { class: 'list-out' });
      if (!list.length) listEl.append(h('p', { class: 'muted small' }, 'Nothing logged this month.'));
      list.forEach(e => {
        const opts = catNames(); if (e.cat && !opts.includes(e.cat)) opts.push(e.cat); const s = sel(e, 'cat', opts, () => { save(); draw(); }); s.className = 'mini-sel';
        listEl.append(h('div', { class: 'item', style: 'padding:8px 10px' }, h('div', { class: 'grow' }, h('div', { class: 't' }, e.note || e.cat), h('div', { class: 's' }, DFMT_S.format(parseISO(e.date) || new Date()), ' · ', s)), h('div', { class: 'r' }, gbp(num(e.amount))),
          h('button', { class: 'icon-btn del', type: 'button', style: 'margin:0', 'aria-label': 'Delete', onclick: () => { const i = st.entries.indexOf(e); st.entries.splice(i, 1); save(); draw(); undoable('Deleted', () => { st.entries.splice(i, 0, e); save(); draw(); }); } }, '✕')));
      });
      return [nav, card(null, stats(stat('Spent', gbp(spent), 'hero'), budget ? stat('Budget', gbp(budget)) : null, budget ? stat('Left', h('span', { class: budget - spent < 0 ? 'bad' : 'good' }, gbp(budget - spent))) : null), h('div', { style: 'margin-top:12px' }, chart),
        budget ? note('Dashed line = monthly budget.') : null), addForm, catRows.length ? card('By category', h('div', { class: 'list-out' }, catRows)) : null, card(`Transactions (${list.length})`, listEl)];
    }
    function importView() {
      const out2 = h('div'); let parsed = null;
      const fileIn = h('input', { type: 'file', accept: '.csv,text/csv,text/plain' });
      const run = text => {
        parsed = CALC.importBank(text, { positiveSpend: st.pos, rules: st.rules }); clear(out2);
        if (parsed.error) { out2.append(h('p', { class: 'err' }, parsed.error)); return; }
        const keyOf = e => `${e.date}|${num(e.amount).toFixed(2)}|${String(e.note).toLowerCase()}`;
        const existing = new Set(st.entries.map(keyOf)); const fresh = parsed.items.filter(e => !existing.has(keyOf(e)));
        const tot = fresh.reduce((a, e) => a + num(e.amount), 0); const cats = {}; fresh.forEach(e => cats[e.cat] = (cats[e.cat] || 0) + num(e.amount));
        out2.append(stats(stat('New transactions', String(fresh.length), 'hero'), stat('Total', gbp(tot)), stat('Skipped (already in)', String(parsed.items.length - fresh.length))),
          h('div', { style: 'margin-top:10px' }, table(['Category', 'Amount'], Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([c, v]) => [c, gbp(v)]))),
          h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', disabled: !fresh.length, onclick: () => { fresh.forEach(e => st.entries.push({ id: uid(), ...e })); save(); toast(`Imported ${fresh.length}`); st.tab = 'month'; if (fresh[0]) st.month = fresh[0].date.slice(0, 7); save(); route(); } }, `Import ${fresh.length}`)));
      };
      fileIn.addEventListener('change', () => { const f = fileIn.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => run(String(r.result)); r.readAsText(f); });
      const ta = h('textarea', { placeholder: 'Or paste CSV text here', style: 'min-height:90px' });
      return [card('Import a bank statement', h('p', { class: 'small' }, 'In your banking app or website, export transactions as CSV, then choose the file here. Only money going out is imported. Each line is sorted into a category by keyword – you can change any of them afterwards.'),
        fileIn, h('div', { style: 'height:8px' }), ta, h('div', { class: 'btn-row' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: () => ta.value.trim() && run(ta.value) }, 'Read pasted text')),
        h('div', { style: 'margin-top:8px' }, cf('My bank shows spending as positive numbers', st, 'pos', changed)), h('div', { style: 'height:10px' }), out2)];
    }
    function setupView() {
      const rules = h('textarea', { style: 'min-height:160px;font-size:14px' }); rules.value = st.rules;
      rules.addEventListener('input', () => { st.rules = rules.value; save(); });
      return [card('Categories & monthly budgets', listEditor({ rows: st.cats, onChange: changed, addLabel: 'Add category', make: () => ({ name: '', budget: '' }), fields: [{ key: 'name', label: 'Category' }, { key: 'budget', label: 'Budget £/month', type: 'num', ph: 'none' }] })),
        card('Auto-categorise rules', h('p', { class: 'small muted' }, 'One line per category: keywords separated by commas, then = Category. Used for imports.'), rules,
          h('div', { class: 'btn-row' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { let n = 0; st.entries.forEach(e => { if (e.note) { const c = CALC.categorise(e.note, st.rules); if (c !== 'Other' && c !== e.cat) { e.cat = c; n++; } } }); save(); toast(`Re-sorted ${n}`); } }, 'Re-apply rules to all'),
            h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { rules.value = st.rules = SPEND_RULES; save(); } }, 'Reset rules')))];
    }
    function draw() { clear(body).append(...(st.tab === 'import' ? importView() : st.tab === 'setup' ? setupView() : monthView()).filter(Boolean)); }
    root.append(seg([['month', 'Month'], ['import', 'Import CSV'], ['setup', 'Budgets & rules']], st.tab, v => { st.tab = v; save(); draw(); }), body);
    draw();
  }
});

/* ---------- Budget planner ---------- */
tool({
  id: 'budget', name: 'Budget planner', group: 'Money', icon: '🥧',
  desc: 'Split your income into needs, wants and savings (50/30/20 or your own) and compare with what you actually spend.',
  render(root) {
    const [st, save] = persisted('budget', { income: '', needs: '50', wants: '30', savings: '20' });
    const res = out(), form = h('div'); const changed = () => { save(); update(); };
    function drawForm() {
      clear(form).append(grid(nf('Monthly take-home (£)', st, 'income', changed)),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { const p = Store.get('pay', null); if (!p) return toast('Fill in Take-home pay first'); st.income = (CALC.takeHome(p).net / 12).toFixed(0); save(); drawForm(); update(); } }, 'Use Take-home pay tool'),
          ...[['50', '30', '20'], ['60', '20', '20'], ['70', '20', '10']].map(([n, w, s]) => h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { Object.assign(st, { needs: n, wants: w, savings: s }); save(); drawForm(); update(); } }, `${n}/${w}/${s}`))),
        h('div', { class: 'grid g3', style: 'margin-top:10px' }, nf('Needs %', st, 'needs', changed), nf('Wants %', st, 'wants', changed), nf('Savings %', st, 'savings', changed)));
    }
    function update() {
      clear(res); const inc = num(st.income); if (!inc) return;
      const tot = num(st.needs) + num(st.wants) + num(st.savings);
      const bills = Store.get('bills', null), subs = Store.get('subs', null), sp = Store.get('spending', null), sv = Store.get('savings', null);
      const billsM = bills ? (bills.bills || []).reduce((a, b) => a + CALC.perMonth(b.amount, b.freq), 0) : null;
      const subsM = subs ? (subs.subs || []).reduce((a, s) => a + num(s.cost) * (CYCLES.find(c => c[0] === s.cycle) || CYCLES[1])[2] / 12, 0) : 0;
      const spendM = sp ? CALC.monthSpend(sp.entries || [], monthKey(new Date())) : null;
      const rows = [['Needs', 'Rent, bills, groceries, transport', num(st.needs), billsM], ['Wants', 'Eating out, fun, subscriptions, shopping', num(st.wants), spendM != null || subsM ? (spendM || 0) + subsM : null], ['Savings', 'Savings, investments, extra debt payments', num(st.savings), sv && has(sv.monthly) ? num(sv.monthly) : null]];
      res.appendChild(card('Your plan', tot !== 100 ? h('p', { class: 'warn small' }, `Your percentages add up to ${fmt(tot)}% – aim for 100%.`) : null,
        h('div', { class: 'list-out' }, rows.map(([k, d, p, actual]) => { const target = inc * p / 100; return h('div', { class: 'item', style: 'display:block' },
          h('div', { style: 'display:flex;justify-content:space-between' }, h('span', { class: 't' }, `${k} · ${fmt(p)}%`), h('b', { class: 'num' }, gbp0(target) + '/mo')), h('div', { class: 's' }, d),
          actual != null ? h('div', null, bar(actual / target), h('div', { class: 'tiny ' + (k !== 'Savings' && actual > target ? 'bad' : 'muted') }, `Actual so far: ${gbp0(actual)}${k === 'Needs' ? ' (Monthly bills tool)' : k === 'Wants' ? ' (this month’s spending + subscriptions)' : ' (Savings goal monthly amount)'}`)) : null); })),
        note('50/30/20 is a rule of thumb, not a rule. Actual figures come from your other tools where filled in.')));
    }
    drawForm(); root.append(card('Income & split', form), res); update();
  }
});

/* ---------- Net worth ---------- */
CALC.netWorth = items => { let assets = 0, debts = 0; for (const i of items) { const v = num(i.value); if (i.kind === 'debt') debts += Math.abs(v); else assets += v; } return { assets, debts, net: assets - debts }; };
tool({
  id: 'networth', name: 'Net worth', group: 'Money', icon: '📈',
  desc: 'Everything you own minus everything you owe, tracked month by month.',
  render(root) {
    const [st, save] = persisted('networth', { items: [{ name: 'Current account', value: '', kind: 'asset' }, { name: 'Savings', value: '', kind: 'asset' }, { name: 'Credit card', value: '', kind: 'debt' }], loan: false });
    const res = out(); const changed = () => { save(); recordHistory(); update(); };
    function update() {
      clear(res); const items = st.items.slice();
      if (st.loan) { const l = Store.get('loan', null); if (l) items.push({ name: 'Student loan', value: l.balance, kind: 'debt' }); }
      const r = CALC.netWorth(items);
      const hist = Store.get('history', {}); const ks = Object.keys(hist).filter(k => hist[k].networth != null).sort().slice(-24);
      res.appendChild(card('Net worth', stats(stat('Net worth', h('span', { class: r.net < 0 ? 'bad' : '' }, gbp0(r.net)), 'hero'), stat('Assets', gbp0(r.assets)), stat('Debts', gbp0(r.debts))),
        ks.length > 1 ? h('div', { style: 'margin-top:12px' }, lineChart(ks.map(k => Math.max(0, hist[k].networth)), { labelEvery: Math.max(1, Math.ceil(ks.length / 6)), xLabel: i => monthLabel(ks[i]) })) : note('A snapshot is saved each month you open the app, so a chart builds up over time.')));
    }
    root.append(card('Assets and debts', listEditor({ rows: st.items, onChange: changed, addLabel: 'Add', make: () => ({ name: '', value: '', kind: 'asset' }),
      fields: [{ key: 'name', label: 'Name', ph: 'e.g. ISA' }, { key: 'value', label: 'Value £', type: 'num' }, { key: 'kind', label: 'Type', type: 'select', options: [['asset', 'Asset (own)'], ['debt', 'Debt (owe)']] }] }),
      h('div', { style: 'margin-top:10px' }, cf('Include student loan balance (from Student loan tool)', st, 'loan', changed)),
      note('Many people leave the student loan out, because repayments depend on income and it is written off eventually.')), res);
    update();
  }
});

/* ---------- Debt payoff ---------- */
CALC.debtPlan = function (debts, extra, strategy) {
  const ds = debts.filter(d => num(d.balance) > 0).map(d => ({ name: d.name || 'Debt', bal: num(d.balance), r: num(d.apr) / 100 / 12, min: num(d.min), paidOff: null, interest: 0 }));
  if (!ds.length) return null;
  const budget = ds.reduce((a, d) => a + d.min, 0) + Math.max(0, num(extra));
  let m = 0, interest = 0; const series = [ds.reduce((a, d) => a + d.bal, 0)];
  while (ds.some(d => d.bal > 0.005) && m < 600) {
    m++;
    for (const d of ds) if (d.bal > 0) { const i = d.bal * d.r; d.bal += i; d.interest += i; interest += i; }
    let pot = budget;
    for (const d of ds) if (d.bal > 0) { const p = Math.min(d.min, d.bal, pot); d.bal -= p; pot -= p; }
    const order = ds.filter(d => d.bal > 0.005).sort(strategy === 'snowball' ? (a, b) => a.bal - b.bal : (a, b) => b.r - a.r || a.bal - b.bal);
    for (const d of order) { if (pot <= 0) break; const p = Math.min(pot, d.bal); d.bal -= p; pot -= p; }
    for (const d of ds) if (d.bal <= 0.005 && d.paidOff == null) { d.bal = 0; d.paidOff = m; }
    series.push(ds.reduce((a, d) => a + Math.max(0, d.bal), 0));
    if (m > 2 && series[m] >= series[m - 1] - 0.001 && series[m] > 0.01) return { never: true, budget, debts: ds };
  }
  return { months: m, interest, budget, debts: ds, series, never: m >= 600 };
};
tool({
  id: 'debt', name: 'Debt payoff planner', group: 'Money', icon: '🧯',
  desc: 'Pay off cards and loans faster: avalanche vs snowball, debt-free date and interest saved.',
  render(root) {
    const [st, save] = persisted('debt', { debts: [{ name: 'Credit card', balance: '1200', apr: '24.9', min: '40' }, { name: 'Overdraft', balance: '500', apr: '39.9', min: '20' }], extra: '100', strategy: 'avalanche' });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res);
      const a = CALC.debtPlan(st.debts, st.extra, 'avalanche'), s = CALC.debtPlan(st.debts, st.extra, 'snowball'), base = CALC.debtPlan(st.debts, 0, st.strategy);
      if (!a) return;
      const r = st.strategy === 'snowball' ? s : a;
      if (r.never) { res.appendChild(card(null, h('p', { class: 'err' }, 'These payments do not cover the interest, so the debt never clears. Increase the minimums or the extra amount.'))); return; }
      const when = m => MFMT.format(addMonths(new Date(new Date().getFullYear(), new Date().getMonth(), 1), m));
      res.appendChild(card('Your plan', stats(stat('Debt-free', when(r.months), 'hero'), stat('Time', `${Math.floor(r.months / 12)}y ${r.months % 12}m`), stat('Interest paid', gbp0(r.interest)), stat('Paying each month', gbp0(r.budget)),
        base && !base.never && num(st.extra) > 0 ? stat('Saved vs minimums only', h('span', { class: 'good' }, gbp0(base.interest - r.interest) + ' · ' + plural(base.months - r.months, 'month'))) : null),
        h('div', { style: 'margin-top:12px' }, lineChart(r.series.filter((_, i) => i % Math.max(1, Math.ceil(r.series.length / 60)) === 0), { labelEvery: 10, xLabel: i => '' })),
        h('div', { style: 'margin-top:8px' }, table(['Debt', 'Cleared', 'Interest'], r.debts.slice().sort((x, y) => x.paidOff - y.paidOff).map(d => [d.name, when(d.paidOff), gbp0(d.interest)]))),
        note(`Avalanche (highest APR first): ${gbp0(a.interest)} interest, ${a.months} months. Snowball (smallest balance first): ${gbp0(s.interest)} interest, ${s.months} months. Avalanche always costs least; snowball gives quicker wins.`)));
    }
    root.append(card('Debts', listEditor({ rows: st.debts, onChange: changed, addLabel: 'Add debt', make: () => ({ name: '', balance: '', apr: '', min: '' }),
      fields: [{ key: 'name', label: 'Name' }, { key: 'balance', label: 'Balance £', type: 'num' }, { key: 'apr', label: 'APR %', type: 'num' }, { key: 'min', label: 'Min payment £', type: 'num' }] })),
      card('Strategy', grid(nf('Extra each month (£)', st, 'extra', changed), sf('Pay off first', st, 'strategy', [['avalanche', 'Avalanche – highest APR'], ['snowball', 'Snowball – smallest balance']], changed))), res);
    update();
  }
});

/* ---------- Compound growth / ISA ---------- */
CALC.growth = function ({ initial, monthly, rate, years, step = 0, fees = 0, inflation = 0 }) {
  const r = Math.pow(1 + (num(rate) - num(fees)) / 100, 1 / 12) - 1; let b = num(initial), m = num(monthly), contrib = num(initial); const rows = [];
  for (let y = 1; y <= Math.round(num(years)); y++) {
    for (let k = 0; k < 12; k++) { b = b * (1 + r) + m; contrib += m; }
    rows.push({ year: y, balance: b, contrib, real: b / Math.pow(1 + num(inflation) / 100, y) });
    m *= 1 + num(step) / 100;
  }
  return { final: b, contrib, growth: b - contrib, real: rows.length ? rows[rows.length - 1].real : b, rows };
};
tool({
  id: 'growth', name: 'ISA & compound growth', group: 'Money', icon: '🌱',
  desc: 'How savings and investments grow with regular contributions, after fees and inflation.',
  render(root) {
    const [st, save] = persisted('growth', { initial: '1000', monthly: '200', rate: '6', years: '20', step: '0', fees: '0.3', inflation: '2.5' });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res); const r = CALC.growth(st); if (!r.rows.length) return;
      res.appendChild(card('After ' + plural(r.rows.length, 'year'), stats(stat('Final value', gbp0(r.final), 'hero'), stat('In today’s money', gbp0(r.real)), stat('You put in', gbp0(r.contrib)), stat('Growth', h('span', { class: 'good' }, gbp0(r.growth)))),
        h('div', { style: 'margin-top:12px' }, lineChart([num(st.initial), ...r.rows.map(x => x.balance)], { labelEvery: Math.max(1, Math.ceil(r.rows.length / 6)), xLabel: i => 'Y' + i })),
        num(st.monthly) * 12 > 20000 ? note(h('span', { class: 'warn' }, 'That is more than the £20,000 a year ISA allowance (2026/27).')) : note('ISA allowance: £20,000 per tax year (2026/27). Growth is not guaranteed – investments can fall as well as rise.')));
    }
    root.append(card('Inputs', grid(nf('Starting amount (£)', st, 'initial', changed), nf('Monthly contribution (£)', st, 'monthly', changed), nf('Growth rate (% a year)', st, 'rate', changed, { hint: 'Cash ISA ≈ its AER; shares long-run often 5–7% before inflation' }),
      nf('Years', st, 'years', changed), nf('Raise contributions each year (%)', st, 'step', changed), nf('Fees (% a year)', st, 'fees', changed), nf('Inflation (% a year)', st, 'inflation', changed))), res);
    update();
  }
});

/* ---------- Pension projection ---------- */
CALC.pension = function ({ age, retire, pot, salary, emp, er, payRise, growth, inflation }) {
  const yrs = Math.max(0, Math.round(num(retire) - num(age))); let p = num(pot), s = num(salary);
  const r = Math.pow(1 + num(growth) / 100, 1 / 12) - 1; let contrib = 0;
  for (let y = 0; y < yrs; y++) { const m = s * (num(emp) + num(er)) / 100 / 12; for (let k = 0; k < 12; k++) { p = p * (1 + r) + m; contrib += m; } s *= 1 + num(payRise) / 100; }
  const real = p / Math.pow(1 + num(inflation) / 100, yrs);
  return { yrs, pot: p, real, contrib, lump: real * 0.25, income: real * 0.75 * 0.04 };
};
tool({
  id: 'pension', name: 'Pension projection', group: 'Money', icon: '🏖️',
  desc: 'Project your workplace pension pot at retirement, in today’s money, with a rough income.',
  render(root) {
    const [st, save] = persisted('pension', { age: '', retire: '67', pot: '0', salary: '30000', emp: '5', er: '3', payRise: '2.5', growth: '5', inflation: '2.5' });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res); if (!has(st.age)) { res.appendChild(card(null, h('p', { class: 'muted' }, 'Enter your age to see a projection.'))); return; }
      const r = CALC.pension(st);
      res.appendChild(card(`At ${fmt(num(st.retire))} (${plural(r.yrs, 'year')} away)`, stats(stat('Pot in today’s money', gbp0(r.real), 'hero'), stat('Pot (future £)', gbp0(r.pot)), stat('Tax-free lump sum (25%)', gbp0(r.lump)), stat('Income from the rest (4% a year)', gbp0(r.income) + '/yr')),
        note('Contributions are on your whole salary. Many schemes only use "qualifying earnings", so check your payslip. The State Pension comes on top. This is an illustration, not advice.')));
    }
    root.append(card('You', grid(nf('Age now', st, 'age', changed), nf('Retirement age', st, 'retire', changed), nf('Current pot (£)', st, 'pot', changed), nf('Salary (£)', st, 'salary', changed),
      nf('Your contribution (%)', st, 'emp', changed), nf('Employer contribution (%)', st, 'er', changed), nf('Pay rise each year (%)', st, 'payRise', changed), nf('Investment growth (% a year)', st, 'growth', changed), nf('Inflation (%)', st, 'inflation', changed))), res);
    update();
  }
});

/* ---------- Mileage & expenses ---------- */
const MILE_RATES = { car: ['Car / van', 55, 25], motorbike: ['Motorbike', 24, 24], bike: ['Bicycle', 20, 20] };
function taxYearOf(d) { const y = d.getMonth() > 3 || (d.getMonth() === 3 && d.getDate() >= 6) ? d.getFullYear() : d.getFullYear() - 1; return y; }
CALC.mileage = function (trips, rates, ty) {
  let carMiles = 0, approved = 0, miles = 0; const R = rates || MILE_RATES;
  const list = trips.filter(t => { const d = parseISO(t.date); return d && (ty == null || taxYearOf(d) === ty); }).sort((a, b) => String(a.date).localeCompare(b.date));
  for (const t of list) {
    const mi = num(t.miles) * (t.ret ? 2 : 1); miles += mi; const r = R[t.vehicle] || R.car;
    if ((t.vehicle || 'car') === 'car') { const first = Math.max(0, Math.min(mi, 10000 - carMiles)); approved += first * r[1] / 100 + (mi - first) * r[2] / 100; carMiles += mi; }
    else approved += mi * r[1] / 100;
  }
  return { miles, approved, trips: list.length };
};
tool({
  id: 'mileage', name: 'Mileage & expenses', group: 'Money', icon: '🚗',
  desc: 'Log business trips and costs, and work out the HMRC approved mileage amount for the tax year.',
  render(root) {
    const [st, save] = persisted('mileage', { trips: [], costs: [], paidRate: '', ty: String(taxYearOf(new Date())) });
    const res = out(); const changed = () => { save(); update(); };
    const tyName = y => `${y}/${String(y + 1).slice(2)}`;
    function update() {
      clear(res); const ty = num(st.ty); const r = CALC.mileage(st.trips, MILE_RATES, ty);
      const costs = st.costs.filter(c => { const d = parseISO(c.date); return d && taxYearOf(d) === ty; }).reduce((a, c) => a + num(c.amount), 0);
      const paid = has(st.paidRate) ? r.miles * num(st.paidRate) / 100 : null;
      const items = [stat('Approved mileage amount', gbp(r.approved), 'hero'), stat('Business miles', fmt(r.miles, 1)), stat('Other expenses', gbp(costs)), stat('Total to claim', gbp(r.approved + costs))];
      if (paid != null) items.push(stat(paid >= r.approved ? 'Taxable excess paid by employer' : 'Tax relief you can claim on', h('span', { class: paid > r.approved ? 'bad' : 'good' }, gbp(Math.abs(r.approved - paid)))));
      const text = () => `Mileage & expenses ${tyName(ty)}\n${r.trips} trips, ${fmt(r.miles, 1)} business miles\nApproved mileage: ${gbp(r.approved)}\nOther expenses: ${gbp(costs)}\nTotal: ${gbp(r.approved + costs)}\n\n` + st.trips.filter(t => parseISO(t.date) && taxYearOf(parseISO(t.date)) === ty).map(t => `${t.date}  ${t.desc || ''}  ${fmt(num(t.miles) * (t.ret ? 2 : 1), 1)} mi`).join('\n');
      res.appendChild(card(`Tax year ${tyName(ty)}`, stats(...items), note('2026/27 approved rates: cars and vans 55p a mile for the first 10,000 business miles, then 25p; motorbikes 24p; bicycles 20p. Commuting to your normal workplace does not count.'), shareRow(text, 'Mileage claim')));
    }
    const years = Array.from({ length: 4 }, (_, i) => taxYearOf(new Date()) - i).map(y => [String(y), tyName(y)]);
    root.append(card('Settings', grid(sf('Tax year', st, 'ty', years, changed), nf('Employer pays (p per mile, optional)', st, 'paidRate', changed))),
      card('Trips', listEditor({ rows: st.trips, onChange: changed, addLabel: 'Add trip', empty: 'Add each business journey.', make: () => ({ date: todayISO(), desc: '', miles: '', vehicle: 'car', ret: false }),
        fields: [{ key: 'date', label: 'Date', type: 'date' }, { key: 'desc', label: 'Where / why', ph: 'e.g. Supplier visit' }, { key: 'miles', label: 'Miles', type: 'num' }, { key: 'vehicle', label: 'Vehicle', type: 'select', options: Object.entries(MILE_RATES).map(([k, v]) => [k, v[0]]) }, { key: 'ret', label: 'Return', type: 'check' }] })),
      card('Other expenses', listEditor({ rows: st.costs, onChange: changed, addLabel: 'Add expense', make: () => ({ date: todayISO(), desc: '', amount: '' }), fields: [{ key: 'date', label: 'Date', type: 'date' }, { key: 'desc', label: 'What', ph: 'Parking, train, hotel…' }, { key: 'amount', label: '£', type: 'num' }] })), res);
    update();
  }
});

/* ---------- VAT ---------- */
tool({
  id: 'vat', name: 'VAT calculator', group: 'Money', icon: '🧮',
  desc: 'Add or remove UK VAT at 20%, 5% or any rate.',
  render(root) {
    const [st, save] = persisted('vat', { amount: '100', rate: '20', mode: 'add' });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res); const a = num(st.amount), r = num(st.rate) / 100;
      const net = st.mode === 'add' ? a : a / (1 + r), gross = st.mode === 'add' ? a * (1 + r) : a;
      res.appendChild(card(null, stats(stat(st.mode === 'add' ? 'Price with VAT' : 'Price without VAT', gbp(st.mode === 'add' ? gross : net), 'hero'), stat('VAT', gbp(gross - net)), stat('Net', gbp(net)), stat('Gross', gbp(gross)))));
    }
    root.append(card(null, seg([['add', 'Add VAT'], ['remove', 'Remove VAT']], st.mode, v => { st.mode = v; changed(); }),
      grid(nf(st.mode === 'add' ? 'Amount without VAT (£)' : 'Amount', st, 'amount', changed), sf('Rate', st, 'rate', [['20', 'Standard 20%'], ['5', 'Reduced 5%'], ['0', 'Zero 0%'], ['17.5', '17.5%'], ['15', '15%']], changed))), res);
    update();
  }
});

/* ---------- Hourly ↔ salary ---------- */
tool({
  id: 'hourly', name: 'Hourly ↔ salary', group: 'Money', icon: '⏱️',
  desc: 'Convert between hourly, daily, weekly, monthly and annual pay, with take-home.',
  render(root) {
    const [st, save] = persisted('hourly', { mode: 'hourly', value: '15', hours: '37.5', weeks: '52' });
    const res = out(), form = h('div'); const changed = () => { save(); update(); };
    function drawForm() { clear(form).append(seg([['hourly', 'From hourly'], ['annual', 'From salary']], st.mode, v => { st.mode = v; drawForm(); changed(); }), grid(nf(st.mode === 'hourly' ? 'Hourly rate (£)' : 'Annual salary (£)', st, 'value', changed), nf('Hours per week', st, 'hours', changed), nf('Paid weeks per year', st, 'weeks', changed))); }
    function update() {
      clear(res); const hw = num(st.hours), wk = num(st.weeks); if (!hw || !wk) return;
      const annual = st.mode === 'hourly' ? num(st.value) * hw * wk : num(st.value); const hr = annual / (hw * wk);
      const net = CALC.takeHome({ salary: annual, plan: (Store.get('pay', {}).plan) || 'none', pensionPct: (Store.get('pay', {}).pensionPct) || 0, pensionType: (Store.get('pay', {}).pensionType) || 'netpay' }).net;
      res.appendChild(card(null, stats(stat(st.mode === 'hourly' ? 'Annual salary' : 'Hourly rate', st.mode === 'hourly' ? gbp0(annual) : gbp(hr), 'hero'), stat('Per day (÷5)', gbp(annual / wk / 5)), stat('Per week', gbp(annual / wk)), stat('Per month', gbp(annual / 12)), stat('Take-home per month', gbp(net / 12))),
        note('Take-home uses the pension and student loan settings from the Take-home pay tool. Paid holiday is included if you count 52 paid weeks.')));
    }
    drawForm(); root.append(card(null, form), res); update();
  }
});

/* ---------- Rent split by room size ---------- */
CALC.rentSplit = function ({ rent, bills, sharedPct, rooms }) {
  const rs = rooms.filter(r => num(r.size) > 0); const n = rs.length; if (!n) return [];
  const R = num(rent), common = R * num(sharedPct) / 100, rest = R - common;
  const W = rs.reduce((a, r) => a + num(r.size) * (1 + num(r.extra) / 100), 0);
  return rs.map(r => { const rentShare = common / n + rest * num(r.size) * (1 + num(r.extra) / 100) / W; return { ...r, rent: rentShare, bills: num(bills) / n, total: rentShare + num(bills) / n }; });
};
tool({
  id: 'rentsplit', name: 'Rent split', group: 'Money', icon: '🏠',
  desc: 'Split rent fairly by room size, with extras for ensuites or balconies, plus shared bills.',
  render(root) {
    const [st, save] = persisted('rentsplit', { rent: '1800', bills: '250', sharedPct: '40', rooms: [{ who: 'Room 1', size: '14', extra: '15' }, { who: 'Room 2', size: '11', extra: '0' }, { who: 'Room 3', size: '9', extra: '0' }] });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res); const r = CALC.rentSplit(st); if (!r.length) return;
      const text = () => `Rent split (${gbp(num(st.rent))} rent + ${gbp(num(st.bills))} bills)\n` + r.map(x => `${x.who}: ${gbp(x.total)} (rent ${gbp(x.rent)} + bills ${gbp(x.bills)})`).join('\n');
      res.appendChild(card('Each person pays', h('div', { class: 'list-out' }, r.map(x => h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 't' }, x.who || 'Room'), h('div', { class: 's' }, `Rent ${gbp(x.rent)} + bills ${gbp(x.bills)} · ${fmt(num(x.size))} m²`)), h('div', { class: 'r' }, gbp(x.total))))),
        note(`${fmt(num(st.sharedPct))}% of the rent pays for shared space (kitchen, lounge, bathroom) and is split equally; the rest is split by room size, boosted by each room’s extra %.`), shareRow(text, 'Rent split')));
    }
    root.append(card('House', grid(nf('Total rent per month (£)', st, 'rent', changed), nf('Shared bills per month (£)', st, 'bills', changed), nf('Shared-space share of rent (%)', st, 'sharedPct', changed))),
      card('Rooms', listEditor({ rows: st.rooms, onChange: changed, addLabel: 'Add room', make: () => ({ who: '', size: '', extra: '0' }), fields: [{ key: 'who', label: 'Person / room' }, { key: 'size', label: 'Size m²', type: 'num' }, { key: 'extra', label: 'Extra % (ensuite etc.)', type: 'num' }] })), res);
    update();
  }
});

/* ---------- Warranties & receipts ---------- */
function shrinkImage(file, max = 900, q = 0.6) {
  return new Promise((resolve, reject) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', q)); };
    img.onerror = reject; img.src = url;
  });
}
tool({
  id: 'warranty', name: 'Warranties & receipts', group: 'Money', icon: '🛡️',
  desc: 'Keep receipts and warranty dates for things you buy, with a reminder before cover ends.',
  render(root) {
    const [st, save] = persisted('warranty', { items: [] });
    const body = h('div');
    const expiry = i => { const d = parseISO(i.date); return d && num(i.months) ? addMonths(d, num(i.months)) : null; };
    function draw() {
      clear(body);
      const f = { name: '', date: todayISO(), price: '', months: '12', shop: '', photo: '' };
      const fileIn = h('input', { type: 'file', accept: 'image/*' }); fileIn.addEventListener('change', async () => { if (fileIn.files[0]) { try { f.photo = await shrinkImage(fileIn.files[0]); toast('Photo added'); } catch (e) { toast('Could not read that image'); } } });
      body.append(card('Add an item', grid(tf('Item', f, 'name', null, { ph: 'e.g. Headphones' }), tf('Bought on', f, 'date', null, { type: 'date' }), nf('Price £', f, 'price', null), nf('Warranty (months)', f, 'months', null), tf('Shop', f, 'shop', null)),
        field('Receipt photo (optional)', fileIn), h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: () => { if (!f.name.trim()) return toast('Name the item'); st.items.push({ id: uid(), ...f }); save(); draw(); } }, 'Save item'))));
      const now = new Date(); const list = st.items.slice().sort((a, b) => (expiry(a) || 0) - (expiry(b) || 0));
      if (!list.length) return;
      body.append(card(`Items (${list.length})`, h('div', { class: 'list-out' }, list.map(i => {
        const e = expiry(i); const d = e ? daysBetween(now, e) : null;
        const tag = d == null ? null : d < 0 ? pill('Expired', 'bad') : d <= 60 ? pill(plural(d, 'day') + ' left', 'warn') : pill('Until ' + DFMT_S.format(e) + ' ' + e.getFullYear(), 'good');
        return h('div', { class: 'item' }, i.photo ? h('img', { src: i.photo, alt: '', class: 'thumb', onclick: () => sheet(i.name, () => h('img', { src: i.photo, alt: 'Receipt', style: 'width:100%;border-radius:12px' })) }) : h('div', { class: 'item-ic' }, '🧾'),
          h('div', { class: 'grow' }, h('div', { class: 't' }, i.name), h('div', { class: 's' }, [i.shop, has(i.price) ? gbp(num(i.price)) : '', i.date ? 'bought ' + DFMT_S.format(parseISO(i.date)) : ''].filter(Boolean).join(' · ')), tag),
          e && d >= 0 ? calBtn(() => ({ title: `Warranty ends: ${i.name}`, date: addMonths(e, 0), notes: `Bought ${i.date}${i.shop ? ' from ' + i.shop : ''}`, remindDays: 14 })) : null,
          h('button', { class: 'icon-btn del', type: 'button', style: 'margin:0', 'aria-label': 'Delete', onclick: () => { const k = st.items.indexOf(i); st.items.splice(k, 1); save(); draw(); undoable('Deleted', () => { st.items.splice(k, 0, i); save(); draw(); }); } }, '✕'));
      })), note('Photos are shrunk and stored on this device. In the UK you also have rights under the Consumer Rights Act beyond the warranty.')));
    }
    root.append(body); draw();
  }
});

/* ---------- Currency converter ---------- */
const CURRENCIES = ['GBP', 'EUR', 'USD', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'TRY', 'CNY', 'HKD', 'SGD', 'INR', 'KRW', 'THB', 'MXN', 'BRL', 'ZAR', 'ISK'];
CALC.fx = (amount, from, to, rates) => { const r = Object.assign({ GBP: 1 }, rates || {}); if (!r[from] || !r[to]) return NaN; return num(amount) / r[from] * r[to]; };
tool({
  id: 'currency', name: 'Currency converter', group: 'Money', icon: '💱',
  desc: 'Convert between currencies using daily European Central Bank rates – saved for offline use.',
  render(root) {
    const [st, save] = persisted('currency', { amount: '100', from: 'GBP', to: 'EUR', rates: null, date: '', fetched: 0, manual: '' });
    const res = out(), status = h('p', { class: 'note' }); const changed = () => { save(); update(); };
    async function refresh(force) {
      if (!force && st.fetched && Date.now() - st.fetched < 6 * 3600000) return;
      status.textContent = 'Getting latest rates…';
      try {
        const r = await fetch('https://api.frankfurter.dev/v1/latest?base=GBP'); if (!r.ok) throw new Error(r.status);
        const j = await r.json(); st.rates = j.rates; st.date = j.date; st.fetched = Date.now(); save(); update();
      } catch (e) { status.textContent = st.rates ? `Offline – using saved rates from ${st.date}.` : 'Could not get rates (offline?). Enter your own rate below.'; }
    }
    function update() {
      clear(res); const rate = has(st.manual) ? num(st.manual) : CALC.fx(1, st.from, st.to, st.rates);
      status.textContent = has(st.manual) ? 'Using your own rate.' : st.date ? `Rates: Frankfurter (ECB reference rates), ${st.date}.` : status.textContent;
      if (!isFinite(rate)) return;
      res.appendChild(card(null, stats(stat(`${fmt(num(st.amount), 2)} ${st.from} =`, `${fmtFixed(num(st.amount) * rate, 2)} ${st.to}`, 'hero'), stat('Rate', `1 ${st.from} = ${sig(rate, 5)} ${st.to}`), stat('Reverse', `1 ${st.to} = ${sig(1 / rate, 5)} ${st.from}`)),
        st.rates && !has(st.manual) ? h('div', { style: 'margin-top:10px' }, table([`${fmt(num(st.amount))} ${st.from} in`, ''], ['EUR', 'USD', 'GBP', 'JPY', 'CHF', 'AUD', 'CAD'].filter(c => c !== st.from).map(c => [c, fmtFixed(CALC.fx(st.amount, st.from, c, st.rates), 2)]))) : null,
        note('Banks and card providers add their own margin, so you will get slightly less.')));
    }
    const cur = CURRENCIES.map(c => [c, c]);
    const form = h('div');
    const drawForm = () => clear(form).append(grid(nf('Amount', st, 'amount', changed), sf('From', st, 'from', cur, changed), sf('To', st, 'to', cur, changed), nf('Own rate (optional)', st, 'manual', changed, { ph: 'blank = live' })),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { [st.from, st.to] = [st.to, st.from]; save(); drawForm(); update(); } }, '⇄ Swap'), h('button', { class: 'btn ghost sm', type: 'button', onclick: () => refresh(true) }, 'Refresh rates')));
    drawForm(); root.append(card(null, form, status), res); update(); refresh(false);
  }
});

/* ---------- Trends (charts over time) ---------- */
tool({
  id: 'trends', name: 'Trends', group: 'Money', icon: '📊',
  desc: 'Charts over time: monthly spending, bills, subscriptions, savings and net worth.',
  render(root) {
    recordHistory();
    const hist = Store.get('history', {}); const months = Object.keys(hist).sort().slice(-12);
    const sp = Store.get('spending', null); const now = monthKey(new Date()); const sm = Array.from({ length: 12 }, (_, i) => shiftMonth(now, i - 11));
    const cards = [];
    if (sp && (sp.entries || []).length) {
      const vals = sm.map(m => CALC.monthSpend(sp.entries, m)); const budget = (sp.cats || []).reduce((a, c) => a + num(c.budget), 0);
      const used = vals.filter(v => v > 0); const avg = used.length ? used.reduce((a, b) => a + b, 0) / used.length : 0;
      cards.push(card('Spending per month', barChart(sm.map((m, i) => ({ label: monthLabel(m)[0], value: vals[i], dim: m !== now })), { line: budget || undefined }), note(`Average ${gbp0(avg)} a month over ${plural(used.length, 'month')} with spending.`)));
    }
    const series = (k, title, fmtV = gbp0) => { const ks = months.filter(m => hist[m][k] != null); if (ks.length < 1) return; cards.push(card(title, ks.length > 1 ? lineChart(ks.map(m => Math.max(0, hist[m][k])), { yFmt: fmtV, labelEvery: Math.max(1, Math.ceil(ks.length / 6)), xLabel: i => monthLabel(ks[i]) }) : null, note(ks.length > 1 ? `${monthLabel(ks[0])} ${ks[0].slice(0, 4)}: ${fmtV(hist[ks[0]][k])} → now: ${fmtV(hist[ks[ks.length - 1]][k])}` : `Now: ${fmtV(hist[ks[0]][k])}. The chart appears once there are two months of history.`))); };
    series('networth', 'Net worth'); series('savings', 'Savings goal balance'); series('bills', 'Monthly bills'); series('subs', 'Subscriptions per month');
    if (!cards.length) cards.push(card(null, h('p', { class: 'muted' }, 'Nothing to chart yet. Fill in Spending tracker, Monthly bills, Subscriptions, Savings goal or Net worth – a snapshot is saved each month.')));
    root.append(...cards);
  }
});
