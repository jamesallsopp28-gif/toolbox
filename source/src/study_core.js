/* ================= STUDY helpers needed by Home (always loaded) ================= */
const isDue = c => !c.due || c.due <= todayISO();

CALC.revisionPlan = function ({ exams, perDay, start, rest = '' }) {
  const ex = exams.map(e => ({ name: e.name || 'Exam', date: parseISO(e.date), topics: String(e.topics || '').split('\n').map(t => t.trim()).filter(Boolean) })).filter(e => e.date);
  if (!ex.length) return [];
  ex.forEach(e => { e.queue = e.topics.map(t => ({ t, p: 'Learn' })).concat(e.topics.map(t => ({ t, p: 'Review' }))); e.i = 0; });
  const d0 = parseISO(start) || startOfDay(new Date()); const last = new Date(Math.max(...ex.map(e => e.date))); const days = [];
  const slots = Math.max(1, Math.round(num(perDay)));
  for (let d = new Date(d0); d < last; d.setDate(d.getDate() + 1)) {
    const wd = d.toLocaleDateString('en-GB', { weekday: 'short' });
    if (rest && wd === rest) continue;
    const live = ex.filter(e => e.date > d); if (!live.length) continue;
    const sessions = [];
    for (let s = 0; s < slots; s++) {
      const pick = live.slice().sort((a, b) => ((b.queue.length - b.i) / Math.max(1, daysBetween(d, b.date))) - ((a.queue.length - a.i) / Math.max(1, daysBetween(d, a.date))) || a.date - b.date)[0];
      const item = pick.i < pick.queue.length ? pick.queue[pick.i++] : { t: 'Past paper practice', p: 'Practise' };
      sessions.push({ exam: pick.name, topic: item.t, pass: item.p });
    }
    days.push({ date: isoOf(d), sessions });
  }
  return days;
};

const _rp = CALC.revisionPlan; CALC.revisionPlan = o => _rp({ ...o, exams: (o.exams || []).map(e => ({ ...e, topics: String(e.topics || '').replace(/,/g, '\n') })) });

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const wdIndex = d => (d.getDay() + 6) % 7;

CALC.nextClass = function (classes, now = new Date()) {
  const mins = now.getHours() * 60 + now.getMinutes(); const today = wdIndex(now);
  const toMin = t => { const [a, b] = String(t || '0:0').split(':').map(Number); return a * 60 + (b || 0); };
  let best = null;
  for (const c of classes) {
    const wd = WEEKDAYS.indexOf(c.day); if (wd < 0 || !c.start) continue;
    let delta = (wd - today + 7) % 7; if (delta === 0 && toMin(c.end || c.start) <= mins) delta = 7;
    const score = delta * 1440 + toMin(c.start);
    if (!best || score < best.score) best = { ...c, delta, score, now: delta === 0 && toMin(c.start) <= mins && mins < toMin(c.end) };
  }
  return best;
};
