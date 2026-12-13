/* ================= UNI & STUDY ================= */

/* ---------- Degree classification ---------- */
CALC.classify = m => (m >= 70 ? 'First' : m >= 60 ? '2:1' : m >= 50 ? '2:2' : m >= 40 ? 'Third' : 'Below pass');
CALC.degree = function (modules, weights, target) {
  const lv = {};
  for (const m of modules) {
    const c = num(m.credits); if (c <= 0) continue;
    const L = String(m.level || '6'); const o = lv[L] || (lv[L] = { done: 0, sum: 0, rem: 0 });
    if (has(m.mark)) { o.done += c; o.sum += c * num(m.mark); } else o.rem += c;
  }
  let W = 0, a = 0, b = 0, Wc = 0, cur = 0;
  const levels = {};
  for (const L in lv) {
    const o = lv[L], w = num(weights[L]); const tot = o.done + o.rem;
    levels[L] = { avg: o.done ? o.sum / o.done : NaN, done: o.done, rem: o.rem, w };
    if (w <= 0 || tot <= 0) continue;
    W += w; a += w * o.sum / tot; b += w * o.rem / tot;
    if (o.done) { Wc += w; cur += w * o.sum / o.done; }
  }
  const current = Wc ? cur / Wc : NaN;
  const A = W ? a / W : NaN, B = W ? b / W : 0;
  const needed = B > 0 ? (num(target) - A) / B : NaN;
  return { levels, current, needed, remaining: B > 0, finalIfAll: x => A + B * x };
};
tool({
  id: 'degree', name: 'Degree calculator', group: 'Uni & study', icon: '🏅',
  desc: 'Weighted average across modules and levels, your classification, and what you need on the rest.',
  render(root) {
    const [st, save] = persisted('degree', { w4: '0', w5: '25', w6: '75', target: '70', modules: [
      { name: 'Final year project', credits: '40', mark: '', level: '6' }, { name: 'Module', credits: '20', mark: '', level: '6' }, { name: 'Year 2 average', credits: '120', mark: '', level: '5' }] });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res);
      const r = CALC.degree(st.modules, { 4: st.w4, 5: st.w5, 6: st.w6 }, st.target);
      const items = [stat('Current average', isFinite(r.current) ? fmtFixed(r.current, 1) + '%' : '—', 'hero'), stat('Classification so far', isFinite(r.current) ? CALC.classify(r.current) : '—')];
      if (r.remaining) {
        const n = r.needed; let txt, cls = '';
        if (!isFinite(n)) txt = '—'; else if (n <= 0) { txt = 'Already secured'; cls = 'good'; } else if (n > 100) { txt = 'Not reachable'; cls = 'bad'; } else txt = fmtFixed(n, 1) + '%';
        items.push(stat(`Needed on remaining for ${fmt(num(st.target))}%`, h('span', { class: cls }, txt)));
      }
      const lvRows = Object.entries(r.levels).sort().map(([L, o]) => [`Level ${L}`, isFinite(o.avg) ? fmtFixed(o.avg, 1) + '%' : '—', fmt(o.done), fmt(o.rem), fmt(o.w) + '%']);
      res.appendChild(card('Result', stats(...items), fold('By level', table(['', 'Average', 'Credits marked', 'Credits left', 'Weight'], lvRows)),
        note('Boundaries used: First 70, 2:1 60, 2:2 50, Third 40. Universities differ (weightings, discounting the lowest credits, borderline rules) – set the weights from your programme regulations.')));
    }
    root.append(
      card('Level weightings (%)', h('div', { class: 'grid g3' }, nf('Level 4', st, 'w4', changed), nf('Level 5', st, 'w5', changed), nf('Level 6', st, 'w6', changed), nf('Target average', st, 'target', changed))),
      card('Modules', listEditor({ rows: st.modules, onChange: changed, addLabel: 'Add module', make: () => ({ name: '', credits: '20', mark: '', level: '6' }),
        fields: [{ key: 'name', label: 'Module', ph: 'Name' }, { key: 'credits', label: 'Credits', type: 'num' }, { key: 'mark', label: 'Mark %', type: 'num', ph: 'blank = not yet', max: 100 }, { key: 'level', label: 'Level', type: 'select', options: [['4', 'L4'], ['5', 'L5'], ['6', 'L6'], ['7', 'L7']] }] }),
        note('Leave the mark blank for modules you have not finished – they are used for the "needed" figure.')),
      res);
    update();
  }
});

