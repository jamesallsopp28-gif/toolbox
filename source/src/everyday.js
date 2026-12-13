/* ================= EVERYDAY ================= */

/* ---------- Recipe scaler ---------- */
const VFRAC = { '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8, '⅕': 1 / 5 };
const VF = '½⅓⅔¼¾⅛⅜⅝⅞⅕';
const QN = `(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?\\s?[${VF}]|\\d+(?:\\.\\d+)?|[${VF}])`;
const QLINE = new RegExp(`^(\\s*(?:[-•*]\\s*)?)(${QN})(?:(\\s*(?:-|–|to)\\s*)(${QN}))?(.*)$`);
CALC.parseQ = function (s) {
  s = s.trim(); let m;
  if ((m = /^(\d+)\s+(\d+)\/(\d+)$/.exec(s))) return +m[1] + m[2] / m[3];
  if ((m = /^(\d+)\/(\d+)$/.exec(s))) return m[1] / m[2];
  if ((m = new RegExp(`^(\\d+(?:\\.\\d+)?)\\s?([${VF}])$`).exec(s))) return +m[1] + VFRAC[m[2]];
  if (VFRAC[s] != null) return VFRAC[s];
  return parseFloat(s);
};
CALC.fmtQ = function (x) {
  if (!isFinite(x)) return '';
  if (x >= 10) return String(Math.round(x));
  const whole = Math.floor(x), fr = x - whole;
  const opts = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [1, '']];
  for (const [v, sym] of opts) if (Math.abs(fr - v) < 0.035) { const w = v === 1 ? whole + 1 : whole; return (w ? String(w) : '') + sym || '0'; }
  return String(Math.round(x * 100) / 100);
};
CALC.scaleLine = function (line, f) {
  const m = QLINE.exec(line); if (!m) return line;
  const a = CALC.fmtQ(CALC.parseQ(m[2]) * f);
  const b = m[4] ? m[3] + CALC.fmtQ(CALC.parseQ(m[4]) * f) : '';
  return m[1] + a + b + m[5];
};
tool({
  id: 'recipe', name: 'Recipe scaler', group: 'Life', icon: '🍳',
  desc: 'Paste an ingredient list and scale it to any number of servings.',
  render(root) {
    const [st, save] = persisted('recipe', { from: '4', to: '2', text: '400g spaghetti\n2 tbsp olive oil\n1 1/2 onions, chopped\n3 garlic cloves\n½ tsp chilli flakes\n2-3 tins chopped tomatoes\nSalt and pepper' });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res);
      const f = num(st.from) > 0 ? num(st.to) / num(st.from) : 1;
      const lines = String(st.text).split('\n').map(l => CALC.scaleLine(l, f));
      res.appendChild(card(`For ${fmt(num(st.to))} (×${fmt(f, 3)})`, h('div', { class: 'list-out' }, lines.filter(l => l.trim()).map(l => h('div', { class: 'item', style: 'padding:8px 12px' }, l))),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { try { navigator.clipboard.writeText(lines.join('\n')); toast('Copied'); } catch (e) {} } }, 'Copy list'))));
    }
    const area = h('textarea', { rows: 8 }); area.value = st.text; area.addEventListener('input', () => { st.text = area.value; changed(); });
    root.append(card('Servings', h('div', { class: 'grid g3' }, nf('Recipe serves', st, 'from', changed), nf('I want to serve', st, 'to', changed))),
      card('Ingredients (one per line)', area, note('Numbers at the start of each line are scaled: 2, 1.5, 1/2, 1 1/2, ½ and ranges like 2-3.')), res);
    update();
  }
});

/* ---------- Dates (birthdays & anniversaries) ---------- */
countdownTool({ id: 'dates', name: 'Birthdays & dates', icon: '🎂', group: 'Life', desc: 'Countdowns to birthdays and anniversaries that repeat every year.', recurring: true });

