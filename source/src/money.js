/* ================= MONEY ================= */

/* ---------- Bill splitter (group expenses, settle up) ---------- */
function payUrl(pay, amount, desc) {
  const s = String(pay || '').trim(); if (!s) return null; let m;
  if ((m = /monzo\.me\/([\w.-]+)/i.exec(s))) return `https://monzo.me/${m[1]}/${Number(amount).toFixed(2)}?d=${encodeURIComponent(desc || '')}`;
  if ((m = /paypal\.me\/([\w.-]+)/i.exec(s))) return `https://paypal.me/${m[1]}/${Number(amount).toFixed(2)}GBP`;
  if (/^https?:\/\//i.test(s)) return s;
  return null;
}
CALC.payUrl = payUrl;
CALC.settle = function (people, expenses) {
  const paid = {}, owed = {}, bal = {};
  for (const p of people) { paid[p.id] = 0; owed[p.id] = 0; }
  for (const e of expenses) {
    const amt = num(e.amount); if (!amt || !(e.paidBy in paid)) continue;
    let W = 0; for (const p of people) W += Math.max(0, num((e.w || {})[p.id]));
    if (W <= 0) continue;
    paid[e.paidBy] += amt;
    for (const p of people) { const w = Math.max(0, num((e.w || {})[p.id])); if (w) owed[p.id] += amt * w / W; }
  }
  for (const p of people) bal[p.id] = Math.round((paid[p.id] - owed[p.id]) * 100) / 100;
  const cred = people.filter(p => bal[p.id] > 0.004).map(p => ({ id: p.id, v: bal[p.id] })).sort((a, b) => b.v - a.v);
  const debt = people.filter(p => bal[p.id] < -0.004).map(p => ({ id: p.id, v: -bal[p.id] })).sort((a, b) => b.v - a.v);
  const transfers = []; let i = 0, j = 0;
  while (i < debt.length && j < cred.length) {
    const x = Math.min(debt[i].v, cred[j].v);
    if (x > 0.004) transfers.push({ from: debt[i].id, to: cred[j].id, amount: Math.round(x * 100) / 100 });
    debt[i].v -= x; cred[j].v -= x;
    if (debt[i].v < 0.005) i++; if (cred[j].v < 0.005) j++;
  }
  return { paid, owed, bal, transfers };
};

tool({
  id: 'split', name: 'Bill splitter', group: 'Money', icon: '💸',
  desc: 'Log shared costs or scan a receipt, split by item (discounts applied) or evenly, and see who owes who.',
  render(root) {
    const [st, save] = persisted('split', { people: [{ id: 'a', name: 'Me' }, { id: 'b', name: 'Friend' }], expenses: [], view: '', receiptDraft: null, editing: null });
    const saveNow = () => Store.set('split', st);
    if (st.view === 'receipt' && st.receiptDraft) return receiptEditor(root, st, save, saveNow);
    const openReceipt = e => {
      if (!st.people.length) return toast('Add people first');
      if (e) { st.receiptDraft = clone(e.receipt); st.receiptDraft.paidBy = e.paidBy; st.receiptDraft.store = e.desc; st.editing = e.id; }
      else if (!st.receiptDraft || st.editing) { st.receiptDraft = { store: '', date: todayISO(), items: [], adj: [], total: '', group: false, paidBy: st.people[0].id }; st.editing = null; }
      st.view = 'receipt'; saveNow(); route();
    };
    const res = out(), list = h('div');
    const name = id => (st.people.find(p => p.id === id) || { name: '?' }).name;
    const changed = () => { save(); update(); };
    function newExpense() { const w = {}; st.people.forEach(p => w[p.id] = 1); return { id: uid(), desc: '', amount: '', paidBy: st.people[0] ? st.people[0].id : '', w, uneven: false }; }
    function drawList() {
      clear(list);
      if (!st.expenses.length) list.appendChild(h('p', { class: 'muted small' }, 'No costs yet. Add one below — e.g. "Tesco shop £42.60, paid by Me".'));
      st.expenses.forEach((e, idx) => {
        const delFn = () => { const [gone] = st.expenses.splice(idx, 1); drawList(); changed(); undoable(e.payment ? 'Payment removed' : 'Cost removed', () => { st.expenses.splice(idx, 0, gone); drawList(); changed(); }, { item: gone, arr: st.expenses, idx }); };
        const delBtn = h('button', { class: 'icon-btn del', type: 'button', 'aria-label': 'Remove', onclick: delFn }, ic('x', 16));
        if (e.payment) { const to = Object.keys(e.w || {})[0];
          list.appendChild(swipeable(h('div', { class: 'item swipe-row', style: 'margin:6px 0' }, h('span', { class: 'tico g-act' }, ic('check-check', 16)), h('div', { class: 'grow' }, h('div', { class: 't' }, `${name(e.paidBy)} paid ${name(to)}`), h('div', { class: 's' }, (e.date ? DFMT_S.format(parseISO(e.date)) + ' · ' : '') + 'settled up')), h('div', { class: 'r' }, gbp(num(e.amount))), delBtn), { left: delFn }));
          return; }
        if (e.receipt) {
          const W = st.people.reduce((a, p) => a + Math.max(0, num(e.w[p.id])), 0);
          const shares = st.people.filter(p => num(e.w[p.id]) > 0).map(p => `${p.name} ${gbp(num(e.amount) * num(e.w[p.id]) / W)}`).join(' · ');
          list.appendChild(swipeable(h('div', { class: 'lrow' }, h('div', { style: 'flex:1;min-width:0' },
            h('div', { class: 'lgrid' }, field('What for', bind(e, 'desc', changed, { type: 'text' })), field('Amount (£)', h('input', { type: 'text', value: gbp(num(e.amount)), disabled: true })), field('Paid by', sel(e, 'paidBy', st.people.map(p => [p.id, p.name]), changed))),
            h('p', { class: 'small', style: 'margin:8px 0 0' }, pill([ic('receipt', 12), ` ${plural((e.receipt.items || []).length, 'item')}`]), ' ', h('span', { class: 'muted' }, shares)),
            h('button', { class: 'btn ghost sm', type: 'button', style: 'margin-top:6px', onclick: () => openReceipt(e) }, 'Edit items & who had what')), h('div', { class: 'row-acts' }, delBtn)), { left: delFn }));
          return;
        }
        const sharesBox = h('div');
        const drawShares = () => {
          clear(sharesBox);
          const included = { }; st.people.forEach(p => { if (num(e.w[p.id]) > 0) included[p.id] = true; });
          sharesBox.appendChild(pickPeople(st.people, included, () => {
            st.people.forEach(p => { if (included[p.id]) { if (!(num(e.w[p.id]) > 0)) e.w[p.id] = 1; } else e.w[p.id] = 0; });
            drawShares(); changed();
          }));
          if (e.uneven) {
            const g = h('div', { class: 'grid g3', style: 'margin-top:8px' });
            st.people.filter(p => num(e.w[p.id]) > 0).forEach(p => g.appendChild(nf(p.name + ' shares', e.w, p.id, changed, { min: 0, stepper: true })));
            sharesBox.appendChild(g);
            sharesBox.appendChild(note('Shares are relative: 2 means double what a 1 pays.'));
          }
        };
        drawShares();
        const unevenToggle = bind(e, 'uneven', () => { drawShares(); changed(); }, { type: 'checkbox' });
        list.appendChild(swipeable(h('div', { class: 'lrow' },
          h('div', { style: 'flex:1;min-width:0' },
            h('div', { class: 'lgrid' },
              field('What for', bind(e, 'desc', changed, { type: 'text', placeholder: 'e.g. Groceries' })),
              field('Amount (£)', bind(e, 'amount', changed, Object.assign({}, NUM, { placeholder: '0.00' }))),
              field('Paid by', sel(e, 'paidBy', st.people.map(p => [p.id, p.name]), changed))),
            h('div', { class: 'lbl small muted', style: 'margin:8px 0 4px;font-weight:550' }, 'Split between'),
            sharesBox,
            h('label', { class: 'field chk', style: 'margin-top:8px' }, h('span', { class: 'lbl' }, 'Uneven shares'), unevenToggle)),
          h('div', { class: 'row-acts' }, h('button', { class: 'icon-btn del', type: 'button', 'aria-label': 'Same again', title: 'Same again', onclick: () => { const c2 = clone(e); c2.id = uid(); st.expenses.splice(idx + 1, 0, c2); drawList(); changed(); toast('Duplicated'); } }, ic('copy', 16)), delBtn)), { left: delFn }));
      });
    }
    function update() {
      clear(res);
      const r = CALC.settle(st.people, st.expenses);
      const total = Object.values(r.paid).reduce((a, b) => a + b, 0);
      res.appendChild(card('Settle up',
        stats(stat('Total spent', gbp(total), 'hero'), stat('Per person (avg)', gbp(st.people.length ? total / st.people.length : 0))),
        h('div', { class: 'list-out', style: 'margin-top:10px' },
          r.transfers.length ? r.transfers.map(t => { const to = st.people.find(p => p.id === t.to) || {}; const url = payUrl(to.pay, t.amount, 'Bill split');
            return h('div', { class: 'item', style: 'display:block' }, h('div', { style: 'display:flex;align-items:center;gap:8px' }, h('div', { class: 'grow t' }, `${name(t.from)} → ${name(t.to)}`), h('div', { class: 'r' }, gbp(t.amount))),
              h('div', { class: 'pay-row' }, h('button', { class: 'btn sm soft', type: 'button', onclick: () => { const pmt = { id: uid(), desc: 'Payment', amount: t.amount.toFixed(2), paidBy: t.from, w: { [t.to]: 1 }, uneven: false, payment: true, date: todayISO() }; st.expenses.push(pmt); drawList(); changed(); undoable('Marked as paid', () => { st.expenses.splice(st.expenses.indexOf(pmt), 1); drawList(); changed(); }); } }, ic('check', 15), 'Mark paid'),
                url ? h('a', { class: 'btn sm ghost', href: url, target: '_blank', rel: 'noopener' }, ic('send', 15), `Pay ${to.name}`) : null,
                to.pay && !url ? h('button', { class: 'btn sm ghost', type: 'button', onclick: () => { try { navigator.clipboard.writeText(`${to.name}: ${to.pay} – ${gbp(t.amount)}`); toast('Payment details copied'); } catch (e) { toast(to.pay); } } }, ic('copy', 15), 'Copy bank details') : null)); })
            : h('p', { class: 'muted small' }, total ? 'Everyone is square.' : 'Add costs to see who owes who.')),
        r.transfers.length && !st.people.some(p => p.pay) ? note('Tap a name in People to add their Monzo.me or PayPal.me link – then a Pay button appears here.') : null));
      res.appendChild(card('Balances', table(['Person', 'Paid', 'Share', 'Net'], st.people.map(p => [p.name, gbp(r.paid[p.id]), gbp(r.owed[p.id]), h('span', { class: r.bal[p.id] > 0.004 ? 'good' : r.bal[p.id] < -0.004 ? 'bad' : '' }, (r.bal[p.id] > 0 ? '+' : '') + gbp(r.bal[p.id]))])),
        note('Positive net = is owed money. Negative = owes money.')));
      if (r.transfers.length) res.appendChild(card('Send to the group', shareRow(() => `Settling up (total ${gbp(total)})\n` + r.transfers.map(t => { const to = st.people.find(p => p.id === t.to) || {}; const u = payUrl(to.pay, t.amount, 'Bill split'); return `${name(t.from)} → ${name(t.to)}: ${gbp(t.amount)}${u ? ' – pay here: ' + u : to.pay ? ' – ' + to.pay : ''}`; }).join('\n') + '\n\n' + st.expenses.filter(e => num(e.amount) && !e.payment).map(e => `• ${e.desc || 'Cost'} ${gbp(num(e.amount))} (paid by ${name(e.paidBy)})`).join('\n'), 'Settle up')));
    }
    root.append(
      peopleEditor(st.people, () => { drawList(); changed(); }),
      card('Costs', list, h('div', { class: 'btn-row' },
        h('button', { class: 'btn soft sm', type: 'button', onclick: () => openReceipt(null) }, ic('scan-line', 16), st.receiptDraft && !st.editing ? 'Continue receipt' : 'Scan a receipt'),
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { if (!st.people.length) return toast('Add people first'); st.expenses.push(newExpense()); drawList(); changed(); } }, '+ Add cost'),
        h('button', { class: 'btn danger sm', type: 'button', onclick: async () => { if (st.expenses.length && await ask('Clear all costs? People are kept.', 'Clear')) { st.expenses.length = 0; drawList(); changed(); } } }, 'Clear costs'))),
      res);
    drawList(); update();
  }
});