/* ---------- Countdowns (one-off deadlines and recurring dates) ---------- */
CALC.nextOccurrence = function (iso, from = new Date()) {
  const d = parseISO(iso); if (!d) return null; const f = startOfDay(from);
  for (let y = f.getFullYear(); y <= f.getFullYear() + 1; y++) {
    const last = new Date(y, d.getMonth() + 1, 0).getDate();
    const c = new Date(y, d.getMonth(), Math.min(d.getDate(), last));
    if (c >= f) return c;
  }
  return null;
};
function countdownTool({ id, name, icon, group, desc, recurring }) {
  tool({
    id, name, icon, group, desc,
    render(root) {
      const [st, save] = persisted(id, { items: [] });
      const res = out(); const changed = () => { save(); update(); };
      function update() {
        clear(res);
        const now = new Date();
        const rows = st.items.filter(i => parseISO(i.date)).map(i => {
          if (recurring) {
            const next = CALC.nextOccurrence(i.date); const orig = parseISO(i.date); const yrs = next.getFullYear() - orig.getFullYear();
            return { ...i, when: next, days: daysBetween(now, next), yrs };
          }
          const d = parseISO(i.date); if (i.time && /^\d\d:\d\d/.test(i.time)) { const [hh, mm] = i.time.split(':'); d.setHours(+hh, +mm); } else d.setHours(23, 59);
          return { ...i, when: d, days: daysBetween(now, d), ms: d - now };
        }).sort((a, b) => a.when - b.when);
        const live = recurring ? rows : rows.filter(r => !r.done);
        const upcoming = live.filter(r => recurring || r.ms >= 0);
        const overdue = recurring ? [] : live.filter(r => r.ms < 0);
        const done = recurring ? [] : rows.filter(r => r.done);
        if (!rows.length) return;
        const first = upcoming[0];
        if (first) {
          const big = first.days === 0 ? 'Today' : first.days === 1 ? 'Tomorrow' : plural(first.days, 'day');
          res.appendChild(card(null, stats(stat(`Next: ${first.name || 'Untitled'}`, big, 'hero'),
            !recurring && first.ms < 2 * DAY ? stat('Hours left', fmt(first.ms / 3600000, 1)) : stat('Date', DFMT.format(first.when)))));
        }
        const itemEl = r => {
          let sub = DFMT.format(r.when) + (r.time ? ' ' + r.time : '');
          if (recurring && r.yrs > 0) sub += ` · ${r.kind === 'Birthday' ? 'turns ' + r.yrs : plural(r.yrs, 'year')}`;
          let right;
          if (!recurring && r.ms < 0) right = pill(`${plural(-r.days, 'day')} overdue`, 'bad');
          else right = h('span', { class: r.days <= 7 ? 'warn' : '' }, r.days === 0 ? 'today' : `${plural(r.days, 'day')}`);
          return h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 't' }, (recurring ? ({ Birthday: '🎂 ', Anniversary: '💞 ' }[r.kind] || '📅 ') : '') + (r.name || 'Untitled')), h('div', { class: 's' }, sub)), h('div', { class: 'r' }, right), calBtn(() => calEv(r)));
        };
        const calEv = r => recurring ? { title: (r.kind === 'Birthday' ? '🎂 ' : r.kind === 'Anniversary' ? '💞 ' : '') + (r.name || 'Date'), date: parseISO(r.date), rrule: 'FREQ=YEARLY', remindDays: 3 } : { title: r.name || 'Deadline', date: parseISO(r.date), time: r.time, remindDays: 1 };
        if (overdue.length) res.appendChild(card('Overdue', h('div', { class: 'list-out' }, overdue.map(itemEl))));
        if (upcoming.length) res.appendChild(card('Coming up', h('div', { class: 'list-out' }, upcoming.map(itemEl)), h('div', { class: 'btn-row' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: () => addToCalendar(upcoming.map(calEv), recurring ? 'birthdays-and-dates' : 'deadlines') }, `📅 Add all ${upcoming.length} to calendar`))));
        if (done.length) res.appendChild(card(null, h('p', { class: 'muted small', style: 'margin:0' }, `✓ ${plural(done.length, 'item')} marked done`)));
      }
      const fields = recurring
        ? [{ key: 'name', label: 'What', ph: 'e.g. Mum’s birthday' }, { key: 'date', label: 'Original date', type: 'date' }, { key: 'kind', label: 'Type', type: 'select', options: ['Birthday', 'Anniversary', 'Other'] }]
        : [{ key: 'name', label: 'What', ph: 'e.g. Thermofluids exam' }, { key: 'date', label: 'Date', type: 'date', future: true }, { key: 'time', label: 'Time (optional)', type: 'time' }, { key: 'done', label: 'Done', type: 'check' }];
      root.append(card(recurring ? 'Dates' : 'Deadlines & exams', listEditor({ rows: st.items, fields, onChange: changed, addLabel: recurring ? 'Add date' : 'Add deadline',
        empty: recurring ? 'Add birthdays and anniversaries. Use the real year to see ages and years together.' : 'Add exams, coursework hand-ins and other deadlines.',
        make: () => recurring ? { name: '', date: '', kind: 'Birthday' } : { name: '', date: '', time: '', done: false } })), res);
      update();
      const t = setInterval(update, 60000);
      return () => clearInterval(t);
    }
  });
}
countdownTool({ id: 'deadlines', name: 'Deadlines & exams', icon: '⏳', group: 'Uni & study', desc: 'Countdowns to exams, hand-ins and anything with a due date.', recurring: false });

