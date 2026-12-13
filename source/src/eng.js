/* ================= ENGINEERING ================= */

/* ---------- Unit converter ---------- */
const UNITS = {
  'Length': [['m', 1], ['mm', 1e-3], ['cm', 1e-2], ['µm', 1e-6], ['km', 1e3], ['in', 0.0254], ['ft', 0.3048], ['yd', 0.9144], ['mile', 1609.344], ['thou', 2.54e-5]],
  'Mass': [['kg', 1], ['g', 1e-3], ['mg', 1e-6], ['tonne', 1000], ['lb', 0.45359237], ['oz', 0.028349523125], ['stone', 6.35029318]],
  'Force': [['N', 1], ['kN', 1e3], ['lbf', 4.4482216152605], ['kgf', 9.80665], ['ozf', 0.278013850953781], ['dyn', 1e-5]],
  'Torque': [['N·m', 1], ['N·mm', 1e-3], ['kN·m', 1e3], ['lbf·ft', 1.3558179483314], ['lbf·in', 0.1129848290276], ['ozf·in', 0.00706155181422], ['kgf·m', 9.80665], ['kgf·cm', 0.0980665]],
  'Power': [['W', 1], ['kW', 1e3], ['MW', 1e6], ['hp (mech)', 745.69987158227], ['PS (metric hp)', 735.49875], ['BTU/h', 0.29307107017], ['ft·lbf/s', 1.3558179483314]],
  'Pressure': [['Pa', 1], ['kPa', 1e3], ['MPa (N/mm²)', 1e6], ['bar', 1e5], ['mbar', 100], ['psi', 6894.757293168], ['atm', 101325], ['mmHg', 133.322387415], ['inH₂O', 249.08891], ['kgf/cm²', 98066.5]],
  'Energy': [['J', 1], ['kJ', 1e3], ['MJ', 1e6], ['Wh', 3600], ['kWh', 3.6e6], ['cal', 4.184], ['kcal', 4184], ['BTU', 1055.05585262], ['ft·lbf', 1.3558179483314]],
  'Flow rate': [['m³/s', 1], ['m³/h', 1 / 3600], ['L/s', 1e-3], ['L/min', 1e-3 / 60], ['mL/min', 1e-6 / 60], ['UK gal/min', 4.54609e-3 / 60], ['US gal/min', 3.785411784e-3 / 60], ['CFM (ft³/min)', 0.028316846592 / 60]],
  'Speed': [['m/s', 1], ['km/h', 1 / 3.6], ['mph', 0.44704], ['knot', 1852 / 3600], ['ft/s', 0.3048], ['m/min', 1 / 60], ['mm/s', 1e-3]],
  'Rotational speed': [['rpm', 1], ['rad/s', 60 / (2 * Math.PI)], ['rev/s (Hz)', 60], ['deg/s', 1 / 6]],
  'Area': [['m²', 1], ['mm²', 1e-6], ['cm²', 1e-4], ['km²', 1e6], ['in²', 6.4516e-4], ['ft²', 0.09290304], ['acre', 4046.8564224], ['hectare', 1e4]],
  'Volume': [['m³', 1], ['litre', 1e-3], ['mL (cm³)', 1e-6], ['mm³', 1e-9], ['in³', 1.6387064e-5], ['ft³', 0.028316846592], ['UK gallon', 4.54609e-3], ['US gallon', 3.785411784e-3], ['UK pint', 5.6826125e-4]],
  'Temperature': [['°C'], ['°F'], ['K'], ['°R']]
};
const TEMP = {
  '°C': [v => v + 273.15, k => k - 273.15], '°F': [v => (v - 32) * 5 / 9 + 273.15, k => (k - 273.15) * 9 / 5 + 32],
  'K': [v => v, k => k], '°R': [v => v * 5 / 9, k => k * 9 / 5]
};
CALC.convert = function (cat, v, from, to) {
  if (cat === 'Temperature') return TEMP[to][1](TEMP[from][0](v));
  const u = UNITS[cat]; const f = u.find(x => x[0] === from)[1], t = u.find(x => x[0] === to)[1];
  return v * f / t;
};
tool({
  id: 'units', name: 'Unit converter', group: 'Engineering', icon: '📏',
  desc: 'Length, mass, force, torque, power, pressure, energy, flow, speed, temperature and more.',
  render(root) {
    const [st, save] = persisted('units', { cat: 'Torque', value: '1', from: 'N·m' });
    const res = out(); const fromWrap = h('div');
    const changed = k => { if (k === 'cat') { st.from = UNITS[st.cat][0][0]; drawFrom(); } save(); update(); };
    function drawFrom() { clear(fromWrap).append(sf('From', st, 'from', UNITS[st.cat].map(u => u[0]), changed)); }
    function update() {
      clear(res);
      if (!has(st.value)) return;
      const v = num(st.value);
      res.appendChild(card(`${sig(v)} ${st.from} =`, h('div', { class: 'list-out' }, UNITS[st.cat].filter(u => u[0] !== st.from).map(u => {
        const r = CALC.convert(st.cat, v, st.from, u[0]);
        return h('div', { class: 'item', style: 'cursor:pointer', onclick: () => { try { navigator.clipboard.writeText(String(Number(r.toPrecision(10)))); toast('Copied'); } catch (e) {} } },
          h('div', { class: 'grow r', style: 'text-align:left;font-size:17px' }, sig(r, 7)), h('div', { class: 's' }, u[0]));
      })), note('Tap a result to copy it.')));
    }
    drawFrom();
    root.append(card(null, grid(sf('Quantity', st, 'cat', Object.keys(UNITS), changed), nf('Value', st, 'value', changed), fromWrap)), res);
    update();
  }
});