/* ---------- Monthly bills ---------- */
const FREQ = [['weekly', 'Weekly', 52 / 12], ['fortnightly', 'Fortnightly', 26 / 12], ['4weekly', 'Every 4 weeks', 13 / 12], ['monthly', 'Monthly', 1], ['quarterly', 'Quarterly', 1 / 3], ['yearly', 'Yearly', 1 / 12]];
CALC.perMonth = (amt, freq) => num(amt) * (FREQ.find(f => f[0] === freq) || FREQ[3])[2];
const BILL_CATS = ['Housing', 'Utilities', 'Council tax', 'Phone & internet', 'Transport', 'Insurance', 'Food', 'Subscriptions', 'Debt', 'Savings', 'Other'];
CALC.nextDueDay = function (day, from = new Date()) {
  day = Math.round(num(day)); if (day < 1 || day > 31) return null;
  const f = startOfDay(from);
  for (let k = 0; k < 2; k++) {
    const y = f.getFullYear(), m = f.getMonth() + k; const last = new Date(y, m + 1, 0).getDate();
    const d = new Date(y, m, Math.min(day, last)); if (d >= f) return d;
  }
  return null;
};

tool({
  id: 'bills', name: 'Monthly bills', group: 'Money', icon: '🧾',
  desc: 'Add every regular bill at its real frequency and see your true monthly and yearly cost. Monthly bills also flow into Spending tracker on their due day.',
  render(root) {
    const [st, save] = persisted('bills', { income: '', bills: [
      { name: 'Rent', amount: '', freq: 'monthly', day: '1', cat: 'Housing' },
      { name: 'Energy', amount: '', freq: 'monthly', day: '', cat: 'Utilities' },
      { name: 'Phone', amount: '', freq: 'monthly', day: '', cat: 'Phone & internet' }] });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res);
      const rows = st.bills.map(b => ({ ...b, pm: CALC.perMonth(b.amount, b.freq) }));
      const m = rows.reduce((a, b) => a + b.pm, 0);
      const inc = num(st.income);
      const items = [stat('Per month', gbp(m), 'hero'), stat('Per year', gbp(m * 12)), stat('Per week', gbp(m * 12 / 52))];
      if (inc > 0) items.push(stat('Left each month', h('span', { class: inc - m < 0 ? 'bad' : 'good' }, gbp(inc - m))), stat('Of income', pct(m / inc, 0)));
      res.appendChild(card('Totals', stats(...items)));
      const cats = {}; rows.forEach(r => { if (r.pm) cats[r.cat || 'Other'] = (cats[r.cat || 'Other'] || 0) + r.pm; });
      const ce = Object.entries(cats).sort((a, b) => b[1] - a[1]);
      if (ce.length) res.appendChild(card('By category', h('div', { class: 'list-out' }, ce.map(([c, v]) => h('div', null,
        h('div', { style: 'display:flex;justify-content:space-between;font-size:14px' }, h('span', null, c), h('b', { class: 'num' }, gbp(v) + ' /mo')), bar(v / m))))));
      const up = rows.filter(r => r.freq === 'monthly' && num(r.amount)).map(r => ({ ...r, d: CALC.nextDueDay(r.day) })).filter(r => r.d).sort((a, b) => a.d - b.d);
      if (up.length) res.appendChild(card('Coming up', h('div', { class: 'list-out' }, up.map(r => {
        const dd = daysBetween(new Date(), r.d);
        return h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 't' }, r.name || 'Bill'), h('div', { class: 's' }, DFMT.format(r.d) + ' · ' + (dd === 0 ? 'today' : dd === 1 ? 'tomorrow' : `in ${dd} days`))), h('div', { class: 'r' }, gbp(num(r.amount))), calBtn(() => ({ title: `${r.name || 'Bill'} – ${gbp(num(r.amount))}`, date: r.d, rrule: `FREQ=MONTHLY;BYMONTHDAY=${Math.min(28, Math.round(num(r.day))) === Math.round(num(r.day)) ? Math.round(num(r.day)) : -1}`, remindDays: 1 })));
      }))));
    }
    root.append(
      card('Income', grid(nf('Monthly take-home (optional)', st, 'income', changed, { ph: 'e.g. 1850', hint: 'Shows what is left after bills.' }))),
      card('Bills', listEditor({ rows: st.bills, onChange: changed, dup: true, addLabel: 'Add bill', make: () => ({ name: '', amount: '', freq: 'monthly', day: '', cat: 'Other' }),
        fields: [{ key: 'name', label: 'Bill', ph: 'Name' }, { key: 'amount', label: 'Amount £', type: 'num', ph: '0.00' }, { key: 'freq', label: 'How often', type: 'select', options: FREQ.map(f => [f[0], f[1]]) },
          { key: 'day', label: 'Due day', type: 'num', ph: '1–31' }, { key: 'cat', label: 'Category', type: 'select', options: BILL_CATS }] })),
      res);
    update();
  }
});