/* ---------- Takeaway splitter ---------- */
CALC.takeaway = function (st) {
  const people = st.people; const food = {}; people.forEach(p => food[p.id] = 0);
  let foodTotal = 0;
  for (const it of st.items) {
    const cost = num(it.price) * (has(it.qty) ? num(it.qty) : 1); if (!cost) continue;
    let who = people.filter(p => it.who && it.who[p.id]); if (!who.length) who = people;
    if (!who.length) continue;
    who.forEach(p => food[p.id] += cost / who.length); foodTotal += cost;
  }
  const extras = num(st.delivery) + num(st.service) + num(st.tip) - num(st.discount);
  const share = {};
  people.forEach(p => { share[p.id] = food[p.id] + (st.mode === 'equal' || foodTotal === 0 ? extras / Math.max(1, people.length) : extras * food[p.id] / foodTotal); });
  return { food, share, foodTotal, extras, total: foodTotal + extras };
};
tool({
  id: 'takeaway', name: 'Takeaway splitter', group: 'Everyday', icon: '🥡',
  desc: 'Split an order by who had what, with delivery, service, tip and discounts shared fairly.',
  render(root) {
    const [st, save] = persisted('takeaway', { people: [{ id: 'a', name: 'Me' }, { id: 'b', name: 'Friend' }], items: [], delivery: '', service: '', tip: '', discount: '', mode: 'prop' });
    const res = out(), list = h('div'); const changed = () => { save(); update(); };
    function drawList() {
      clear(list);
      if (!st.items.length) list.appendChild(h('p', { class: 'muted small' }, 'Add each dish. Tap who had it – leave everyone untapped for shared dishes.'));
      st.items.forEach((it, i) => {
        it.who = it.who || {};
        list.appendChild(h('div', { class: 'lrow' }, h('div', { style: 'flex:1;min-width:0' },
          h('div', { class: 'lgrid' }, field('Dish', bind(it, 'name', changed, { type: 'text', placeholder: 'e.g. Chicken katsu' })), field('Price £', bind(it, 'price', changed, Object.assign({}, NUM, { placeholder: '0.00' }))), field('Qty', bind(it, 'qty', changed, Object.assign({}, NUM, { placeholder: '1' })))),
          h('div', { style: 'margin-top:8px' }, pickPeople(st.people, it.who, changed))),
          h('button', { class: 'icon-btn del', type: 'button', 'aria-label': 'Remove', onclick: () => { const [gone] = st.items.splice(i, 1); drawList(); changed(); undoable('Dish removed', () => { st.items.splice(i, 0, gone); drawList(); changed(); }); } }, '✕')));
      });
    }
    function update() {
      clear(res);
      const r = CALC.takeaway(st);
      if (!r.total) return;
      res.appendChild(card('Who pays what', stats(stat('Order total', gbp(r.total), 'hero'), stat('Food', gbp(r.foodTotal)), stat('Extras', gbp(r.extras))),
        h('div', { class: 'list-out', style: 'margin-top:10px' }, st.people.map(p => h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 't' }, p.name), h('div', { class: 's' }, 'Food ' + gbp(r.food[p.id]))), h('div', { class: 'r' }, gbp(r.share[p.id]))))),
        shareRow(() => `Takeaway total ${gbp(r.total)}\n` + st.people.map(p => `${p.name}: ${gbp(r.share[p.id])}`).join('\n'), 'Takeaway split')));
    }
    root.append(peopleEditor(st.people, () => { drawList(); changed(); }),
      card('Order', list, h('button', { class: 'btn ghost sm', type: 'button', style: 'margin-top:6px', onclick: () => { st.items.push({ name: '', price: '', qty: '', who: {} }); drawList(); changed(); } }, '+ Add dish')),
      card('Extras', h('div', { class: 'grid g3' }, nf('Delivery £', st, 'delivery', changed), nf('Service fee £', st, 'service', changed), nf('Tip £', st, 'tip', changed), nf('Discount £', st, 'discount', changed)),
        h('div', { style: 'margin-top:10px' }, sf('Share extras', st, 'mode', [['prop', 'In proportion to food'], ['equal', 'Equally']], changed))),
      res);
    drawList(); update();
  }
});

