/* ================= UNI & STUDY (part 2) ================= */

/* ---------- Flashcards with spaced repetition ---------- */
CALC.srs = function (c, rating, today = todayISO()) {
  const o = Object.assign({ ivl: 0, ease: 2.5, reps: 0 }, c);
  if (rating === 0) { o.ivl = 0; o.ease = Math.max(1.3, o.ease - 0.2); o.reps = 0; }
  else if (rating === 1) { o.ivl = Math.max(1, Math.round(o.ivl * 1.2)); o.ease = Math.max(1.3, o.ease - 0.15); o.reps++; }
  else if (rating === 2) { o.ivl = o.reps === 0 ? 1 : o.reps === 1 ? 3 : Math.round(o.ivl * o.ease); o.reps++; }
  else { o.ivl = o.reps === 0 ? 4 : Math.round(Math.max(1, o.ivl) * o.ease * 1.3); o.ease += 0.15; o.reps++; }
  const d = parseISO(today); d.setDate(d.getDate() + o.ivl); o.due = isoOf(d);
  return o;
};
const isDue = c => !c.due || c.due <= todayISO();
tool({
  id: 'flashcards', name: 'Flashcards', group: 'Uni & study', icon: '🃏',
  desc: 'Revision cards with spaced repetition – you see each card again just before you would forget it.',
  render(root) {
    const [st, save] = persisted('flashcards', { decks: [] });
    let view = 'decks', deck = null, queue = [], flipped = false;
    const ivlLabel = (c, r) => { const n = CALC.srs(c, r).ivl; return n === 0 ? 'again now' : n === 1 ? '1 day' : n < 30 ? n + ' days' : Math.round(n / 30) + ' mo'; };
    function decksView() {
      clear(root);
      const nm = { name: '' };
      root.append(card('New deck', h('div', { style: 'display:flex;gap:8px' }, bind(nm, 'name', null, { type: 'text', placeholder: 'e.g. Thermofluids' }),
        h('button', { class: 'btn', type: 'button', onclick: () => { if (!nm.name.trim()) return; st.decks.push({ id: uid(), name: nm.name.trim(), cards: [] }); save(); decksView(); } }, 'Create'))));
      if (!st.decks.length) { root.append(note('Make a deck per module, add cards (question → answer), then study the due ones each day.')); return; }
      root.append(h('div', { class: 'list-out' }, st.decks.map(d => {
        const due = d.cards.filter(isDue).length;
        return h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 't' }, d.name), h('div', { class: 's' }, `${plural(d.cards.length, 'card')} · ${due} due`)),
          h('button', { class: 'btn sm', type: 'button', disabled: !due, onclick: () => { deck = d; queue = d.cards.filter(isDue).sort(() => Math.random() - .5); flipped = false; studyView(); } }, 'Study'),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { deck = d; cardsView(); } }, 'Cards'));
      })));
    }
    function studyView() {
      clear(root);
      const head = h('div', { class: 'btn-row', style: 'margin:0 0 12px;align-items:center' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: decksView }, '‹ Decks'), h('span', { class: 'muted small' }, `${deck.name} · ${queue.length} left`));
      if (!queue.length) { root.append(head, card(null, h('h3', null, 'All done for today 🎉'), h('p', { class: 'muted' }, 'Come back tomorrow for the next due cards.'))); save(); return; }
      const c = queue[0];
      const rate = r => { const upd = CALC.srs(c, r); Object.assign(c, upd); queue.shift(); if (r === 0) queue.push(c); flipped = false; save(); studyView(); };
      root.append(head, h('div', { class: 'flash', onclick: () => { if (!flipped) { flipped = true; studyView(); } } },
        h('div', { class: 'flash-q' }, c.f), flipped ? h('div', { class: 'flash-a' }, c.b) : h('div', { class: 'muted small', style: 'margin-top:18px' }, 'Tap to show the answer')),
        flipped ? h('div', { class: 'grid', style: 'grid-template-columns:repeat(4,1fr);gap:6px;margin-top:12px' }, [['Again', 0, 'danger'], ['Hard', 1, 'ghost'], ['Good', 2, ''], ['Easy', 3, 'soft']].map(([l, r, cls]) =>
          h('button', { class: 'btn sm ' + cls, type: 'button', style: 'flex-direction:column;gap:0;min-height:52px', onclick: () => rate(r) }, l, h('span', { class: 'tiny', style: 'opacity:.8;font-weight:500' }, ivlLabel(c, r))))) : null);
    }
    function cardsView() {
      clear(root);
      const f = { f: '', b: '' }; const bulk = h('textarea', { placeholder: 'Bulk add: one card per line\nQuestion | Answer', style: 'min-height:90px' });
      const list = h('div', { class: 'list-out' });
      const drawList = () => { clear(list); deck.cards.slice().reverse().forEach(c => list.append(h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 't' }, c.f), h('div', { class: 's' }, c.b + (c.due ? ' · due ' + c.due : ' · new'))),
        h('button', { class: 'icon-btn del', type: 'button', style: 'margin:0', 'aria-label': 'Delete card', onclick: () => { const i = deck.cards.indexOf(c); deck.cards.splice(i, 1); save(); drawList(); undoable('Card deleted', () => { deck.cards.splice(i, 0, c); save(); drawList(); }); } }, '✕')))); };
      root.append(h('div', { class: 'btn-row', style: 'margin:0 0 12px' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: decksView }, '‹ Decks'),
        h('button', { class: 'btn danger sm', type: 'button', onclick: async () => { if (await ask(`Delete the deck "${deck.name}" and its ${deck.cards.length} cards?`, 'Delete')) { st.decks.splice(st.decks.indexOf(deck), 1); save(); decksView(); } } }, 'Delete deck')),
        card('Add card', grid(tf('Front (question)', f, 'f', null), tf('Back (answer)', f, 'b', null)), h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: () => { if (!f.f.trim()) return; deck.cards.push({ id: uid(), f: f.f.trim(), b: f.b.trim() }); save(); cardsView(); } }, 'Add')),
          h('div', { style: 'height:10px' }), bulk, h('div', { class: 'btn-row' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { let n = 0; bulk.value.split('\n').forEach(l => { const [q, ...a] = l.split(/\s*[|\t]\s*/); if (q && q.trim()) { deck.cards.push({ id: uid(), f: q.trim(), b: a.join(' | ').trim() }); n++; } }); save(); toast(`Added ${n}`); cardsView(); } }, 'Add all'))),
        card(`${deck.name} (${deck.cards.length})`, list));
      drawList();
    }
    decksView();
  }
});