/* ---------- Subscriptions ---------- */
const CYCLES = [['weekly', 'Weekly', 52], ['monthly', 'Monthly', 12], ['quarterly', 'Quarterly', 4], ['yearly', 'Yearly', 1]];
CALC.nextRenewal = function (iso, cycle, from = new Date()) {
  let d = parseISO(iso); if (!d) return null; const f = startOfDay(from); let n = 0;
  const step = cycle === 'weekly' ? null : cycle === 'quarterly' ? 3 : cycle === 'yearly' ? 12 : 1;
  const base = d; let k = 0;
  while (d < f && n++ < 5000) { k++; d = step ? addMonths(base, step * k) : new Date(base.getFullYear(), base.getMonth(), base.getDate() + 7 * k); }
  return d;
};
tool({
  id: 'subs', name: 'Subscriptions', group: 'Money', icon: '🔁',
  desc: 'Track every subscription, its true yearly cost and when it renews next.',
  render(root) {
    const [st, save] = persisted('subs', { subs: [] });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res);
      const rows = st.subs.map(s => { const per = (CYCLES.find(c => c[0] === s.cycle) || CYCLES[1])[2]; const yr = num(s.cost) * per; return { ...s, yr, next: CALC.nextRenewal(s.renew, s.cycle) }; });
      const yr = rows.reduce((a, b) => a + b.yr, 0), cut = rows.filter(r => r.cancel).reduce((a, b) => a + b.yr, 0);
      res.appendChild(card('Totals', stats(stat('Per year', gbp(yr), 'hero'), stat('Per month', gbp(yr / 12)), stat('Subscriptions', String(rows.filter(r => num(r.cost)).length)),
        cut ? stat('Save by cancelling', h('span', { class: 'good' }, gbp(cut) + '/yr')) : null)));
      const sorted = rows.filter(r => num(r.cost)).sort((a, b) => b.yr - a.yr);
      if (sorted.length) res.appendChild(card('Most expensive first', h('div', { class: 'list-out' }, sorted.map(r => {
        const dd = r.next ? daysBetween(new Date(), r.next) : null;
        return h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 't' }, r.name || 'Subscription', ' ', r.cancel ? pill('cancel?', 'warn') : null),
          h('div', { class: 's' }, gbp(num(r.cost)) + ' ' + r.cycle + (r.next ? ` · renews ${DFMT_S.format(r.next)} (${dd === 0 ? 'today' : 'in ' + plural(dd, 'day')})` : ''))),
          h('div', { class: 'r' }, gbp(r.yr), h('div', { class: 'tiny muted' }, 'a year')), r.next ? calBtn(() => ({ title: `${r.name || 'Subscription'} renews – ${gbp(num(r.cost))}`, date: r.next, rrule: { weekly: 'FREQ=WEEKLY', monthly: 'FREQ=MONTHLY', quarterly: 'FREQ=MONTHLY;INTERVAL=3', yearly: 'FREQ=YEARLY' }[r.cycle], remindDays: r.cycle === 'yearly' ? 7 : 1 })) : null);
      }))));
    }
    root.append(card('Your subscriptions', listEditor({ rows: st.subs, onChange: changed, addLabel: 'Add subscription', empty: 'Add Netflix, Spotify, gym, iCloud, Amazon Prime…',
      make: () => ({ name: '', cost: '', cycle: 'monthly', renew: '', cancel: false }),
      fields: [{ key: 'name', label: 'Name', ph: 'e.g. Spotify' }, { key: 'cost', label: 'Cost £', type: 'num', ph: '0.00' }, { key: 'cycle', label: 'Billed', type: 'select', options: CYCLES.map(c => [c[0], c[1]]) },
        { key: 'renew', label: 'A renewal date', type: 'date' }, { key: 'cancel', label: 'Thinking of cancelling', type: 'check' }] })), res);
    update();
  }
});