/* ---------- Motor & gearbox ---------- */
CALC.gear = function ({ ratio, speed, torque, eff = 100, dia }) {
  const i = num(ratio) || 1, n = num(speed), T = num(torque), e = Math.min(100, Math.max(0, num(eff))) / 100;
  const pIn = T * n * 2 * Math.PI / 60, nOut = n / i, tOut = T * i * e, pOut = pIn * e;
  const d = num(dia) / 1000;
  return { ratio: i, nOut, tOut, pIn, pOut, loss: pIn - pOut, v: d ? Math.PI * d * nOut / 60 : NaN, F: d ? tOut / (d / 2) : NaN };
};
tool({
  id: 'gearbox', name: 'Motor & gearbox', group: 'Engineering', icon: '⚙️',
  desc: 'Gear ratio from teeth or direct, output speed and torque, power, and belt/roller speed and pull.',
  render(root) {
    const [st, save] = persisted('gearbox', { mode: 'ratio', ratio: '10', stages: [{ a: '12', b: '48' }, { a: '15', b: '45' }], speed: '3000', torque: '0.5', eff: '90', dia: '' });
    const res = out(), ratioBox = h('div');
    const changed = () => { save(); update(); };
    const ratioOf = () => st.mode === 'teeth' ? st.stages.reduce((a, s) => a * (num(s.a) > 0 && num(s.b) > 0 ? num(s.b) / num(s.a) : 1), 1) : num(st.ratio);
    function drawRatio() {
      clear(ratioBox);
      ratioBox.append(seg([['ratio', 'Enter ratio'], ['teeth', 'From gear teeth']], st.mode, v => { st.mode = v; drawRatio(); changed(); }));
      if (st.mode === 'ratio') ratioBox.append(grid(nf('Overall ratio (input : 1)', st, 'ratio', changed, { hint: 'e.g. 10 for a 10:1 reduction' })));
      else ratioBox.append(listEditor({ rows: st.stages, onChange: changed, addLabel: 'Add stage', make: () => ({ a: '', b: '' }),
        fields: [{ key: 'a', label: 'Driver teeth', type: 'num' }, { key: 'b', label: 'Driven teeth', type: 'num' }] }), note('Ratio per stage = driven ÷ driver. Stages multiply.'));
    }
    function update() {
      clear(res);
      const r = CALC.gear({ ...st, ratio: ratioOf() });
      const items = [stat('Output speed', fmt(r.nOut, 1) + ' rpm', 'hero'), stat('Output torque', sig(r.tOut, 4) + ' N·m'), stat('Ratio', fmt(r.ratio, 3) + ' : 1'),
        stat('Input power', sig(r.pIn, 4) + ' W'), stat('Output power', sig(r.pOut, 4) + ' W'), stat('Losses (heat)', sig(r.loss, 4) + ' W')];
      if (isFinite(r.v)) items.push(stat('Surface / belt speed', sig(r.v, 4) + ' m/s'), stat('Belt pull', sig(r.F, 4) + ' N'));
      res.appendChild(card('Output', stats(...items), note('P = T·ω. Output torque = input torque × ratio × efficiency. A ratio below 1 means a step-up.')));
    }
    drawRatio();
    root.append(card('Motor', grid(nf('Motor speed (rpm)', st, 'speed', changed), nf('Motor torque (N·m)', st, 'torque', changed), nf('Gearbox efficiency (%)', st, 'eff', changed))),
      card('Gearing', ratioBox),
      card('Output roller / pulley (optional)', grid(nf('Diameter (mm)', st, 'dia', changed, { hint: 'Gives conveyor belt speed and pull.' }))),
      res);
    drawRatio(); update();
  }
});