/* ---------- Revision planner ---------- */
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
tool({
  id: 'revision', name: 'Revision planner', group: 'Uni & study', icon: '🗓️',
  desc: 'Spreads every topic across the days before each exam – learn, then review, then past papers.',
  render(root) {
    const [st, save] = persisted('revision', { exams: [{ name: '', date: '', topics: '' }], perDay: '3', start: todayISO(), rest: 'Sun', done: {}, all: false });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res);
      const plan = CALC.revisionPlan(st); if (!plan.length) { res.appendChild(note('Add an exam with a date and a list of topics (one per line).')); return; }
      const today = todayISO(); const total = plan.reduce((a, d) => a + d.sessions.length, 0);
      const doneN = plan.reduce((a, d) => a + d.sessions.filter(s => st.done[`${d.date}|${s.exam}|${s.topic}|${s.pass}`]).length, 0);
      const dayEl = d => h('div', { class: 'card', style: d.date === today ? 'border-color:var(--accent)' : null }, h('h3', null, (d.date === today ? 'Today · ' : '') + DFMT.format(parseISO(d.date))),
        h('div', { class: 'list-out' }, d.sessions.map(s => { const k = `${d.date}|${s.exam}|${s.topic}|${s.pass}`; const o = { v: !!st.done[k] };
          return h('label', { class: 'item', style: 'cursor:pointer' }, bind(o, 'v', () => { if (o.v) st.done[k] = 1; else delete st.done[k]; save(); update(); }, { type: 'checkbox' }),
            h('div', { class: 'grow' }, h('div', { class: 't', style: o.v ? 'text-decoration:line-through;opacity:.6' : null }, s.topic), h('div', { class: 's' }, `${s.exam} · ${s.pass}`))); })));
      const upcoming = plan.filter(d => d.date >= today); const shown = st.all ? upcoming : upcoming.slice(0, 7);
      res.append(card(null, stats(stat('Sessions done', `${doneN} / ${total}`, 'hero'), stat('Days of revision', String(plan.length))), bar(doneN / total)), ...shown.map(dayEl),
        upcoming.length > 7 ? h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { st.all = !st.all; save(); update(); } }, st.all ? 'Show less' : `Show all ${upcoming.length} days`) : null);
    }
    root.append(card('Exams', listEditor({ rows: st.exams, onChange: changed, addLabel: 'Add exam', make: () => ({ name: '', date: '', topics: '' }),
      fields: [{ key: 'name', label: 'Exam', ph: 'e.g. Thermofluids' }, { key: 'date', label: 'Date', type: 'date' }, { key: 'topics', label: 'Topics (comma or new line)', type: 'text', wide: true, ph: 'e.g. Pipe flow, Heat exchangers, Cycles' }] }),
      note('Tip: separate topics with commas.')),
      card('Schedule', h('div', { class: 'grid g3' }, nf('Sessions per day', st, 'perDay', changed), tf('Start', st, 'start', changed, { type: 'date' }), sf('Day off', st, 'rest', [['', 'None'], 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], changed))), res);
    update();
  }
});
// allow comma-separated topics too
const _rp = CALC.revisionPlan; CALC.revisionPlan = o => _rp({ ...o, exams: (o.exams || []).map(e => ({ ...e, topics: String(e.topics || '').replace(/,/g, '\n') })) });