/* ---------- Take-home pay (UK) ---------- */
const UK = {
  year: '2026/27', PA: 12570, TAPER: 100000, BASIC: 37700, ADDL: 125140, NI_PT: 12570, NI_UEL: 50270, NI_MAIN: 0.08, NI_UP: 0.02,
  SL: {
    none: { name: 'None', thr: Infinity, rate: 0 },
    plan1: { name: 'Plan 1', thr: 26900, rate: 0.09, writeoff: 25, interest: 4.1 },
    plan2: { name: 'Plan 2', thr: 29385, rate: 0.09, writeoff: 30, interest: 4.1 },
    plan4: { name: 'Plan 4 (Scotland)', thr: 33795, rate: 0.09, writeoff: 30, interest: 4.1 },
    plan5: { name: 'Plan 5', thr: 25000, rate: 0.09, writeoff: 40, interest: 4.1 },
    pg: { name: 'Postgraduate', thr: 21000, rate: 0.06, writeoff: 30, interest: 6 }
  }
};
CALC.takeHome = function ({ salary, pensionPct = 0, pensionType = 'sacrifice', plan = 'none', pg = false, extraAllowance = 0 }) {
  const G = Math.max(0, num(salary)), pc = Math.max(0, num(pensionPct)) / 100;
  const contrib = G * pc;
  const sacrifice = pensionType === 'sacrifice' ? contrib : 0;
  const netpay = pensionType === 'netpay' ? contrib : 0;
  const ras = pensionType === 'ras' ? contrib : 0; // gross contribution, member pays 80%
  const niable = G - sacrifice;
  const income = G - sacrifice - netpay;
  const ani = income - ras; // relief-at-source contributions reduce adjusted net income
  let PA = UK.PA + num(extraAllowance);
  if (ani > UK.TAPER) PA = Math.max(0, PA - (ani - UK.TAPER) / 2);
  const taxable = Math.max(0, income - PA);
  const basicBand = UK.BASIC + ras; // RAS extends the basic-rate band
  const addlFrom = UK.ADDL + ras;
  const tax = 0.20 * Math.min(taxable, basicBand) + 0.40 * Math.max(0, Math.min(taxable, addlFrom) - basicBand) + 0.45 * Math.max(0, taxable - addlFrom);
  const ni = UK.NI_MAIN * Math.max(0, Math.min(niable, UK.NI_UEL) - UK.NI_PT) + UK.NI_UP * Math.max(0, niable - UK.NI_UEL);
  const p = UK.SL[plan] || UK.SL.none;
  const sl = plan === 'none' ? 0 : Math.floor(Math.max(0, niable - p.thr) * p.rate);
  const pgl = pg ? Math.floor(Math.max(0, niable - UK.SL.pg.thr) * UK.SL.pg.rate) : 0;
  const pensionCost = sacrifice + netpay + ras * 0.8;
  const net = G - sacrifice - netpay - tax - ni - sl - pgl - ras * 0.8;
  return { gross: G, pension: pensionCost, pensionGross: contrib, PA, taxable, tax, ni, sl, pgl, net };
};
tool({
  id: 'pay', name: 'Take-home pay', group: 'Money', icon: '💷',
  desc: `UK salary after income tax, National Insurance, pension and student loan (${UK.year}).`,
  render(root) {
    const [st, save] = persisted('pay', { salary: '30000', pensionPct: '5', pensionType: 'netpay', plan: 'plan5', pg: false });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res);
      const r = CALC.takeHome(st);
      const rows = [['Gross pay', r.gross], ['Pension (your cost)', -r.pension], ['Income tax', -r.tax], ['National Insurance', -r.ni]];
      if (st.plan !== 'none') rows.push(['Student loan', -r.sl]);
      if (st.pg) rows.push(['Postgraduate loan', -r.pgl]);
      res.appendChild(card('Your pay',
        stats(stat('Take-home / month', gbp(r.net / 12), 'hero'), stat('Per year', gbp(r.net)), stat('Per week', gbp(r.net / 52))),
        fold('Full breakdown', table(['', 'Year', 'Month', 'Week'], [
          ...rows.map(([k, v]) => [k, gbp(v), gbp(v / 12), gbp(v / 52)]),
          { cls: 'total', cells: ['Take-home', gbp(r.net), gbp(r.net / 12), gbp(r.net / 52)] }])),
        note(`Personal allowance used: ${gbp0(r.PA)}. Taxable income: ${gbp0(r.taxable)}. ${r.gross ? 'Effective deduction rate: ' + pct(1 - r.net / r.gross) + '.' : ''}`),
        note(`England, Wales & Northern Ireland rates for ${UK.year}. Scotland has different income tax bands. Annual estimate – your payslip may differ slightly because of tax codes and per-period rounding.`)));
    }
    root.append(card('Salary',
      grid(nf('Annual salary (£)', st, 'salary', changed, { ph: '30000' }), nf('Pension contribution (%)', st, 'pensionPct', changed, { ph: '5', max: 100 }),
        sf('Student loan', st, 'plan', Object.entries(UK.SL).filter(([k]) => k !== 'pg').map(([k, v]) => [k, v.name]), changed)),
      more(sf('Pension type', st, 'pensionType', [['netpay', 'Net pay'], ['sacrifice', 'Salary sacrifice'], ['ras', 'Relief at source']], changed), cf('Also repaying a postgraduate loan', st, 'pg', changed)),
      note('Pension type is on your payslip or from HR – most workplace schemes are net pay or salary sacrifice. Student loan: England, started uni from Aug 2023 → Plan 5; 2012–2023 → Plan 2.')), res);
    update();
  }
});