/* ---------- ISO 286 limits & fits ---------- */
const FIT_B = [3, 6, 10, 18, 30, 40, 50, 65, 80, 100, 120, 140, 160, 180, 200, 225, 250, 280, 315, 355, 400, 450, 500];
const FIT_MAIN = [0, 1, 2, 3, 4, 5, 5, 6, 6, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 11, 11, 12, 12];
const FIT_RANGES = ['0–3', '3–6', '6–10', '10–18', '18–30', '30–50', '50–80', '80–120', '120–180', '180–250', '250–315', '315–400', '400–500'];
const IT = {
  5: [4, 5, 6, 8, 9, 11, 13, 15, 18, 20, 23, 25, 27], 6: [6, 8, 9, 11, 13, 16, 19, 22, 25, 29, 32, 36, 40], 7: [10, 12, 15, 18, 21, 25, 30, 35, 40, 46, 52, 57, 63],
  8: [14, 18, 22, 27, 33, 39, 46, 54, 63, 72, 81, 89, 97], 9: [25, 30, 36, 43, 52, 62, 74, 87, 100, 115, 130, 140, 155], 10: [40, 48, 58, 70, 84, 100, 120, 140, 160, 185, 210, 230, 250],
  11: [60, 75, 90, 110, 130, 160, 190, 220, 250, 290, 320, 360, 400]
};
const SH_UP = { d: [-20, -30, -40, -50, -65, -80, -100, -120, -145, -170, -190, -210, -230], e: [-14, -20, -25, -32, -40, -50, -60, -72, -85, -100, -110, -125, -135],
  f: [-6, -10, -13, -16, -20, -25, -30, -36, -43, -50, -56, -62, -68], g: [-2, -4, -5, -6, -7, -9, -10, -12, -14, -15, -17, -18, -20], h: Array(13).fill(0) };