/* ---------- Pomodoro ---------- */
const POMO = { st: null, save: null };
tool({
  id: 'pomodoro', name: 'Focus timer', group: 'Uni & study', icon: '🍅',
  desc: 'Pomodoro timer: focus blocks with short and long breaks.',
  render(root) {
    if (!POMO.st) [POMO.st, POMO.save] = persisted('pomodoro', { focus: '25', short: '5', long: '15', every: '4', auto: false, phase: 'focus', running: false, endAt: 0, remaining: 25 * 60000, round: 0, day: todayISO(), count: 0 });
    const st = POMO.st, save = POMO.save;
    const dur = p => Math.max(1, num(st[p === 'focus' ? 'focus' : p === 'short' ? 'short' : 'long'])) * 60000;
    const LABEL = { focus: 'Focus', short: 'Short break', long: 'Long break' };
    if (st.day !== todayISO()) { st.day = todayISO(); st.count = 0; }
    const timeEl = h('div', { class: 'timer' }), phaseEl = h('div', { class: 'phase' }), countEl = h('p', { class: 'muted small', style: 'text-align:center;margin-top:8px' });
    const R = 92, C = 2 * Math.PI * R;
    const prog = svg('circle', { cx: 110, cy: 110, r: R, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 10, 'stroke-linecap': 'round', 'stroke-dasharray': C, transform: 'rotate(-90 110 110)' });
    const ring = svg('svg', { viewBox: '0 0 220 220', width: 220, height: 220, class: 'ring' }, svg('circle', { cx: 110, cy: 110, r: R, fill: 'none', stroke: 'var(--surface2)', 'stroke-width': 10 }), prog);
    const playBtn = h('button', { class: 'btn', type: 'button', style: 'min-width:120px' });
    const left = () => st.running ? st.endAt - Date.now() : st.remaining;
    function advance(completed) {
      if (st.phase === 'focus') { if (completed) st.count++; st.round++; st.phase = st.round % Math.max(1, num(st.every)) === 0 ? 'long' : 'short'; }
      else st.phase = 'focus';
      st.remaining = dur(st.phase);
      if (completed && st.auto) { st.running = true; st.endAt = Date.now() + st.remaining; } else st.running = false;
      save();
    }
    function paint() {
      const l = Math.max(0, left()); const s = Math.ceil(l / 1000);
      timeEl.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
      phaseEl.textContent = LABEL[st.phase] + (!st.running && l < dur(st.phase) - 500 ? ' · paused' : '');
      prog.setAttribute('stroke-dashoffset', String(C * (1 - l / dur(st.phase))));
      playBtn.textContent = st.running ? 'Pause' : (l < dur(st.phase) ? 'Resume' : 'Start');
      countEl.textContent = `Focus sessions today: ${st.count}`;
    }
    function tick() { if (st.running && st.endAt - Date.now() <= 0) { beep(3); advance(true); } paint(); }
    playBtn.onclick = () => {
      beep(0); // unlock audio on iOS
      if (st.running) { st.remaining = Math.max(0, st.endAt - Date.now()); st.running = false; }
      else { st.endAt = Date.now() + st.remaining; st.running = true; }
      save(); paint();
    };
    const settingsChanged = () => { if (!st.running) st.remaining = dur(st.phase); save(); paint(); };
    if (st.running && st.endAt - Date.now() <= 0) advance(true);
    root.append(card(null, ring, h('div', { style: 'margin-top:-148px;height:148px;position:relative' }, timeEl, phaseEl), h('div', { style: 'height:12px' }),
      h('div', { class: 'btn-row', style: 'justify-content:center' }, playBtn,
        h('button', { class: 'btn ghost', type: 'button', onclick: () => { advance(false); paint(); } }, 'Skip'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => { st.phase = 'focus'; st.round = 0; st.running = false; st.remaining = dur('focus'); save(); paint(); } }, 'Reset')), countEl),
      card('Settings (minutes)', h('div', { class: 'grid g3' }, nf('Focus', st, 'focus', settingsChanged, { stepper: true, min: 1, stepBy: 5 }), nf('Short break', st, 'short', settingsChanged, { stepper: true, min: 1 }), nf('Long break', st, 'long', settingsChanged, { stepper: true, min: 1, stepBy: 5 }), nf('Long break every', st, 'every', settingsChanged, { stepper: true, min: 1 })),
        h('div', { style: 'margin-top:10px' }, cf('Start the next block automatically', st, 'auto', () => save())),
        note('Keep the app open for the alarm to sound – your phone may pause it in the background. The time stays correct either way.')));
    paint();
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }
});