/* ---------- Student loan repayment estimator ---------- */
CALC.loanSim = function ({ balance, rate, salary, growth = 0, threshold, thrGrowth = 0, years = 40, repRate = 0.09 }) {
  let b = Math.max(0, num(balance)), s = num(salary), thr = num(threshold);
  const mr = Math.pow(1 + num(rate) / 100, 1 / 12) - 1;
  let paid = 0, interest = 0, m = 0, firstMonthly = Math.max(0, (s - thr) * repRate / 12);
  const yearly = [b];
  const total = Math.round(num(years) * 12);
  for (m = 0; m < total && b > 0.005; m++) {
    if (m > 0 && m % 12 === 0) { s *= 1 + num(growth) / 100; thr *= 1 + num(thrGrowth) / 100; }
    const i = b * mr; b += i; interest += i;
    const rep = Math.min(b, Math.max(0, (s - thr) * repRate / 12)); b -= rep; paid += rep;
    if ((m + 1) % 12 === 0) yearly.push(Math.max(0, b));
  }
  if (m % 12 !== 0) yearly.push(Math.max(0, b));
  return { months: m, cleared: b <= 0.005, remaining: Math.max(0, b), paid, interest, yearly, firstMonthly };
};
tool({
  id: 'loan', name: 'Student loan', group: 'Money', icon: '🎓',
  desc: 'Estimate monthly repayments, total repaid, and whether you clear it before write-off.',
  render(root) {
    const [st, save] = persisted('loan', { plan: 'plan5', balance: '50000', rate: '4.1', salary: '30000', growth: '3', thrGrowth: '0', threshold: String(UK.SL.plan5.thr), years: String(UK.SL.plan5.writeoff) });
    const res = out(); const changed = (k) => {
      if (k === 'plan') { const p = UK.SL[st.plan]; st.threshold = String(p.thr); st.years = String(p.writeoff); st.rate = String(p.interest); draw(); }
      save(); update();
    };
    const form = h('div');
    function draw() {
      clear(form);
      form.append(grid(
        sf('Plan', st, 'plan', Object.entries(UK.SL).filter(([k]) => k !== 'none').map(([k, v]) => [k, v.name]), changed),
        nf('Balance now (£)', st, 'balance', changed), nf('Interest rate (% a year)', st, 'rate', changed, { hint: 'Check your Student Loans Company account for your current rate.' }),
        nf('Salary now (£)', st, 'salary', changed)),
        more(nf('Pay rise each year (%)', st, 'growth', changed), nf('Repayment threshold (£)', st, 'threshold', changed), nf('Threshold rise each year (%)', st, 'thrGrowth', changed), nf('Years until write-off', st, 'years', changed, { stepper: true, min: 1 })));
    }
    function update() {
      clear(res);
      const rr = (UK.SL[st.plan] || UK.SL.plan5).rate;
      const r = CALC.loanSim({ ...st, repRate: rr });
      const y = Math.floor(r.months / 12), mo = r.months % 12;
      res.appendChild(card('Estimate',
        stats(stat('Repaying now', gbp(r.firstMonthly) + '/mo', 'hero'),
          stat(r.cleared ? 'Paid off in' : 'Written off after', `${y}y ${mo}m`),
          stat('Total repaid', gbp0(r.paid)), stat('Interest added', gbp0(r.interest)),
          r.cleared ? null : stat('Written off', h('span', { class: 'good' }, gbp0(r.remaining)))),
        h('div', { style: 'margin-top:12px' }, lineChart(r.yearly, { labelEvery: Math.max(1, Math.ceil(r.yearly.length / 7)), xLabel: i => 'Y' + i })),
        note('Balance by year. A simple model: interest compounds monthly at a fixed rate and you repay ' + (rr * 100) + '% of income over the threshold. Real rates and thresholds change each year.')));
    }
    draw();
    root.append(card('Your loan', form), res);
    update();
  }
});