const SH_LO = { k: [0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4, 5], m: [2, 4, 6, 7, 8, 9, 11, 13, 15, 17, 20, 21, 23], n: [4, 8, 10, 12, 15, 17, 20, 23, 27, 31, 34, 37, 40], p: [6, 12, 15, 18, 22, 26, 32, 37, 43, 50, 56, 62, 68] };
const SH_FINE = {
  c: [-60, -70, -80, -95, -110, -120, -130, -140, -150, -170, -180, -200, -210, -230, -240, -260, -280, -300, -330, -360, -400, -440, -480],
  r: [10, 15, 19, 23, 28, 34, 34, 41, 43, 51, 54, 63, 65, 68, 77, 80, 84, 94, 98, 108, 114, 126, 132],
  s: [14, 19, 23, 28, 35, 43, 43, 53, 59, 71, 79, 92, 100, 108, 122, 130, 140, 158, 170, 190, 208, 232, 252]
};
const HOLES = ['H6', 'H7', 'H8', 'H9', 'H10', 'H11', 'G6', 'G7', 'F7', 'F8', 'E8', 'E9', 'D9', 'D10', 'C11', 'JS6', 'JS7', 'K6', 'K7', 'K8', 'M6', 'M7', 'N6', 'N7', 'P6', 'P7', 'R7', 'S7'];
const SHAFTS = ['h5', 'h6', 'h7', 'h8', 'h9', 'h11', 'g5', 'g6', 'f6', 'f7', 'f8', 'e8', 'e9', 'd9', 'd10', 'c11', 'js5', 'js6', 'js7', 'k5', 'k6', 'k7', 'm5', 'm6', 'n5', 'n6', 'p6', 'r6', 's6'];
const FIT_PRESETS = [['H11/c11', 'Loose running'], ['H9/d9', 'Free running'], ['H8/f7', 'Close running'], ['H7/g6', 'Sliding'], ['H7/h6', 'Locational clearance'], ['H7/k6', 'Locational transition'], ['H7/n6', 'Locational transition (tighter)'], ['H7/p6', 'Locational interference'], ['H7/s6', 'Medium drive']];
CALC.fitIdx = s => { s = num(s); if (!(s > 0) || s > 500) return -1; return FIT_B.findIndex(b => s <= b); };
CALC.shaftDev = function (code, size) {
  const m = /^([a-z]+)(\d+)$/.exec(code); const L = m[1], g = +m[2]; const fi = CALC.fitIdx(size); if (fi < 0) return null; const mi = FIT_MAIN[fi]; const it = IT[g][mi];
  let es, ei;
  if (L === 'js') { es = it / 2; ei = -it / 2; }
  else if (L === 'c') { es = SH_FINE.c[fi]; ei = es - it; }
  else if (L in SH_UP) { es = SH_UP[L][mi]; ei = es - it; }
  else { ei = L === 'r' || L === 's' ? SH_FINE[L][fi] : L === 'k' ? (g >= 4 && g <= 7 ? SH_LO.k[mi] : 0) : SH_LO[L][mi]; es = ei + it; }
  return { upper: es, lower: ei, it };
};
CALC.holeDev = function (code, size) {
  const m = /^([A-Z]+)(\d+)$/.exec(code); const L = m[1], g = +m[2]; const fi = CALC.fitIdx(size); if (fi < 0) return null; const mi = FIT_MAIN[fi]; const it = IT[g][mi];
  let ES, EI;
  if (L === 'JS') { ES = it / 2; EI = -it / 2; }
  else if ('CDEFGH'.includes(L) && L.length === 1) { EI = -CALC.shaftDev(L.toLowerCase() + '7', size).upper; ES = EI + it; }
  else {
    const delta = fi === 0 ? 0 : it - IT[g - 1][mi];
    const ei = L === 'R' || L === 'S' ? SH_FINE[L.toLowerCase()][fi] : SH_LO[L.toLowerCase()][mi];
    ES = -ei + delta; EI = ES - it;
  }
  return { upper: ES, lower: EI, it };
};
CALC.fit = function (size, hole, shaft) {
  const H = CALC.holeDev(hole, size), S = CALC.shaftDev(shaft, size); if (!H || !S) return null;
  const maxC = H.upper - S.lower, minC = H.lower - S.upper;
  return { H, S, maxC, minC, type: minC >= 0 ? 'Clearance' : maxC <= 0 ? 'Interference' : 'Transition' };
};
tool({
  id: 'fits', name: 'Limits & fits (ISO 286)', group: 'Engineering', icon: '📐',
  desc: 'Hole and shaft limits, clearance or interference for ISO fits like H7/g6 – sizes up to 500 mm.',
  render(root) {
    const [st, save] = persisted('fits', { size: '25', hole: 'H7', shaft: 'g6' });
    const res = out(), selects = h('div'); const changed = () => { save(); update(); };
    function drawSelects() {
      clear(selects).append(grid(nf('Nominal size (mm)', st, 'size', changed), sf('Hole', st, 'hole', HOLES, changed), sf('Shaft', st, 'shaft', SHAFTS, changed)));
    }
    const presets = h('div', { class: 'chips', style: 'margin-top:10px' }, FIT_PRESETS.map(([f, n]) => h('span', { class: 'chip', title: n, onclick: () => { [st.hole, st.shaft] = f.split('/'); drawSelects(); changed(); } }, f)));
    const um = v => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), 1);
    const mm = v => (v / 1000).toFixed(4).replace(/0$/, '');
    function zoneSvg(r) {
      const lo = Math.min(0, r.H.lower, r.S.lower), hi = Math.max(0, r.H.upper, r.S.upper); const span = (hi - lo) || 1;
      const W = 320, Ht = 150, pt = 14, pb = 14; const y = v => pt + (Ht - pt - pb) * (hi - v) / span;
      const s = svg('svg', { viewBox: `0 0 ${W} ${Ht}`, width: '100%', style: 'max-width:420px;display:block;margin:6px auto' });
      s.appendChild(svg('line', { x1: 10, x2: W - 10, y1: y(0), y2: y(0), stroke: 'var(--muted)', 'stroke-dasharray': '4 3' }));
      s.appendChild(svg('text', { x: W - 10, y: y(0) - 4, 'text-anchor': 'end', 'font-size': 10, fill: 'var(--muted)' }, 'nominal'));
      const box = (x, d, color, label) => {
        s.appendChild(svg('rect', { x, y: y(d.upper), width: 90, height: Math.max(2, y(d.lower) - y(d.upper)), fill: color, opacity: .8, rx: 3 }));
        s.appendChild(svg('text', { x: x + 45, y: Math.min(Ht - 2, y(d.lower) + 12), 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 600, fill: 'var(--text)' }, label));
      };
      box(60, r.H, 'var(--accent)', st.hole); box(170, r.S, '#f59e0b', st.shaft);
      return s;
    }
    function update() {
      clear(res);
      const r = CALC.fit(st.size, st.hole, st.shaft); const s = num(st.size);
      if (!r) { res.appendChild(card(null, h('p', { class: 'err' }, 'Enter a size above 0 and up to 500 mm.'))); return; }
      const tone = r.type === 'Clearance' ? 'good' : r.type === 'Interference' ? 'bad' : 'warn';
      const desc = r.type === 'Clearance' ? `Clearance ${mm(r.minC)} to ${mm(r.maxC)} mm` : r.type === 'Interference' ? `Interference ${mm(-r.maxC)} to ${mm(-r.minC)} mm` : `From ${mm(-r.minC)} mm interference to ${mm(r.maxC)} mm clearance`;
      res.appendChild(card(`${fmt(s, 3)} ${st.hole}/${st.shaft}`, h('p', null, pill(r.type + ' fit', tone), ' ', h('span', { class: 'small' }, desc)),
        table(['', 'Upper (µm)', 'Lower (µm)', 'Max (mm)', 'Min (mm)'], [
          ['Hole ' + st.hole, um(r.H.upper), um(r.H.lower), (s + r.H.upper / 1000).toFixed(3), (s + r.H.lower / 1000).toFixed(3)],
          ['Shaft ' + st.shaft, um(r.S.upper), um(r.S.lower), (s + r.S.upper / 1000).toFixed(3), (s + r.S.lower / 1000).toFixed(3)]]),
        zoneSvg(r),
        note(`Size range ${FIT_RANGES[FIT_MAIN[CALC.fitIdx(s)]]} mm. Tolerance bands: hole ${r.H.it} µm, shaft ${r.S.it} µm. Max clearance = hole max − shaft min; min clearance = hole min − shaft max (negative = interference).`),
        note('Calculated from ISO 286-1 rules and tables. Check critical fits against ISO 286-2 or your drawing standard before production.')));
    }
    drawSelects();
    root.append(card('Fit', selects, h('div', { class: 'lbl small muted', style: 'margin-top:12px;font-weight:550' }, 'Common fits'), presets), res);
    update();
  }
});