/* ---------- Timetable ---------- */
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
tool({
  id: 'timetable', name: 'Timetable', group: 'Uni & study', icon: '🏫',
  desc: 'Your weekly lectures, labs and shifts – with what is on now and next.',
  render(root) {
    const [st, save] = persisted('timetable', { classes: [] });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res); if (!st.classes.length) return;
      const nx = CALC.nextClass(st.classes);
      if (nx) res.appendChild(card(null, stats(stat(nx.now ? 'On now' : 'Next', nx.title || 'Class', 'hero'), stat('When', (nx.delta === 0 ? 'Today' : nx.delta === 1 ? 'Tomorrow' : nx.day) + ' ' + nx.start + (nx.end ? '–' + nx.end : '')), nx.room ? stat('Where', nx.room) : null)));
      for (const d of WEEKDAYS) {
        const cs = st.classes.filter(c => c.day === d).sort((a, b) => String(a.start).localeCompare(b.start)); if (!cs.length) continue;
        const isToday = WEEKDAYS[wdIndex(new Date())] === d;
        res.appendChild(card((isToday ? 'Today · ' : '') + ({ Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' })[d], h('div', { class: 'list-out' }, cs.map(c => h('div', { class: 'item' },
          h('div', { class: 'num', style: 'font-weight:700;width:92px;flex:none;font-size:14px' }, c.start + (c.end ? '–' + c.end : '')), h('div', { class: 'grow' }, h('div', { class: 't' }, c.title || 'Class'), h('div', { class: 's' }, [c.kind, c.room].filter(Boolean).join(' · '))),
          calBtn(() => { const n = new Date(); const delta = (WEEKDAYS.indexOf(c.day) - wdIndex(n) + 7) % 7; const dt = new Date(n.getFullYear(), n.getMonth(), n.getDate() + delta); const [a, b] = c.start.split(':').map(Number), [e1, e2] = (c.end || c.start).split(':').map(Number);
            return { title: c.title || 'Class', date: dt, time: c.start, minutes: Math.max(15, e1 * 60 + e2 - a * 60 - b), rrule: 'FREQ=WEEKLY', notes: c.room ? 'Room: ' + c.room : '', remindDays: null }; }))))));
      }
    }
    root.append(card('Classes', listEditor({ rows: st.classes, onChange: changed, addLabel: 'Add class', empty: 'Add each weekly lecture, lab, seminar or work shift.', make: () => ({ day: 'Mon', start: '09:00', end: '10:00', title: '', kind: 'Lecture', room: '' }),
      fields: [{ key: 'title', label: 'Title', ph: 'e.g. Thermofluids' }, { key: 'day', label: 'Day', type: 'select', options: WEEKDAYS }, { key: 'start', label: 'Start', type: 'time' }, { key: 'end', label: 'End', type: 'time' },
        { key: 'kind', label: 'Type', type: 'select', options: ['Lecture', 'Lab', 'Seminar', 'Tutorial', 'Work', 'Other'] }, { key: 'room', label: 'Room', ph: 'e.g. P335' }] })), res);
    update();
  }
});