/* ---------- Savings goal ---------- */
CALC.savingsNeeded = function (target, current, aer, months) {
  const r = Math.pow(1 + num(aer) / 100, 1 / 12) - 1, n = Math.max(0, months), T = num(target), P = num(current);
  if (n <= 0) return Math.max(0, T - P);
  const g = Math.pow(1 + r, n);
  const need = T - P * g; if (need <= 0) return 0;
  return r === 0 ? need / n : need * r / (g - 1);
};
CALC.monthsToGoal = function (target, current, aer, monthly) {
  const r = Math.pow(1 + num(aer) / 100, 1 / 12) - 1; let b = num(current), m = 0; const T = num(target), M = num(monthly);
  if (b >= T) return 0;
  while (b < T && m < 1200) { b = b * (1 + r) + M; m++; }
  return b >= T ? m : Infinity;
};
tool({
  id: 'savings', name: 'Savings goal', group: 'Money', icon: '🐷',
  desc: 'How much to save each month to hit a target – or when you will get there.',
  render(root) {
    const d = new Date(); d.setFullYear(d.getFullYear() + 1);
    const [st, save] = persisted('savings', { goal: 'House deposit', target: '5000', current: '500', aer: '4', date: isoOf(d), monthly: '300' });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res);
      const end = parseISO(st.date), now = new Date();
      const months = end ? Math.max(0, (end.getFullYear() - now.getFullYear()) * 12 + end.getMonth() - now.getMonth() - (end.getDate() < now.getDate() ? 1 : 0)) : 0;
      const need = CALC.savingsNeeded(st.target, st.current, st.aer, months);
      const m2 = CALC.monthsToGoal(st.target, st.current, st.aer, st.monthly);
      const prog = num(st.target) ? num(st.current) / num(st.target) : 0;
      const when = isFinite(m2) ? MFMT.format(addMonths(new Date(now.getFullYear(), now.getMonth(), 1), m2)) : 'never at this rate';
      res.appendChild(card(st.goal || 'Goal',
        h('div', { style: 'display:flex;justify-content:space-between;font-size:14px' }, h('span', null, gbp0(num(st.current)) + ' saved'), h('span', { class: 'muted' }, pct(prog, 0) + ' of ' + gbp0(num(st.target)))), bar(prog),
        h('div', { style: 'height:10px' }),
        stats(stat(end ? `Save per month to hit it by ${DFMT_S.format(end)}` : 'Pick a date', end ? gbp(need) : '—', 'hero'),
          stat(`At ${gbp0(num(st.monthly))}/month you reach it`, isFinite(m2) ? (m2 === 0 ? 'already there!' : `${when} (${plural(m2, 'month')})`) : when)),
        note('Interest is compounded monthly from the AER you enter. Contributions are assumed at the end of each month.')));
      const hist = Store.get('history', {}); const ks = Object.keys(hist).filter(k => hist[k].savings != null).sort().slice(-24);
      if (ks.length > 1) res.appendChild(card('Saved over time', lineChart(ks.map(k => hist[k].savings), { labelEvery: Math.max(1, Math.ceil(ks.length / 6)), xLabel: i => monthLabel(ks[i]) }), note('A snapshot is saved each month you open the app.')));
    }
    root.append(card('Goal', grid(tf('Name', st, 'goal', changed), nf('Target (£)', st, 'target', changed), nf('Saved so far (£)', st, 'current', () => { changed(); recordHistory(); }),
      tf('Target date', st, 'date', changed, { type: 'date' }), nf('Or: I can save per month (£)', st, 'monthly', changed)), more(nf('Interest (AER %)', st, 'aer', changed))), res);
    update();
  }
});