/* ---------- Notes & checklists ---------- */
tool({
  id: 'notes', name: 'Notes & checklists', group: 'Life', icon: '📝',
  desc: 'Quick notes and tick-off lists, saved on your phone.',
  render(root) {
    const [st, save] = persisted('notes', { notes: [] });
    let open = window._openNote || null, q = ''; window._openNote = null;
    const touch = n => { n.updated = Date.now(); save(); };
    function listView() {
      clear(root);
      const listBox = h('div', { class: 'list-out' });
      const drawItems = () => {
        clear(listBox);
        const ql = q.toLowerCase();
        const ns = st.notes.filter(n => !ql || (n.title + ' ' + (n.body || '') + ' ' + (n.items || []).map(i => i.t).join(' ')).toLowerCase().includes(ql)).sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.updated - a.updated);
        if (!ns.length) listBox.appendChild(h('p', { class: 'muted small' }, st.notes.length ? 'No matches.' : 'Nothing yet – start a note or a checklist.'));
        for (const n of ns) {
          const sub = n.type === 'list' ? `${n.items.filter(i => i.done).length}/${n.items.length} done` : (n.body || '').split('\n')[0].slice(0, 80);
          listBox.appendChild(h('div', { class: 'item', style: 'cursor:pointer', onclick: () => { open = n.id; editView(); } },
            h('div', { style: 'font-size:18px' }, n.type === 'list' ? '☑︎' : '🗒'), h('div', { class: 'grow' }, h('div', { class: 't' }, (n.pin ? '📌 ' : '') + (n.title || 'Untitled')), h('div', { class: 's' }, sub || ' ')),
            h('div', { class: 'tiny muted' }, DFMT_S.format(new Date(n.updated)))));
        }
      };
      const search = h('input', { type: 'search', placeholder: 'Search notes', value: q }); search.addEventListener('input', () => { q = search.value; drawItems(); });
      const create = type => { const n = { id: uid(), title: '', type, body: '', items: [], updated: Date.now(), pin: false }; st.notes.push(n); save(); open = n.id; editView(true); };
      root.append(h('div', { class: 'btn-row', style: 'margin:0 0 12px' }, h('button', { class: 'btn', type: 'button', onclick: () => create('note') }, '+ Note'), h('button', { class: 'btn soft', type: 'button', onclick: () => create('list') }, '+ Checklist')),
        card(null, search, h('div', { style: 'height:10px' }), listBox));
      drawItems();
    }
    function editView(isNew) {
      const n = st.notes.find(x => x.id === open); if (!n) return listView();
      clear(root);
      const title = h('input', { type: 'text', placeholder: n.type === 'list' ? 'List name' : 'Title', value: n.title, style: 'font-weight:650;font-size:18px' });
      title.addEventListener('input', () => { n.title = title.value; touch(n); });
      let content;
      if (n.type === 'note') {
        const ta = h('textarea', { placeholder: 'Write something…', style: 'min-height:50vh' }); ta.value = n.body || '';
        ta.addEventListener('input', () => { n.body = ta.value; touch(n); });
        content = ta;
      } else {
        content = h('div');
        const addInp = h('input', { type: 'text', placeholder: 'Add item and press Enter', enterkeyhint: 'enter' });
        const itemsBox = h('div');
        const drawItems = () => {
          clear(itemsBox);
          n.items.forEach((it, i) => {
            const cb = h('input', { type: 'checkbox', checked: it.done }); cb.addEventListener('change', () => { it.done = cb.checked; row.classList.toggle('done', it.done); touch(n); });
            const tx = h('input', { type: 'text', value: it.t }); tx.addEventListener('input', () => { it.t = tx.value; touch(n); });
            const row = h('div', { class: 'ck' + (it.done ? ' done' : '') }, cb, tx, h('button', { class: 'icon-btn del', type: 'button', style: 'margin:0', 'aria-label': 'Remove', onclick: () => { const [gone] = n.items.splice(i, 1); touch(n); drawItems(); undoable('Item removed', () => { n.items.splice(i, 0, gone); touch(n); drawItems(); }); } }, '✕'));
            itemsBox.appendChild(row);
          });
        };
        addInp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const t = addInp.value.trim(); if (!t) return; n.items.push({ id: uid(), t, done: false }); addInp.value = ''; touch(n); drawItems(); } });
        drawItems();
        content.append(itemsBox, h('div', { style: 'margin-top:10px' }, addInp), h('div', { class: 'btn-row' },
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { n.items.forEach(i => i.done = false); touch(n); drawItems(); } }, 'Untick all'),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { n.items = n.items.filter(i => !i.done); touch(n); drawItems(); } }, 'Remove ticked')));
      }
      const pinBtn = h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { n.pin = !n.pin; touch(n); pinBtn.textContent = n.pin ? 'Unpin' : 'Pin to top'; } }, n.pin ? 'Unpin' : 'Pin to top');
      root.append(h('div', { class: 'btn-row', style: 'margin:0 0 12px' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { if (!n.title.trim() && !(n.body || '').trim() && !n.items.length) st.notes.splice(st.notes.indexOf(n), 1); Store.set('notes', st); open = null; listView(); } }, '‹ All notes')),
        card(null, title, h('div', { style: 'height:10px' }), content),
        h('div', { class: 'btn-row' }, pinBtn,
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { const text = (n.title ? n.title + '\n' : '') + (n.type === 'list' ? n.items.map(i => (i.done ? '☑ ' : '☐ ') + i.t).join('\n') : n.body); if (navigator.share) navigator.share({ text }).catch(() => {}); else { try { navigator.clipboard.writeText(text); toast('Copied'); } catch (e) {} } } }, 'Share'),
          h('button', { class: 'btn danger sm', type: 'button', onclick: () => { const i = st.notes.indexOf(n); st.notes.splice(i, 1); Store.set('notes', st); open = null; listView(); undoable((n.type === 'list' ? 'Checklist' : 'Note') + ' deleted', () => { st.notes.splice(i, 0, n); Store.set('notes', st); listView(); }); } }, 'Delete')));
      if (isNew) setTimeout(() => title.focus(), 50);
    }
    if (open && st.notes.some(n => n.id === open)) editView(); else listView();
    return () => { Store.set('notes', st); };
  }
});