/* ---------- Reference generator (APA 7 and BU Harvard) ---------- */
CALC.authors = function (raw, style) {
  const list = String(raw || '').split(/\n|;/).map(s => s.trim()).filter(Boolean);
  const fmtA = a => { if (!a.includes(',')) return a; const [sur, rest] = a.split(',').map(s => s.trim()); const ini = rest.split(/[\s.]+/).filter(Boolean).map(x => x[0].toUpperCase() + '.').join(' '); return `${sur}, ${ini}`; };
  const f = list.map(fmtA);
  if (!f.length) return '';
  if (style === 'apa') { if (f.length === 1) return f[0]; if (f.length <= 20) return f.slice(0, -1).join(', ') + ', & ' + f[f.length - 1]; return f.slice(0, 19).join(', ') + ', … ' + f[f.length - 1]; }
  if (f.length === 1) return f[0]; return f.slice(0, -1).join(', ') + ' and ' + f[f.length - 1];
};
CALC.cite = function (r, style) {
  const sur = String(r.authors || '').split(/\n|;/).map(s => s.trim()).filter(Boolean).map(a => a.split(',')[0].trim());
  const who = !sur.length ? (r.title || 'Anon.') : sur.length === 1 ? sur[0] : sur.length === 2 ? sur.join(style === 'apa' ? ' & ' : ' and ') : sur[0] + ' et al.';
  return style === 'apa' ? `(${who}, ${r.year || 'n.d.'})` : `(${who} ${r.year || 'n.d.'})`;
};
CALC.reference = function (r, style) {
  const A = CALC.authors(r.authors, style) || '', Y = r.year || 'n.d.', I = t => `<i>${esc(t)}</i>`, doi = r.doi ? (/^https?:/.test(r.doi) ? r.doi : 'https://doi.org/' + r.doi.replace(/^doi:\s*/i, '')) : '';
  const acc = r.accessed ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(parseISO(r.accessed) || new Date()) : '';
  const ed = r.edition && r.edition !== '1' ? r.edition + (/\D$/.test(r.edition) ? '' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[r.edition.slice(-1)] || 'th')) + ' ed.' : '';
  let s;
  if (style === 'apa') {
    const auth = A ? esc(A) + (A.endsWith('.') ? '' : '.') : '';
    if (r.type === 'book') s = `${auth} (${esc(Y)}). ${I(r.title)}${ed ? ` (${ed})` : ''}. ${esc(r.publisher || '')}.${doi ? ' ' + esc(doi) : ''}`;
    else if (r.type === 'journal') s = `${auth} (${esc(Y)}). ${esc(r.title)}. ${I(r.journal || '')}${r.volume ? ', ' + I(r.volume) : ''}${r.issue ? `(${esc(r.issue)})` : ''}${r.pages ? ', ' + esc(r.pages) : ''}.${doi ? ' ' + esc(doi) : r.url ? ' ' + esc(r.url) : ''}`;
    else if (r.type === 'report') s = `${auth} (${esc(Y)}). ${I(r.title)}${r.number ? ` (${esc(r.number)})` : ''}. ${esc(r.publisher || '')}.${r.url ? ' ' + esc(r.url) : ''}`;
    else s = `${auth || I(r.title) + '.'} (${esc(Y)}). ${A ? I(r.title) + '. ' : ''}${esc(r.site || '')}${r.site ? '. ' : ''}${esc(r.url || '')}`;
  } else {
    const auth = A ? esc(A) + ',' : '';
    if (r.type === 'book') s = `${auth} ${esc(Y)}. ${I(r.title)}.${ed ? ' ' + ed : ''} ${r.place ? esc(r.place) + ': ' : ''}${esc(r.publisher || '')}.`;
    else if (r.type === 'journal') s = `${auth} ${esc(Y)}. ${esc(r.title)}. ${I(r.journal || '')}${r.volume ? ', ' + esc(r.volume) : ''}${r.issue ? ` (${esc(r.issue)})` : ''}${r.pages ? ', ' + esc(r.pages) : ''}.${r.url || doi ? ` Available from: ${esc(doi || r.url)}${acc ? ` [Accessed ${acc}]` : ''}.` : ''}`;
    else if (r.type === 'report') s = `${auth} ${esc(Y)}. ${I(r.title)}.${r.number ? ' ' + esc(r.number) + '.' : ''} ${r.place ? esc(r.place) + ': ' : ''}${esc(r.publisher || '')}.${r.url ? ` Available from: ${esc(r.url)}${acc ? ` [Accessed ${acc}]` : ''}.` : ''}`;
    else s = `${auth || esc(r.site || 'Anon.') + ','} ${esc(Y)}. ${I(r.title)} [online]. ${r.place ? esc(r.place) + ': ' : ''}${esc(r.site || '')}${r.site ? '. ' : ''}Available from: ${esc(r.url || '')}${acc ? ` [Accessed ${acc}]` : ''}.`;
  }
  return s.replace(/\s+/g, ' ').replace(/\s\./g, '.').replace(/\.\./g, '.').trim();
};
function esc(t) { return String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
const stripTags = s => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
async function copyRich(html) {
  try { if (window.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([stripTags(html.replace(/<br>|<\/p>/g, '\n'))], { type: 'text/plain' }) })]); toast('Copied with italics'); return; } } catch (e) {}
  try { await navigator.clipboard.writeText(stripTags(html.replace(/<br>|<\/p>/g, '\n'))); toast('Copied'); } catch (e) { toast('Copy not available'); }
}
tool({
  id: 'references', name: 'Reference generator', group: 'Uni & study', icon: '📚',
  desc: 'Build a reference list in APA 7 or BU Harvard: books, journal articles, websites, reports and standards.',
  render(root) {
    const [st, save] = persisted('references', { style: 'apa', refs: [], draft: { type: 'book', authors: '', year: '', title: '' } });
    const form = h('div'), preview = h('div'), listBox = h('div');
    const FIELDS = { book: ['authors', 'year', 'title', 'edition', 'place', 'publisher', 'doi'], journal: ['authors', 'year', 'title', 'journal', 'volume', 'issue', 'pages', 'doi', 'url', 'accessed'], website: ['authors', 'year', 'title', 'site', 'url', 'accessed'], report: ['authors', 'year', 'title', 'number', 'place', 'publisher', 'url', 'accessed'] };
    const LBL = { authors: ['Authors (one per line: Surname, First name – or an organisation)', 'textarea'], year: ['Year'], title: ['Title'], edition: ['Edition (e.g. 3)'], place: ['Place of publication (Harvard)'], publisher: ['Publisher / organisation'], doi: ['DOI'], journal: ['Journal name'], volume: ['Volume'], issue: ['Issue'], pages: ['Pages (e.g. 12–19)'], url: ['URL'], accessed: ['Date accessed', 'date'], site: ['Website name'], number: ['Report / standard number (e.g. BS EN ISO 286-1:2010)'] };
    const d = st.draft;
    function drawForm() {
      clear(form);
      form.append(seg([['book', 'Book'], ['journal', 'Journal'], ['website', 'Website'], ['report', 'Report / standard']], d.type, v => { d.type = v; save(); drawForm(); }));
      const g = h('div', { class: 'grid' });
      for (const k of FIELDS[d.type]) {
        const [label, type] = LBL[k];
        if (type === 'textarea') { const ta = h('textarea', { style: 'min-height:70px', placeholder: 'Smith, John\nJones, A. B.' }); ta.value = d[k] || ''; ta.addEventListener('input', () => { d[k] = ta.value; save(); drawPreview(); }); g.append(field(label, ta, null, 'wide')); }
        else g.append(field(label, bind(d, k, () => { save(); drawPreview(); }, { type: type || 'text' }), null, k === 'title' ? 'wide' : null));
      }
      form.append(g); drawPreview();
    }
    function drawPreview() {
      clear(preview); if (!d.title) return;
      const html = CALC.reference(d, st.style);
      preview.append(h('div', { class: 'ref', html }), h('p', { class: 'small muted' }, 'In text: ' + CALC.cite(d, st.style)),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn', type: 'button', onclick: () => { st.refs.push(clone(d)); st.draft = { type: d.type, authors: '', year: '', title: '' }; save(); route(); } }, 'Add to list'), h('button', { class: 'btn ghost sm', type: 'button', onclick: () => copyRich(html) }, 'Copy')));
    }
    function drawList() {
      clear(listBox); if (!st.refs.length) return;
      const items = st.refs.map((r, i) => ({ r, i, html: CALC.reference(r, st.style) })).sort((a, b) => stripTags(a.html).localeCompare(stripTags(b.html)));
      listBox.append(card(`Reference list (${items.length})`, h('div', { class: 'list-out' }, items.map(({ r, i, html }) => h('div', { class: 'item', style: 'align-items:flex-start' }, h('div', { class: 'grow ref', html }),
        h('button', { class: 'icon-btn del', type: 'button', style: 'margin:0', 'aria-label': 'Remove', onclick: () => { const [gone] = st.refs.splice(i, 1); save(); drawList(); undoable('Removed', () => { st.refs.splice(i, 0, gone); save(); drawList(); }); } }, '✕')))),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn soft sm', type: 'button', onclick: () => copyRich(items.map(x => `<p>${x.html}</p>`).join('')) }, 'Copy whole list'))));
    }
    root.append(card(null, sf('Style', st, 'style', [['apa', 'APA 7th (BU default since 2025)'], ['harvard', 'BU Harvard']], () => { save(); drawPreview(); drawList(); }),
      note('Check your assignment brief for the style. Always check generated references against your university guide.')), card('New reference', form, preview), listBox);
    drawForm(); drawList();
  }
});

/* ---------- Thermofluids formulas ---------- */
const FLUIDS = { water20: ['Water 20 °C', 998.2, 1.002e-3], water60: ['Water 60 °C', 983.2, 0.466e-3], air20: ['Air 20 °C', 1.204, 1.825e-5], oil46: ['Hydraulic oil VG46 40 °C', 870, 0.040], custom: ['Custom', null, null] };
const ROUGH = { 0.0015: 'Drawn tube / PVC / copper (0.0015 mm)', 0.045: 'Commercial steel (0.045 mm)', 0.15: 'Galvanised iron (0.15 mm)', 0.26: 'Cast iron (0.26 mm)', 1: 'Concrete (≈1 mm)' };
CALC.reynolds = (rho, v, D, mu) => rho * v * D / mu;
CALC.friction = function (Re, relRough) {
  if (Re <= 0) return NaN; if (Re < 2300) return 64 / Re;
  let f = 0.25 / Math.pow(Math.log10(relRough / 3.7 + 5.74 / Math.pow(Re, 0.9)), 2);
  for (let i = 0; i < 30; i++) f = Math.pow(-2 * Math.log10(relRough / 3.7 + 2.51 / (Re * Math.sqrt(f))), -2);
  return f;
};
CALC.pipe = function ({ fluid, rho, mu, D, Q, L, eps }) {
  const F = FLUIDS[fluid] || FLUIDS.water20; const r = F[1] ?? num(rho), m = F[2] ?? num(mu);
  const d = num(D) / 1000, q = num(Q) / 60000, A = Math.PI * d * d / 4, v = q / A, Re = CALC.reynolds(r, v, d, m);
  const f = CALC.friction(Re, num(eps) / 1000 / d), dp = f * (num(L) / d) * r * v * v / 2;
  return { rho: r, mu: m, v, Re, f, dp, head: dp / (r * 9.80665), power: dp * q };
};
tool({
  id: 'thermofluids', name: 'Thermofluids', group: 'Uni & study', icon: '🌡️',
  desc: 'Reynolds number, pipe pressure drop (Darcy–Colebrook), ideal gas law and heat transfer, with fluid presets.',
  render(root) {
    const [st, save] = persisted('thermofluids', { tab: 'pipe', fluid: 'water20', rho: '1000', mu: '0.001', D: '25', Q: '30', L: '10', eps: '0.0015',
      gas: '287', p: '101.325', V: '1', m: '', T: '20', Tunit: 'C', hm: '1', cp: '4186', dT: '10', k: '50', A: '1', Lw: '0.01', hconv: '25' });
    const body = h('div'); const changed = () => { save(); calc(); }; const res = out();
    function draw() {
      clear(body);
      if (st.tab === 'pipe') body.append(card('Pipe flow', grid(sf('Fluid', st, 'fluid', Object.entries(FLUIDS).map(([k, v]) => [k, v[0]]), () => { draw(); changed(); }),
        st.fluid === 'custom' ? nf('Density ρ (kg/m³)', st, 'rho', changed) : null, st.fluid === 'custom' ? nf('Viscosity μ (Pa·s)', st, 'mu', changed) : null,
        nf('Bore D (mm)', st, 'D', changed), nf('Flow Q (L/min)', st, 'Q', changed), nf('Length L (m)', st, 'L', changed), sf('Roughness ε', st, 'eps', Object.entries(ROUGH).map(([k, v]) => [k, v]), changed))));
      else if (st.tab === 'gas') body.append(card('Ideal gas: pV = mRT', h('p', { class: 'small muted' }, 'Leave exactly one of p, V, m, T blank to solve for it.'), grid(sf('Gas (R, J/kg·K)', st, 'gas', [['287', 'Air 287'], ['296.8', 'Nitrogen 296.8'], ['259.8', 'Oxygen 259.8'], ['188.9', 'CO₂ 188.9'], ['461.5', 'Steam 461.5'], ['2077', 'Helium 2077'], ['4124', 'Hydrogen 4124']], changed),
        nf('Pressure p (kPa abs)', st, 'p', changed), nf('Volume V (m³)', st, 'V', changed), nf('Mass m (kg)', st, 'm', changed), nf('Temperature T', st, 'T', changed), sf('T unit', st, 'Tunit', [['C', '°C'], ['K', 'K']], changed))));
      else body.append(card('Heat', grid(nf('Mass m (kg) or flow (kg/s)', st, 'hm', changed), sf('Specific heat cp (J/kg·K)', st, 'cp', [['4186', 'Water 4186'], ['1005', 'Air 1005'], ['2000', 'Oil ≈2000'], ['490', 'Steel 490'], ['900', 'Aluminium 900'], ['385', 'Copper 385']], changed), nf('Temperature change ΔT (K)', st, 'dT', changed),
        sf('Conductivity k (W/m·K)', st, 'k', [['50', 'Carbon steel 50'], ['16', 'Stainless 16'], ['205', 'Aluminium 205'], ['400', 'Copper 400'], ['0.8', 'Brick 0.8'], ['0.04', 'Insulation 0.04']], changed), nf('Area A (m²)', st, 'A', changed), nf('Wall thickness L (m)', st, 'Lw', changed), nf('Convection h (W/m²·K)', st, 'hconv', changed, { hint: 'Free air 5–25, forced air 25–250, water 500–10,000' }))));
      body.append(res); calc();
    }
    function calc() {
      clear(res);
      if (st.tab === 'pipe') {
        const r = CALC.pipe(st); if (!isFinite(r.Re)) return;
        const regime = r.Re < 2300 ? ['Laminar', 'good'] : r.Re < 4000 ? ['Transitional', 'warn'] : ['Turbulent', 'bad'];
        res.append(card(null, stats(stat('Reynolds number', fmt(r.Re, 0), 'hero'), stat('Regime', h('span', { class: regime[1] }, regime[0])), stat('Velocity', sig(r.v, 4) + ' m/s'), stat('Friction factor f', sig(r.f, 4)),
          stat('Pressure drop', sig(r.dp / 1000, 4) + ' kPa'), stat('Head loss', sig(r.head, 4) + ' m'), stat('Hydraulic power', sig(r.power, 4) + ' W')),
          note('Re = ρvD/μ. Δp = f (L/D) ρv²/2. f = 64/Re for laminar flow, otherwise the Colebrook–White equation (solved iteratively). Pipe friction only – add fittings separately. Transitional flow is uncertain.')));
      } else if (st.tab === 'gas') {
        const R = num(st.gas); const T = has(st.T) ? num(st.T) + (st.Tunit === 'C' ? 273.15 : 0) : null; const p = has(st.p) ? num(st.p) * 1000 : null, V = has(st.V) ? num(st.V) : null, m = has(st.m) ? num(st.m) : null;
        const blanks = [p, V, m, T].filter(x => x == null).length; let out2;
        if (blanks !== 1) out2 = h('p', { class: 'muted' }, 'Leave exactly one value blank.');
        else if (p == null) out2 = stat('Pressure', sig(m * R * T / V / 1000, 5) + ' kPa');
        else if (V == null) out2 = stat('Volume', sig(m * R * T / p, 5) + ' m³');
        else if (m == null) out2 = stat('Mass', sig(p * V / (R * T), 5) + ' kg');
        else out2 = stat('Temperature', sig(p * V / (m * R), 5) + ' K (' + sig(p * V / (m * R) - 273.15, 4) + ' °C)');
        res.append(card(null, blanks === 1 ? stats(h('div', { class: 'stat hero' }, ...out2.childNodes), T && p ? stat('Density ρ = p/RT', sig(p / (R * T), 4) + ' kg/m³') : null) : out2, note('Use absolute pressure (gauge + 101.325 kPa) and temperature in kelvin.')));
      } else {
        const Qs = num(st.hm) * num(st.cp) * num(st.dT), Qk = num(st.k) * num(st.A) * num(st.dT) / num(st.Lw), Qh = num(st.hconv) * num(st.A) * num(st.dT);
        res.append(card(null, stats(stat('Sensible heat Q = m·cp·ΔT', sig(Qs / 1000, 5) + ' kJ (or kW if per second)', 'hero'), stat('Conduction Q = kAΔT/L', sig(Qk, 5) + ' W'), stat('Convection Q = hAΔT', sig(Qh, 5) + ' W'), stat('Overall U (conduction + one convection film)', sig(1 / (num(st.Lw) / num(st.k) + 1 / num(st.hconv)), 4) + ' W/m²K'))));
      }
    }
    root.append(seg([['pipe', 'Pipe flow & Re'], ['gas', 'Ideal gas'], ['heat', 'Heat']], st.tab, v => { st.tab = v; save(); draw(); }), body);
    draw();
  }
});