/* ---------- Fuel cost ---------- */
const UK_GAL = 4.54609;
CALC.fuel = function ({ distance, dunit = 'mi', economy, eunit = 'mpg', price, ret = false, people = 1, extras = 0 }) {
  let km = num(distance) * (dunit === 'mi' ? 1.609344 : 1); if (ret) km *= 2;
  const miles = km / 1.609344;
  let litres = 0;
  if (eunit === 'mpg') litres = num(economy) > 0 ? miles / num(economy) * UK_GAL : 0;
  else litres = km * num(economy) / 100;
  const fuel = litres * num(price) / 100;
  const total = fuel + num(extras);
  return { km, miles, litres, fuel, total, each: total / Math.max(1, Math.round(num(people)) || 1) };
};
tool({
  id: 'fuel', name: 'Fuel cost', group: 'Money', icon: '⛽',
  desc: 'Cost of a drive from distance, fuel economy and pump price – and split it with passengers.',
  render(root) {
    const [st, save] = persisted('fuel', { distance: '50', dunit: 'mi', economy: '45', eunit: 'mpg', price: '', ret: true, people: '1', extras: '' });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res);
      if (!has(st.price)) { res.appendChild(card(null, h('p', { class: 'muted' }, 'Enter the pump price to see the cost.'))); return; }
      const r = CALC.fuel(st);
      res.appendChild(card('Trip cost', stats(stat('Total', gbp(r.total), 'hero'), stat('Per person', gbp(r.each)), stat('Fuel used', fmt(r.litres, 1) + ' L'), stat('Distance', fmt(r.miles, 0) + ' mi / ' + fmt(r.km, 0) + ' km')), num(st.people) > 1 ? shareRow(() => `Fuel for the trip: ${gbp(r.total)} (${fmt(r.miles, 0)} miles${st.ret ? ' return' : ''}). Split ${Math.round(num(st.people))} ways = ${gbp(r.each)} each.`, 'Fuel cost') : null));
    }
    root.append(card('Trip', grid(nf('Distance', st, 'distance', changed), sf('Unit', st, 'dunit', [['mi', 'miles'], ['km', 'km']], changed),
      nf('Fuel economy', st, 'economy', changed, { hint: 'mpg – or switch to L/100km under More options' }), nf('Pump price (p/litre)', st, 'price', changed, { ph: 'e.g. 139.9' }), nf('People sharing', st, 'people', changed, { min: 1, stepper: true })),
      h('div', { style: 'margin-top:10px' }, cf('Return trip (double the distance)', st, 'ret', changed)),
      more(sf('Economy unit', st, 'eunit', [['mpg', 'mpg (UK)'], ['l100', 'L/100km']], changed), nf('Parking / tolls (£)', st, 'extras', changed, { ph: '0' }))), res);
    update();
  }
});