/* ---------- Takt time, cycle time and OEE ---------- */
CALC.takt = function ({ shift, shifts, breaks, demand, cycle, work }) {
  const avail = Math.max(0, num(shift) - num(breaks)) * Math.max(0, num(shifts)) * 60;
  const takt = num(demand) > 0 ? avail / num(demand) : NaN;
  return { avail, takt, capacity: num(cycle) > 0 ? avail / num(cycle) : NaN, operators: num(work) > 0 && takt > 0 ? num(work) / takt : NaN };
};
CALC.oee = function ({ planned, downtime, ideal, total, good }) {
  const run = num(planned) - num(downtime);
  const A = num(planned) > 0 ? run / num(planned) : NaN;
  const P = run > 0 ? num(ideal) * num(total) / (run * 60) : NaN;
  const Q = num(total) > 0 ? num(good) / num(total) : NaN;
  return { run, A, P, Q, oee: A * P * Q };
};
tool({
  id: 'oee', name: 'Takt time & OEE', group: 'Engineering', icon: '🏭',
  desc: 'Takt time, line capacity, operators needed, and OEE (availability × performance × quality).',
  render(root) {
    const [st, save] = persisted('oee', { tab: 'takt', shift: '480', shifts: '1', breaks: '45', demand: '400', cycle: '60', work: '240', planned: '435', downtime: '35', ideal: '55', total: '400', good: '388' });
    const body = h('div'), res = out(); const changed = () => { save(); update(); };
    function draw() {
      clear(body);
      if (st.tab === 'takt') body.append(card('Time and demand', grid(nf('Shift length (min)', st, 'shift', changed), nf('Shifts per day', st, 'shifts', changed), nf('Breaks per shift (min)', st, 'breaks', changed),
        nf('Customer demand (units/day)', st, 'demand', changed), nf('Actual cycle time (s, optional)', st, 'cycle', changed), nf('Total work content (s, optional)', st, 'work', changed))));
      else body.append(card('Shift data', grid(nf('Planned production time (min)', st, 'planned', changed, { hint: 'Shift minus planned breaks' }), nf('Unplanned downtime (min)', st, 'downtime', changed),
        nf('Ideal cycle time (s/unit)', st, 'ideal', changed), nf('Total units made', st, 'total', changed), nf('Good units (first time)', st, 'good', changed))));
    }
    function update() {
      clear(res);
      if (st.tab === 'takt') {
        const r = CALC.takt(st);
        const items = [stat('Takt time', isFinite(r.takt) ? fmt(r.takt, 1) + ' s' : '—', 'hero'), stat('Available time', fmt(r.avail / 60, 0) + ' min/day')];
        if (isFinite(r.capacity)) items.push(stat('Capacity at cycle time', h('span', { class: r.capacity >= num(st.demand) ? 'good' : 'bad' }, fmt(r.capacity, 0) + ' /day')));
        if (isFinite(r.operators)) items.push(stat('Operators needed', `${Math.ceil(r.operators - 1e-9)} (${fmt(r.operators, 2)})`));
        res.appendChild(card('Result', stats(...items), note('Takt = available time ÷ demand. If cycle time is longer than takt, the line cannot meet demand. Operators = work content ÷ takt, rounded up.')));
      } else {
        const r = CALC.oee(st);
        const row = (k, v) => h('div', null, h('div', { style: 'display:flex;justify-content:space-between;font-size:14px' }, h('span', null, k), h('b', { class: 'num' }, pct(v))), bar(v));
        res.appendChild(card('OEE', stats(stat('OEE', pct(r.oee), 'hero'), stat('Run time', fmt(r.run, 0) + ' min')), h('div', { class: 'list-out', style: 'margin-top:10px' },
          row('Availability', r.A), row('Performance', r.P), row('Quality', r.Q)),
          r.P > 1 ? note(h('span', { class: 'warn' }, 'Performance is over 100% – the ideal cycle time is probably set too slow.')) : null,
          note('Availability = run time ÷ planned time. Performance = ideal cycle × total count ÷ run time. Quality = good ÷ total. 85% is often quoted as world-class.')));
      }
    }
    root.append(seg([['takt', 'Takt & capacity'], ['oee', 'OEE']], st.tab, v => { st.tab = v; save(); draw(); update(); }), body, res);
    draw(); update();
  }
});