/* ---------- Unit price comparison ---------- */
const UNITS_UP = { g: ['mass', 1], kg: ['mass', 1000], ml: ['vol', 1], l: ['vol', 1000], cl: ['vol', 10], each: ['each', 1] };
CALC.unitPrice = function (rows) {
  const out = rows.map(r => {
    const u = UNITS_UP[r.unit] || UNITS_UP.each; const qty = num(r.count || 1) * num(r.size) * u[1];
    return { ...r, dim: u[0], per: qty > 0 && num(r.price) > 0 ? num(r.price) / qty : NaN };
  });
  const best = {}; out.forEach(r => { if (isFinite(r.per) && (!(r.dim in best) || r.per < best[r.dim])) best[r.dim] = r.per; });
  out.forEach(r => { r.rel = isFinite(r.per) ? r.per / best[r.dim] - 1 : NaN; });
  return out;
};
tool({
  id: 'unitprice', name: 'Unit price compare', group: 'Money', icon: '⚖️',
  desc: 'Which pack is actually cheaper? Compares price per kg, litre or item.',
  render(root) {
    const [st, save] = persisted('unitprice', { rows: [{ name: 'Small', price: '1.50', count: '1', size: '400', unit: 'g' }, { name: 'Big', price: '3.20', count: '1', size: '1', unit: 'kg' }] });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res);
      const rows = CALC.unitPrice(st.rows).filter(r => isFinite(r.per));
      if (!rows.length) return;
      res.appendChild(card('Results', h('div', { class: 'list-out' }, rows.sort((a, b) => a.dim.localeCompare(b.dim) || a.per - b.per).map(r => {
        const label = r.dim === 'mass' ? `${gbp(r.per * 1000)}/kg · ${gbp(r.per * 100)}/100g` : r.dim === 'vol' ? `${gbp(r.per * 1000)}/litre · ${gbp(r.per * 100)}/100ml` : `${gbp(r.per)} each`;
        return h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 't' }, r.name || 'Item'), h('div', { class: 's' }, label)),
          r.rel < 0.0005 ? pill('Best value', 'good') : pill('+' + pct(r.rel, 0), 'bad'));
      }))));
    }
    root.append(card('Items', listEditor({ rows: st.rows, onChange: changed, addLabel: 'Add item', make: () => ({ name: '', price: '', count: '1', size: '', unit: 'g' }),
      fields: [{ key: 'name', label: 'Item', ph: 'e.g. Brand A' }, { key: 'price', label: 'Price £', type: 'num' }, { key: 'count', label: 'Packs', type: 'num', stepper: true, min: 1 }, { key: 'size', label: 'Size each', type: 'num' },
        { key: 'unit', label: 'Unit', type: 'select', options: [['g', 'g'], ['kg', 'kg'], ['ml', 'ml'], ['cl', 'cl'], ['l', 'litres'], ['each', 'items']] }] }),
      note('For multipacks, set Packs (e.g. 4 × 330ml).')), res);
    update();
  }
});