/* ---------- Resistor colour code & Ohm's law ---------- */
const RCOL = [
  ['black', '#111111', 0, 1, null, 250], ['brown', '#7b4a2a', 1, 10, 1, 100], ['red', '#d32f2f', 2, 100, 2, 50], ['orange', '#f57c00', 3, 1e3, null, 15], ['yellow', '#fbc02d', 4, 1e4, null, 25],
  ['green', '#388e3c', 5, 1e5, 0.5, 20], ['blue', '#1976d2', 6, 1e6, 0.25, 10], ['violet', '#7b1fa2', 7, 1e7, 0.1, 5], ['grey', '#8a8a8a', 8, 1e8, 0.05, 1], ['white', '#f5f5f5', 9, 1e9, null, null],
  ['gold', '#c9a227', null, 0.1, 5, null], ['silver', '#b8bcc0', null, 0.01, 10, null]
];
const rc = n => RCOL.find(c => c[0] === n);
function ohms(v) {
  if (!isFinite(v)) return '—';
  const [d, u] = v >= 1e9 ? [1e9, 'GΩ'] : v >= 1e6 ? [1e6, 'MΩ'] : v >= 1e3 ? [1e3, 'kΩ'] : [1, 'Ω'];
  return sig(v / d, 4) + ' ' + u;
}
CALC.parseOhms = function (s) {
  s = String(s).trim().replace(/\s|Ω|ohms?/gi, '');
  let m = /^(\d+)([rRkKmMgG])(\d+)$/.exec(s);
  const mult = c => ({ r: 1, k: 1e3, m: 1e6, g: 1e9 })[c.toLowerCase()];
  if (m) return parseFloat(m[1] + '.' + m[3]) * mult(m[2]);
  m = /^(\d*\.?\d+)([rRkKmMgG]?)$/.exec(s);
  if (m) return parseFloat(m[1]) * (m[2] ? mult(m[2]) : 1);
  return NaN;
};
CALC.toBands = function (v, digits) {
  if (!(v > 0)) return null;
  let e = Math.floor(Math.log10(v)) - (digits - 1);
  let sigd = Math.round(v / Math.pow(10, e));
  if (sigd >= Math.pow(10, digits)) { sigd /= 10; e += 1; }
  if (e < -2 || e > 9) return null;
  const ds = String(sigd).padStart(digits, '0').split('').map(Number);
  const mul = e === -1 ? 'gold' : e === -2 ? 'silver' : RCOL[e][0];
  return [...ds.map(d => RCOL[d][0]), mul];
};
CALC.ohm = function (vals, order) {
  const k = order.filter(x => has(vals[x])).slice(0, 2).sort().join('');
  const V = num(vals.V), I = num(vals.I), R = num(vals.R), P = num(vals.P);
  switch (k) {
    case 'IV': return { V, I, R: V / I, P: V * I };
    case 'RV': return { V, R, I: V / R, P: V * V / R };
    case 'PV': return { V, P, I: P / V, R: V * V / P };
    case 'IR': return { I, R, V: I * R, P: I * I * R };
    case 'IP': return { I, P, V: P / I, R: P / (I * I) };
    case 'PR': return { R, P, V: Math.sqrt(P * R), I: Math.sqrt(P / R) };
  }
  return null;
};
tool({
  id: 'resistor', name: 'Resistors & Ohm’s law', group: 'Engineering', icon: '⚡',
  desc: 'Read resistor colour bands (4, 5 or 6), find the bands for a value, and solve V = IR / P = VI.',
  render(root) {
    const [st, save] = persisted('resistor', { bands: '4', b1: 'yellow', b2: 'violet', b3: 'black', mul: 'red', tol: 'gold', tc: 'brown', find: '4k7', V: '', I: '', R: '', P: '', order: [] });
    const res = out(), form = h('div'), findOut = h('div'), ohmOut = h('div');
    const changed = () => { save(); update(); };
    const digits = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white'];
    const muls = RCOL.map(c => c[0]); const tols = RCOL.filter(c => c[4] != null).map(c => c[0]).concat(['none']); const tcs = RCOL.filter(c => c[5] != null).map(c => c[0]);
    function drawForm() {
      clear(form);
      form.append(seg([['4', '4 band'], ['5', '5 band'], ['6', '6 band']], st.bands, v => { st.bands = v; drawForm(); changed(); }));
      const g = h('div', { class: 'grid g3' });
      g.append(sf('Band 1', st, 'b1', digits.slice(1), changed), sf('Band 2', st, 'b2', digits, changed));
      if (st.bands !== '4') g.append(sf('Band 3', st, 'b3', digits, changed));
      g.append(sf('Multiplier', st, 'mul', muls, changed), sf('Tolerance', st, 'tol', tols, changed));
      if (st.bands === '6') g.append(sf('Temp. coeff.', st, 'tc', tcs, changed));
      form.append(g);
    }
    function resistorSvg(cols) {
      const s = svg('svg', { viewBox: '0 0 320 70', class: 'res-svg' });
      s.appendChild(svg('line', { x1: 0, x2: 320, y1: 35, y2: 35, stroke: '#9aa0a6', 'stroke-width': 4 }));
      s.appendChild(svg('rect', { x: 60, y: 12, width: 200, height: 46, rx: 20, fill: '#e6cf9f', stroke: '#b99d68' }));
      const n = cols.length; cols.forEach((c, i) => {
        const x = i === n - 1 && n > 3 ? 228 : 82 + i * 26;
        s.appendChild(svg('rect', { x, y: 12, width: 12, height: 46, fill: rc(c) ? rc(c)[1] : 'none' }));
      });
      return s;
    }
    function update() {
      clear(res);
      const ds = [st.b1, st.b2].concat(st.bands !== '4' ? [st.b3] : []).map(c => rc(c)[2]);
      const v = Number(ds.join('')) * rc(st.mul)[3];
      const tol = st.tol === 'none' ? 20 : rc(st.tol)[4];
      const cols = [st.b1, st.b2].concat(st.bands !== '4' ? [st.b3] : [], [st.mul], st.tol === 'none' ? [] : [st.tol], st.bands === '6' ? [st.tc] : []);
      res.appendChild(card(null, resistorSvg(cols), stats(stat('Resistance', ohms(v), 'hero'), stat('Tolerance', '±' + tol + '%'), stat('Range', ohms(v * (1 - tol / 100)) + ' – ' + ohms(v * (1 + tol / 100))),
        st.bands === '6' ? stat('Temp. coeff.', rc(st.tc)[5] + ' ppm/K') : null)));
      clear(findOut);
      const fv = CALC.parseOhms(st.find);
      if (isFinite(fv) && fv > 0) {
        const sw = list => list ? h('span', null, list.map(c => h('span', null, h('i', { class: 'swatch', style: { background: rc(c)[1] } }), c + '  '))) : h('span', { class: 'muted' }, 'out of range');
        findOut.append(note(ohms(fv)), table(null, [['4-band', sw(CALC.toBands(fv, 2))], ['5-band', sw(CALC.toBands(fv, 3))]]), note('Then add a tolerance band, e.g. gold (±5%) or brown (±1%).'));
      } else if (st.find) findOut.append(note('Try formats like 470, 4k7, 4.7k, 1M, 0R22.'));
      clear(ohmOut);
      const r = CALC.ohm(st, st.order);
      if (r) ohmOut.append(stats(stat('Voltage', sig(r.V, 5) + ' V'), stat('Current', sig(r.I, 5) + ' A'), stat('Resistance', ohms(r.R)), stat('Power', sig(r.P, 5) + ' W')));
      else ohmOut.append(note('Enter any two values.'));
    }
    const ohmChanged = k => { st.order = [k].concat((st.order || []).filter(x => x !== k)); changed(); };
    drawForm();
    root.append(card('Colour bands', form), res,
      card('Find the bands for a value', grid(tf('Value', st, 'find', changed, { ph: 'e.g. 4k7' })), findOut),
      card('Ohm’s law', h('div', { class: 'grid g3' }, nf('Voltage V', st, 'V', ohmChanged), nf('Current A', st, 'I', ohmChanged), nf('Resistance Ω', st, 'R', ohmChanged), nf('Power W', st, 'P', ohmChanged)),
        h('div', { style: 'height:10px' }), ohmOut, note('Uses the two values you edited most recently.'),
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { st.V = st.I = st.R = st.P = ''; st.order = []; Store.set('resistor', st); route(); } }, 'Clear')));
    update();
  }
});

/* ---------- Threads & tap drills ---------- */
const THREADS = [
  // [name, pitch mm or TPI label, tap drill mm, clearance fine, medium, coarse]
  ['M1.6', '0.35', 1.25, 1.7, 1.8, 2.0], ['M2', '0.4', 1.6, 2.2, 2.4, 2.6], ['M2.5', '0.45', 2.05, 2.7, 2.9, 3.1], ['M3', '0.5', 2.5, 3.2, 3.4, 3.6], ['M4', '0.7', 3.3, 4.3, 4.5, 4.8],
  ['M5', '0.8', 4.2, 5.3, 5.5, 5.8], ['M6', '1.0', 5.0, 6.4, 6.6, 7.0], ['M8', '1.25', 6.8, 8.4, 9.0, 10.0], ['M10', '1.5', 8.5, 10.5, 11.0, 12.0], ['M12', '1.75', 10.2, 13.0, 13.5, 14.5],
  ['M14', '2.0', 12.0, 15.0, 15.5, 16.5], ['M16', '2.0', 14.0, 17.0, 17.5, 18.5], ['M18', '2.5', 15.5, 19.0, 20.0, 21.0], ['M20', '2.5', 17.5, 21.0, 22.0, 24.0], ['M22', '2.5', 19.5, 23.0, 24.0, 26.0],
  ['M24', '3.0', 21.0, 25.0, 26.0, 28.0],
  ['M8×1 fine', '1.0', 7.0, 8.4, 9.0, 10.0], ['M10×1.25 fine', '1.25', 8.8, 10.5, 11.0, 12.0], ['M10×1 fine', '1.0', 9.0, 10.5, 11.0, 12.0], ['M12×1.5 fine', '1.5', 10.5, 13.0, 13.5, 14.5],
  ['M12×1.25 fine', '1.25', 10.8, 13.0, 13.5, 14.5], ['M16×1.5 fine', '1.5', 14.5, 17.0, 17.5, 18.5],
  ['#4-40 UNC', '40 TPI', 2.26, null, null, null], ['#6-32 UNC', '32 TPI', 2.7, null, null, null], ['#8-32 UNC', '32 TPI', 3.45, null, null, null], ['#10-24 UNC', '24 TPI', 3.8, null, null, null],
  ['#10-32 UNF', '32 TPI', 4.0, null, null, null], ['1/4-20 UNC', '20 TPI', 5.1, null, null, null], ['5/16-18 UNC', '18 TPI', 6.5, null, null, null], ['3/8-16 UNC', '16 TPI', 8.0, null, null, null],
  ['1/2-13 UNC', '13 TPI', 10.8, null, null, null]
];
CALC.tapDrill = (D, P, pctThread) => num(D) - num(pctThread) * num(P) / 76.98;
tool({
  id: 'threads', name: 'Threads & tap drills', group: 'Engineering', icon: '🔩',
  desc: 'Tap drill and clearance hole sizes for metric (coarse and fine) and common UNC/UNF threads.',
  render(root) {
    const [st, save] = persisted('threads', { q: '', D: '6', P: '1', pc: '75' });
    const tblBox = h('div'), calcOut = h('div');
    const f = v => (v == null ? '—' : v.toFixed(v < 10 && Math.round(v * 100) % 10 ? 2 : 1));
    function drawTable() {
      const q = st.q.trim().toLowerCase();
      const rows = THREADS.filter(t => !q || t[0].toLowerCase().includes(q));
      clear(tblBox).append(table(['Thread', 'Pitch', 'Tap drill', 'Close', 'Normal', 'Loose'], rows.map(t => [h('b', null, t[0]), t[1], f(t[2]), f(t[3]), f(t[4]), f(t[5])])));
    }
    function calc() {
      clear(calcOut);
      const d = CALC.tapDrill(st.D, st.P, st.pc);
      if (num(st.D) > 0 && num(st.P) > 0) calcOut.append(stats(stat('Tap drill', fmt(d, 2) + ' mm', 'hero'), stat('Nearest 0.1 mm', fmt(Math.round(d * 10) / 10, 1) + ' mm'), stat('Minor dia. (D − 1.0825P)', fmt(num(st.D) - 1.0825 * num(st.P), 3) + ' mm')));
    }
    root.append(
      card('Lookup', grid(field('Search', bind(st, 'q', () => { save(); drawTable(); }, { type: 'search', placeholder: 'e.g. M8 or UNC' }))), h('div', { style: 'height:8px' }), tblBox,
        note('Clearance holes in mm (ISO 273 close / normal / loose). Tap drills give roughly 75% thread engagement for cutting taps – forming (roll) taps need a larger drill.')),
      card('Custom tap drill', h('div', { class: 'grid g3' }, nf('Major Ø D (mm)', st, 'D', () => { save(); calc(); }), nf('Pitch P (mm)', st, 'P', () => { save(); calc(); }), nf('% thread', st, 'pc', () => { save(); calc(); })),
        h('div', { style: 'height:10px' }), calcOut, note('Drill = D − (% thread × P ÷ 76.98). 75% is the usual choice; 60–65% is fine for tough materials.')));
    drawTable(); calc();
  }
});
