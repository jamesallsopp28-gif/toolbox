'use strict';
if (APP_VERSION !== '3.0.0') throw new Error('Toolbox has just updated – close it and open it again.');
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
    root.append(card(null, grid(sf('Quantity', st, 'cat', Object.keys(UNITS), changed), nf('Value', st, 'value', changed, { neg: true }), fromWrap)), res);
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
/* Colour-code and Ohm's law panels – shown as tabs inside the Electronics tool */
const RESISTOR = {
  render(root, part) {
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
    if (part === 'ohm') root.append(card('Ohm’s law', h('div', { class: 'grid g3' }, nf('Voltage V', st, 'V', ohmChanged), nf('Current A', st, 'I', ohmChanged), nf('Resistance Ω', st, 'R', ohmChanged), nf('Power W', st, 'P', ohmChanged)),
        h('div', { style: 'height:10px' }), ohmOut, note('Enter any two – uses the two you edited most recently.'),
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { st.V = st.I = st.R = st.P = ''; st.order = []; Store.set('resistor', st); route(); } }, 'Clear')));
    else root.append(card('Colour bands', form), res, card('Find the bands for a value', grid(tf('Value', st, 'find', changed, { ph: 'e.g. 4k7' })), findOut));
    update();
  }
};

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

/* ================= ENGINEERING (part 2) ================= */
const G = 9.80665;
const parseNums = s => String(s || '').split(/[\s,;]+/).map(x => parseFloat(x)).filter(x => isFinite(x));
function normCdf(z) { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const d = 0.3989422804 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }

/* ---------- Process capability ---------- */
CALC.capability = function (vals, lsl, usl) {
  const n = vals.length; if (n < 2) return null;
  const mean = vals.reduce((a, b) => a + b, 0) / n; const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
  const L = has(lsl) ? num(lsl) : null, U = has(usl) ? num(usl) : null;
  const cp = L != null && U != null ? (U - L) / (6 * sd) : NaN;
  const cpu = U != null ? (U - mean) / (3 * sd) : NaN, cpl = L != null ? (mean - L) / (3 * sd) : NaN;
  const cpk = Math.min(isFinite(cpu) ? cpu : Infinity, isFinite(cpl) ? cpl : Infinity);
  const ppm = 1e6 * ((U != null ? 1 - normCdf((U - mean) / sd) : 0) + (L != null ? normCdf((L - mean) / sd) : 0));
  const out = vals.filter(v => (U != null && v > U) || (L != null && v < L)).length;
  return { n, mean, sd, min: Math.min(...vals), max: Math.max(...vals), cp, cpk: isFinite(cpk) ? cpk : NaN, cpu, cpl, ppm, out };
};
tool({
  id: 'cpk', name: 'Process capability (Cp/Cpk)', group: 'Engineering', icon: '🎯',
  desc: 'Paste measurements and spec limits to get mean, σ, Cp, Cpk, expected PPM and a histogram.',
  render(root) {
    const [st, save] = persisted('cpk', { data: '25.012 25.008 25.015 25.010 25.006 25.011 25.013 25.009 25.014 25.007 25.010 25.012', lsl: '25.000', usl: '25.021' });
    const res = out(); const changed = () => { save(); update(); };
    function hist(vals, L, U, mean, sd) {
      const lo = Math.min(...vals, L ?? Infinity, mean - 3.5 * sd), hi = Math.max(...vals, U ?? -Infinity, mean + 3.5 * sd); const bins = 14, w = (hi - lo) / bins || 1;
      const counts = Array(bins).fill(0); vals.forEach(v => counts[Math.min(bins - 1, Math.floor((v - lo) / w))]++);
      const W = 340, H = 150, max = Math.max(...counts, 1), x = v => 10 + (v - lo) / (hi - lo) * (W - 20), y = c => H - 22 - c / max * (H - 40);
      const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%' });
      counts.forEach((c, i) => s.appendChild(svg('rect', { x: x(lo + i * w) + 1, y: y(c), width: Math.max(1, x(lo + w) - x(lo) - 2), height: H - 22 - y(c), fill: 'var(--accent)', opacity: .8, rx: 2 })));
      const pts = []; for (let i = 0; i <= 60; i++) { const v = lo + (hi - lo) * i / 60; const pdf = Math.exp(-((v - mean) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI)); pts.push(`${x(v).toFixed(1)},${(H - 22 - pdf * vals.length * w / max * (H - 40)).toFixed(1)}`); }
      s.appendChild(svg('polyline', { points: pts.join(' '), fill: 'none', stroke: 'var(--text)', 'stroke-width': 1.5, opacity: .6 }));
      [[L, 'LSL'], [U, 'USL']].forEach(([v, t]) => { if (v == null) return; s.appendChild(svg('line', { x1: x(v), x2: x(v), y1: 8, y2: H - 22, stroke: 'var(--bad)', 'stroke-width': 2, 'stroke-dasharray': '4 3' })); s.appendChild(svg('text', { x: x(v), y: H - 6, 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--bad)' }, t)); });
      return s;
    }
    function update() {
      clear(res); const vals = parseNums(st.data); const r = CALC.capability(vals, st.lsl, st.usl);
      if (!r) { res.append(note('Enter at least 2 measurements.')); return; }
      const tone = v => !isFinite(v) ? '' : v >= 1.33 ? 'good' : v >= 1 ? 'warn' : 'bad';
      res.append(card(null, stats(stat('Cpk', h('span', null, isFinite(r.cpk) ? fmtFixed(r.cpk, 2) : '—'), 'hero'), stat('Cp', h('span', { class: tone(r.cp) }, isFinite(r.cp) ? fmtFixed(r.cp, 2) : '—')),
        stat('Mean', sig(r.mean, 6)), stat('Std dev σ', sig(r.sd, 4)), stat('Samples', `${r.n} (${r.out} out of spec)`), stat('Expected out of spec', fmt(r.ppm, 0) + ' ppm')),
        h('div', { style: 'margin-top:10px' }, hist(vals, has(st.lsl) ? num(st.lsl) : null, has(st.usl) ? num(st.usl) : null, r.mean, r.sd)),
        note('Uses the overall sample standard deviation, so strictly these are Pp/Ppk. 1.33 is a common minimum; 1.67 for critical features. Assumes a normal, stable process – check with a control chart.')));
    }
    const ta = h('textarea', { style: 'min-height:110px', placeholder: 'Paste measurements – spaces, commas or new lines' }); ta.value = st.data; ta.addEventListener('input', () => { st.data = ta.value; changed(); });
    root.append(card('Data', ta, h('div', { style: 'height:10px' }), grid(nf('Lower spec limit (LSL)', st, 'lsl', changed, { neg: true }), nf('Upper spec limit (USL)', st, 'usl', changed, { neg: true }))), res);
    update();
  }
});

/* ---------- Tolerance stack-up ---------- */
CALC.stack = function (rows) {
  let nom = 0, max = 0, min = 0, mid = 0, rss = 0;
  for (const r of rows) {
    const s = r.dir === '-' ? -1 : 1, n = num(r.nom), u = Math.abs(num(r.plus)), l = Math.abs(num(r.minus));
    nom += s * n; if (s > 0) { max += n + u; min += n - l; } else { max -= n - l; min -= n + u; }
    mid += s * (n + (u - l) / 2); rss += ((u + l) / 2) ** 2;
  }
  rss = Math.sqrt(rss); return { nom, max, min, wc: (max - min) / 2, mid, rss, rmax: mid + rss, rmin: mid - rss };
};
tool({
  id: 'stackup', name: 'Tolerance stack-up', group: 'Engineering', icon: '🧱',
  desc: '1D tolerance stack: worst case and RSS (statistical) for a gap or assembly dimension.',
  render(root) {
    const [st, save] = persisted('stackup', { rows: [{ name: 'Housing bore depth', nom: '30', plus: '0.1', minus: '0.1', dir: '+' }, { name: 'Bearing width', nom: '10', plus: '0', minus: '0.12', dir: '-' }, { name: 'Spacer', nom: '19.5', plus: '0.05', minus: '0.05', dir: '-' }], need: '0' });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res); const r = CALC.stack(st.rows); const need = has(st.need) ? num(st.need) : null; const f = v => fmtFixed(v, 3);
      res.append(card('Result (gap)', stats(stat('Nominal', f(r.nom) + ' mm', 'hero'), stat('Worst case', `${f(r.min)} to ${f(r.max)} mm`), stat('RSS (statistical)', `${f(r.rmin)} to ${f(r.rmax)} mm`),
        need != null ? stat('Worst case meets minimum ' + f(need) + '?', h('span', { class: r.min >= need ? 'good' : 'bad' }, r.min >= need ? 'Yes' : `No – short by ${f(need - r.min)}`)) : null),
        note('Add dimensions that open the gap as "+" and those that close it as "−". Worst case assumes every part at its limit; RSS assumes independent, centred, normal variation (≈99.7% of assemblies).')));
    }
    root.append(card('Dimensions in the loop', listEditor({ rows: st.rows, onChange: changed, addLabel: 'Add dimension', make: () => ({ name: '', nom: '', plus: '', minus: '', dir: '+' }),
      fields: [{ key: 'name', label: 'Feature' }, { key: 'dir', label: 'Effect on gap', type: 'select', options: [['+', '+ opens'], ['-', '− closes']] }, { key: 'nom', label: 'Nominal mm', type: 'num' }, { key: 'plus', label: '+ tol', type: 'num' }, { key: 'minus', label: '− tol', type: 'num' }] })),
      card(null, grid(nf('Minimum gap needed (mm, optional)', st, 'need', changed))), res);
    update();
  }
});

/* ---------- Bolt torque & preload ---------- */
const BOLT_AS = { M3: [3, 5.03], M4: [4, 8.78], M5: [5, 14.2], M6: [6, 20.1], M8: [8, 36.6], M10: [10, 58.0], M12: [12, 84.3], M14: [14, 115], M16: [16, 157], M18: [18, 192], M20: [20, 245], M22: [22, 303], M24: [24, 353], M27: [27, 459], M30: [30, 561] };
const BOLT_CLASS = { '4.6': [225, 225], '5.8': [380, 380], '8.8': [580, 600], '10.9': [830, 830], '12.9': [970, 970], 'A2-70': [450, 450], 'A4-80': [600, 600] };
CALC.bolt = function ({ size, cls, pct, K }) {
  const [d, As] = BOLT_AS[size] || BOLT_AS.M8; const sp = (BOLT_CLASS[cls] || BOLT_CLASS['8.8'])[d > 16 ? 1 : 0];
  const proof = sp * As; const F = proof * num(pct) / 100; const T = num(K) * F * d / 1000;
  return { d, As, sp, proof, F, T };
};
tool({
  id: 'bolt', name: 'Bolt torque & preload', group: 'Engineering', icon: '🔧',
  desc: 'Tightening torque for metric bolts from size, grade, target preload and friction (nut factor).',
  render(root) {
    const [st, save] = persisted('bolt', { size: 'M8', cls: '8.8', pct: '75', K: '0.2', torque: '' });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res); const r = CALC.bolt(st);
      const items = [stat('Tightening torque', fmt(r.T, 1) + ' N·m', 'hero'), stat('Preload', fmt(r.F / 1000, 2) + ' kN'), stat('Proof load', fmt(r.proof / 1000, 2) + ' kN'), stat('Stress area', r.As + ' mm²')];
      if (has(st.torque)) { const F = num(st.torque) * 1000 / (num(st.K) * r.d); items.push(stat(`Preload at ${fmt(num(st.torque))} N·m`, `${fmt(F / 1000, 2)} kN (${pct(F / r.proof, 0)} of proof)`)); }
      res.append(card(null, stats(...items), note('T = K·F·d. Nut factor K ≈ 0.2 dry/plain steel, 0.15–0.18 lightly oiled, 0.10–0.13 with MoS₂ or wax. Real preload can vary ±25% with torque control – use the fastener maker’s data for critical joints.')));
    }
    root.append(card(null, grid(sf('Size (coarse)', st, 'size', Object.keys(BOLT_AS), changed), sf('Property class', st, 'cls', Object.keys(BOLT_CLASS), changed), nf('Target preload (% of proof load)', st, 'pct', changed, { hint: '75% reusable, up to 90% permanent' }),
      sf('Nut factor K', st, 'K', [['0.2', '0.20 dry'], ['0.18', '0.18 light oil'], ['0.15', '0.15 oiled'], ['0.12', '0.12 MoS₂'], ['0.3', '0.30 zinc plated dry']], changed)), more(nf('Check a torque (N·m, optional)', st, 'torque', changed))), res);
    update();
  }
});

/* ---------- Beam deflection & stress ---------- */
const BEAM_CASES = { cant_point: ['Cantilever, end load', (F, L) => F * L ** 3 / 3, (F, L) => F * L], cant_udl: ['Cantilever, uniform load', (w, L) => w * L ** 4 / 8, (w, L) => w * L * L / 2], ss_point: ['Simply supported, centre load', (F, L) => F * L ** 3 / 48, (F, L) => F * L / 4], ss_udl: ['Simply supported, uniform load', (w, L) => 5 * w * L ** 4 / 384, (w, L) => w * L * L / 8], fixed_point: ['Both ends fixed, centre load', (F, L) => F * L ** 3 / 192, (F, L) => F * L / 8] };
const MATERIALS = { steel: ['Steel', 210000, 275], stainless: ['Stainless 304', 193000, 215], al: ['Aluminium 6082-T6', 70000, 260], brass: ['Brass', 100000, 200], acetal: ['Acetal (POM)', 2800, 65], pla: ['PLA (3D print)', 3500, 50], timber: ['Softwood', 11000, 30], custom: ['Custom', null, null] };
CALC.section = function ({ shape, b, hgt, D, d }) {
  if (shape === 'rect') return { I: num(b) * num(hgt) ** 3 / 12, c: num(hgt) / 2, A: num(b) * num(hgt) };
  if (shape === 'round') return { I: Math.PI * num(D) ** 4 / 64, c: num(D) / 2, A: Math.PI * num(D) ** 2 / 4 };
  if (shape === 'tube') return { I: Math.PI * (num(D) ** 4 - num(d) ** 4) / 64, c: num(D) / 2, A: Math.PI * (num(D) ** 2 - num(d) ** 2) / 4 };
  if (shape === 'rhs') return { I: (num(b) * num(hgt) ** 3 - (num(b) - 2 * num(d)) * (num(hgt) - 2 * num(d)) ** 3) / 12, c: num(hgt) / 2, A: num(b) * num(hgt) - (num(b) - 2 * num(d)) * (num(hgt) - 2 * num(d)) };
  return { I: num(b), c: num(hgt), A: NaN };
};
CALC.beam = function (o) {
  const c = BEAM_CASES[o.case] || BEAM_CASES.ss_point; const m = MATERIALS[o.mat] || MATERIALS.steel;
  const E = m[1] ?? num(o.E), Sy = m[2] ?? num(o.Sy); const s = CALC.section(o); const L = num(o.L); const load = o.case.endsWith('udl') ? num(o.load) : num(o.load);
  const defl = c[1](load, L) / (E * s.I), M = c[2](load, L), stress = M * s.c / s.I;
  return { defl, M, stress, I: s.I, sf: Sy / stress, ratio: L / defl };
};
tool({
  id: 'beam', name: 'Beam deflection & stress', group: 'Engineering', icon: '🌉',
  desc: 'Max deflection, bending moment and stress for common beam cases, sections and materials.',
  render(root) {
    const [st, save] = persisted('beam', { case: 'ss_point', mat: 'steel', E: '210000', Sy: '275', shape: 'rect', b: '20', hgt: '40', D: '25', d: '2', L: '1000', load: '500' });
    const body = h('div'), res = out(); const changed = () => { save(); update(); };
    function draw() {
      const udl = st.case.endsWith('udl'); clear(body).append(card('Beam', grid(sf('Case', st, 'case', Object.entries(BEAM_CASES).map(([k, v]) => [k, v[0]]), () => { draw(); changed(); }), nf('Span L (mm)', st, 'L', changed), nf(udl ? 'Load w (N/mm)' : 'Load F (N)', st, 'load', changed, { hint: udl ? '1 N/mm = 1 kN/m' : '100 N ≈ 10 kg' }),
        sf('Material', st, 'mat', Object.entries(MATERIALS).map(([k, v]) => [k, v[0]]), () => { draw(); changed(); }), st.mat === 'custom' ? nf('E (MPa)', st, 'E', changed) : null, st.mat === 'custom' ? nf('Yield (MPa)', st, 'Sy', changed) : null)),
        card('Section', grid(sf('Shape', st, 'shape', [['rect', 'Solid rectangle'], ['rhs', 'Box section (RHS)'], ['round', 'Solid round bar'], ['tube', 'Round tube'], ['custom', 'Enter I and c']], () => { draw(); changed(); }),
          ...(st.shape === 'rect' ? [nf('Width b (mm)', st, 'b', changed), nf('Height h (mm)', st, 'hgt', changed)] : st.shape === 'rhs' ? [nf('Width b (mm)', st, 'b', changed), nf('Height h (mm)', st, 'hgt', changed), nf('Wall t (mm)', st, 'd', changed)] : st.shape === 'round' ? [nf('Diameter D (mm)', st, 'D', changed)] : st.shape === 'tube' ? [nf('Outer D (mm)', st, 'D', changed), nf('Inner d (mm)', st, 'd', changed)] : [nf('I (mm⁴)', st, 'b', changed), nf('c, extreme fibre (mm)', st, 'hgt', changed)]))), res);
      update();
    }
    function update() {
      clear(res); const r = CALC.beam(st); if (!isFinite(r.defl)) return;
      res.append(card('Result', stats(stat('Max deflection', sig(r.defl, 4) + ' mm', 'hero'), stat('Span / deflection', 'L/' + fmt(r.ratio, 0)), stat('Max bending moment', sig(r.M / 1000, 4) + ' N·m'), stat('Max bending stress', sig(r.stress, 4) + ' MPa'),
        stat('Safety factor on yield', h('span', { class: r.sf >= 2 ? 'good' : r.sf >= 1.2 ? 'warn' : 'bad' }, fmt(r.sf, 2))), stat('Second moment I', sig(r.I, 4) + ' mm⁴')),
        note('Small-deflection Euler–Bernoulli theory; self-weight ignored. L/360 is a common deflection limit for structures; machines often need stiffer.')));
    }
    root.append(body); draw();
  }
});

/* ---------- Bearing life ---------- */
const RELIAB = { 90: 1, 95: 0.64, 96: 0.55, 97: 0.47, 98: 0.37, 99: 0.25 };
CALC.bearing = function ({ C, Fr, Fa, X, Y, n, type, rel }) {
  const P = num(X) * num(Fr) + num(Y) * num(Fa); const p = type === 'roller' ? 10 / 3 : 3;
  const L10 = Math.pow(num(C) / P, p) * (RELIAB[rel] || 1); const hrs = L10 * 1e6 / (60 * num(n));
  return { P, L10, hrs };
};
tool({
  id: 'bearing', name: 'Bearing life (L10)', group: 'Engineering', icon: '🛞',
  desc: 'Basic rating life of rolling bearings in millions of revolutions and hours, with reliability factor.',
  render(root) {
    const [st, save] = persisted('bearing', { C: '14', Fr: '2', Fa: '0', X: '1', Y: '0', n: '1500', type: 'ball', rel: '90' });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res); const r = CALC.bearing(st); if (!isFinite(r.hrs) || r.P <= 0) return;
      res.append(card(null, stats(stat('Life', fmt(r.hrs, 0) + ' h', 'hero'), stat('In millions of revs', sig(r.L10, 4)), stat('Equivalent load P', sig(r.P, 4) + ' kN'), stat('At 8 h/day, 5 days/week', fmt(r.hrs / 2080, 1) + ' years')),
        note('L10 = (C/P)^p × a1, with p = 3 for ball and 10/3 for roller bearings. P = X·Fr + Y·Fa – take X and Y from the bearing catalogue when there is axial load. Ignores lubrication and contamination factors (aISO).')));
    }
    root.append(card(null, grid(sf('Type', st, 'type', [['ball', 'Ball bearing'], ['roller', 'Roller bearing']], changed), nf('Dynamic rating C (kN)', st, 'C', changed), nf('Radial load Fr (kN)', st, 'Fr', changed), nf('Axial load Fa (kN)', st, 'Fa', changed),
      nf('Speed (rpm)', st, 'n', changed)), more(nf('X factor', st, 'X', changed), nf('Y factor', st, 'Y', changed), sf('Reliability', st, 'rel', Object.keys(RELIAB).map(k => [k, k + '%']), changed))), res);
    update();
  }
});

/* ---------- Belt & pulley ---------- */
CALC.belt = function ({ D, d, C, n, pitch }) {
  D = num(D); d = num(d); C = num(C);
  const L = 2 * C + Math.PI * (D + d) / 2 + (D - d) ** 2 / (4 * C);
  const wrap = Math.PI - 2 * Math.asin(Math.abs(D - d) / (2 * C));
  return { L, wrap: wrap * 180 / Math.PI, ratio: D / d, v: Math.PI * d / 1000 * num(n) / 60, nOut: num(n) * d / D, teeth: num(pitch) ? L / num(pitch) : NaN };
};
CALC.beltCentre = function (L, D, d) { const b = 4 * L - 2 * Math.PI * (D + d); return (b + Math.sqrt(b * b - 32 * (D - d) ** 2)) / 16; };
tool({
  id: 'belt', name: 'Belt & pulley', group: 'Engineering', icon: '➰',
  desc: 'Open belt length, wrap angle, speed ratio and belt speed – or the centre distance for a stock belt.',
  render(root) {
    const [st, save] = persisted('belt', { d: '50', D: '100', C: '300', n: '1450', pitch: '5', stock: '' });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res); const r = CALC.belt(st); if (!isFinite(r.L)) return;
      const items = [stat('Belt length', fmt(r.L, 1) + ' mm', 'hero'), stat('Wrap on small pulley', fmt(r.wrap, 1) + '°'), stat('Speed ratio', fmt(r.ratio, 3) + ' : 1'), stat('Belt speed', sig(r.v, 4) + ' m/s'), stat('Driven speed', fmt(r.nOut, 0) + ' rpm')];
      if (isFinite(r.teeth)) items.push(stat('Timing belt teeth', fmt(r.teeth, 1) + ' → pick ' + Math.round(r.teeth)));
      if (has(st.stock)) items.push(stat(`Centre distance for a ${fmt(num(st.stock))} mm belt`, fmt(CALC.beltCentre(num(st.stock), num(st.D), num(st.d)), 1) + ' mm'));
      res.append(card(null, stats(...items), note('Use pitch diameters. Wrap below about 120° on the small pulley risks slip (V-belts) or tooth jump (timing belts).')));
    }
    root.append(card(null, grid(nf('Driver pulley d (mm)', st, 'd', changed), nf('Driven pulley D (mm)', st, 'D', changed), nf('Centre distance C (mm)', st, 'C', changed), nf('Driver speed (rpm)', st, 'n', changed),
      ), more(nf('Timing belt pitch (mm, optional)', st, 'pitch', changed), nf('Stock belt length (mm, optional)', st, 'stock', changed))), res);
    update();
  }
});

/* ---------- Conveyor motor sizing ---------- */
CALC.conveyor = function (o) {
  const m = num(o.load), mb = num(o.beltMass), v = num(o.speed), D = num(o.drum) / 1000, r = D / 2, th = num(o.incline) * Math.PI / 180;
  const mu = num(o.mu), ta = num(o.tacc), i = num(o.ratio) || 1, eta = (num(o.eff) || 100) / 100, Jd = num(o.Jdrum), Jm = num(o.Jmotor), sf = num(o.sf) || 1;
  const Fst = mu * (m + mb) * G * Math.cos(th) + m * G * Math.sin(th);
  const a = ta > 0 ? v / ta : 0; const Facc = (m + mb) * a;
  const nDrum = v / (Math.PI * D) * 60, nMotor = nDrum * i;
  const Tdrum = Fst * r, TdrumAcc = (Fst + Facc) * r + Jd * (a / r);
  const Tm = Tdrum / (i * eta), alphaM = (a / r) * i; const TmAcc = TdrumAcc / (i * eta) + Jm * alphaM;
  const P = Fst * v / eta, Ppk = TmAcc * nMotor * 2 * Math.PI / 60;
  const Jref = ((m + mb) * r * r + Jd) / (i * i);
  return { Fst, Facc, nDrum, nMotor, Tm, TmAcc, P, Ppk, Prated: P * sf, inertia: Jm ? Jref / Jm : NaN, a };
};
tool({
  id: 'conveyor', name: 'Conveyor motor sizing', group: 'Engineering', icon: '🏗️',
  desc: 'Belt conveyor drive: running and acceleration torque, motor speed, power and inertia ratio.',
  render(root) {
    const [st, save] = persisted('conveyor', { load: '50', beltMass: '8', speed: '0.5', drum: '80', incline: '0', mu: '0.35', tacc: '0.5', ratio: '20', eff: '85', Jdrum: '0.002', Jmotor: '0.0001', sf: '1.5' });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res); const r = CALC.conveyor(st); if (!isFinite(r.Tm)) return;
      res.append(card('Motor requirement', stats(stat('Running torque (motor)', sig(r.Tm, 4) + ' N·m', 'hero'), stat('Peak torque on start', sig(r.TmAcc, 4) + ' N·m'), stat('Motor speed', fmt(r.nMotor, 0) + ' rpm'),
        stat('Drum speed', fmt(r.nDrum, 1) + ' rpm'), stat('Running power', sig(r.P, 4) + ' W'), stat(`Rated power × ${fmt(num(st.sf))} safety`, sig(r.Prated, 4) + ' W'), stat('Peak power', sig(r.Ppk, 4) + ' W'),
        isFinite(r.inertia) ? stat('Load : motor inertia', h('span', { class: r.inertia <= 10 ? 'good' : r.inertia <= 30 ? 'warn' : 'bad' }, fmt(r.inertia, 1) + ' : 1')) : null),
        note(`Running force ${fmt(r.Fst, 1)} N (belt friction on slider bed${num(st.incline) ? ' + lifting' : ''}), acceleration force ${fmt(r.Facc, 1)} N at ${sig(r.a, 3)} m/s². Use μ ≈ 0.3–0.5 for a belt sliding on a bed, 0.03–0.05 on rollers. Under about 10:1 inertia ratio keeps servo/BLDC tuning easy.`)));
    }
    root.append(card('Load & belt', grid(nf('Load on belt (kg)', st, 'load', changed), nf('Belt mass (kg)', st, 'beltMass', changed), nf('Belt speed (m/s)', st, 'speed', changed), nf('Drum diameter (mm)', st, 'drum', changed), nf('Friction μ', st, 'mu', changed), nf('Time to full speed (s)', st, 'tacc', changed)), more(nf('Incline (°)', st, 'incline', changed, { neg: true }))),
      card('Drive', grid(nf('Gear ratio', st, 'ratio', changed), nf('Gearbox efficiency (%)', st, 'eff', changed, { max: 100 })), more(nf('Drum + pulley inertia (kg·m²)', st, 'Jdrum', changed, { hint: 'Solid drum ≈ ½ m r²' }), nf('Motor rotor inertia (kg·m²)', st, 'Jmotor', changed), nf('Safety factor', st, 'sf', changed))), res);
    update();
  }
});

/* ---------- Cycloidal drive ---------- */
CALC.cycloid = function ({ N, R, rp, e, pts = 720 }) {
  N = Math.round(num(N)); R = num(R); rp = num(rp); e = num(e);
  const out = []; for (let k = 0; k <= pts; k++) {
    const t = 2 * Math.PI * k / pts; const psi = Math.atan2(Math.sin((1 - N) * t), R / (e * N) - Math.cos((1 - N) * t));
    out.push([R * Math.cos(t) - rp * Math.cos(t + psi) - e * Math.cos(N * t), -R * Math.sin(t) + rp * Math.sin(t + psi) + e * Math.sin(N * t)]);
  }
  const radii = out.map(([x, y]) => Math.hypot(x, y));
  return { pts: out, lobes: N - 1, ratio: N - 1, K1: e * N / R, rmax: Math.max(...radii), rmin: Math.min(...radii) };
};
tool({
  id: 'cycloidal', name: 'Cycloidal drive', group: 'Engineering', icon: '🌀',
  desc: 'Cycloidal disc profile from ring-pin count, pin circle, pin size and eccentricity – with ratio, checks and CAD points.',
  render(root) {
    const [st, save] = persisted('cycloidal', { N: '12', R: '40', rp: '3', e: '1.5', outPins: '6', outPinD: '6', outPCD: '40' });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res); const r = CALC.cycloid(st); if (!(r.lobes > 1) || !isFinite(r.rmax)) return;
      const ok = r.K1 < 1; const W = 300, sc = (W / 2 - 10) / (num(st.R) + num(st.rp) + num(st.e));
      const s = svg('svg', { viewBox: `${-W / 2} ${-W / 2} ${W} ${W}`, width: '100%', style: 'max-width:320px;display:block;margin:0 auto' });
      s.appendChild(svg('polyline', { points: r.pts.map(([x, y]) => `${((x + num(st.e)) * sc).toFixed(2)},${(-y * sc).toFixed(2)}`).join(' '), fill: 'var(--accent-weak)', stroke: 'var(--accent)', 'stroke-width': 1.5 }));
      for (let k = 0; k < num(st.N); k++) { const a = 2 * Math.PI * k / num(st.N); s.appendChild(svg('circle', { cx: num(st.R) * Math.cos(a) * sc, cy: num(st.R) * Math.sin(a) * sc, r: num(st.rp) * sc, fill: 'none', stroke: 'var(--text)', 'stroke-width': 1.2 })); }
      const holeD = num(st.outPinD) + 2 * num(st.e);
      for (let k = 0; k < num(st.outPins); k++) { const a = 2 * Math.PI * k / num(st.outPins); s.appendChild(svg('circle', { cx: (num(st.outPCD) / 2 * Math.cos(a) + num(st.e)) * sc, cy: num(st.outPCD) / 2 * Math.sin(a) * sc, r: holeD / 2 * sc, fill: 'var(--surface)', stroke: 'var(--accent)', 'stroke-width': 1 })); }
      s.appendChild(svg('circle', { cx: num(st.e) * sc, cy: 0, r: 2, fill: 'var(--bad)' }));
      const xyz = () => r.pts.map(([x, y]) => `${x.toFixed(4)} ${y.toFixed(4)} 0`).join('\n');
      res.append(card('Disc', s, stats(stat('Reduction ratio', `${r.ratio} : 1`, 'hero'), stat('Disc lobes', String(r.lobes)), stat('K1 = eN/R', h('span', { class: ok ? (r.K1 < 0.8 ? 'good' : 'warn') : 'bad' }, fmt(r.K1, 3))), stat('Disc outer / root Ø', `${fmt(2 * r.rmax, 2)} / ${fmt(2 * r.rmin, 2)} mm`), stat('Output hole Ø (pin + 2e)', fmt(holeD, 2) + ' mm')),
        !ok ? note(h('span', { class: 'bad' }, 'K1 must be below 1 or the profile self-intersects – reduce e or N, or increase R.')) : note('Output shaft turns opposite to the input. Disc centre (red) is offset by e. Check that pin radius is smaller than the profile’s minimum radius of curvature in CAD.'),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn soft sm', type: 'button', onclick: () => { try { navigator.clipboard.writeText(xyz()); toast(`Copied ${r.pts.length} points`); } catch (e) { toast('Copy not available'); } } }, 'Copy XYZ points'),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => download(`cycloid-N${st.N}-R${st.R}-e${st.e}.txt`, xyz(), 'text/plain') }, 'Download .txt')),
        note('XYZ points (mm) suit SolidWorks "Curve Through XYZ Points" and Fusion/Onshape spline import scripts.')));
    }
    root.append(card('Parameters', grid(nf('Ring pins N', st, 'N', changed, { stepper: true, min: 3 }), nf('Pin circle radius R (mm)', st, 'R', changed), nf('Ring pin radius rp (mm)', st, 'rp', changed), nf('Eccentricity e (mm)', st, 'e', changed),
      ), more(nf('Output pins (count)', st, 'outPins', changed, { stepper: true, min: 0 }), nf('Output pin Ø (mm)', st, 'outPinD', changed), nf('Output pin PCD (mm)', st, 'outPCD', changed))), res);
    update();
  }
});

/* ---------- Hexapod leg inverse kinematics ---------- */
CALC.legIK = function ({ coxa, femur, tibia, x, y, z }) {
  const C = num(coxa), F = num(femur), T = num(tibia), X = num(x), Y = num(y), Z = num(z);
  const gamma = Math.atan2(Y, X); const L = Math.hypot(X, Y) - C; const D = Math.hypot(L, Z);
  if (D > F + T || D < Math.abs(F - T) || D === 0) return { reach: false, D, max: F + T };
  const a1 = Math.atan2(Z, L), a2 = Math.acos((F * F + D * D - T * T) / (2 * F * D)); const femurA = a1 + a2;
  const knee = Math.acos((F * F + T * T - D * D) / (2 * F * T));
  return { reach: true, coxa: gamma * 180 / Math.PI, femur: femurA * 180 / Math.PI, knee: knee * 180 / Math.PI, tibiaRel: (knee - Math.PI) * 180 / Math.PI, D, L, kx: C + F * Math.cos(femurA), kz: F * Math.sin(femurA) };
};
tool({
  id: 'hexapod', name: 'Leg inverse kinematics', group: 'Engineering', icon: '🕷️',
  desc: '3-servo leg IK (coxa, femur, tibia): foot position → joint and servo angles, with a side view.',
  render(root) {
    const [st, save] = persisted('hexapod', { coxa: '45', femur: '100', tibia: '160', x: '150', y: '0', z: '-90', offC: '90', offF: '90', offT: '0', invC: false, invF: false, invT: false });
    const res = out(); const changed = () => { save(); update(); };
    function update() {
      clear(res); const r = CALC.legIK(st);
      if (!r.reach) { res.append(card(null, h('p', { class: 'err' }, `Out of reach: the foot is ${fmt(r.D, 1)} mm from the femur joint, but femur + tibia = ${fmt(r.max, 0)} mm.`))); return; }
      const servo = (a, off, inv) => { const v = num(off) + (inv ? -a : a); return v; };
      const sC = servo(r.coxa, st.offC, st.invC), sF = servo(r.femur, st.offF, st.invF), sT = servo(r.knee, st.offT, st.invT);
      const bad = v => v < 0 || v > 180;
      const W = 320, Hh = 210, C = num(st.coxa); const zMax = Math.max(0, r.kz, num(st.z)), zMin = Math.min(0, r.kz, num(st.z)); const xMax = Math.max(C + r.L, r.kx, C) || 1;
      const sc = Math.min((W - 40) / xMax, (Hh - 50) / Math.max(1, zMax - zMin)); const ox = 20, oy = 20 + zMax * sc;
      const P = (x, z) => [ox + x * sc, oy - z * sc];
      const pts = [P(0, 0), P(C, 0), P(r.kx, r.kz), P(C + r.L, num(st.z))];
      const s = svg('svg', { viewBox: `0 0 ${W} ${Hh}`, width: '100%', style: 'max-width:420px;display:block;margin:0 auto' });
      s.appendChild(svg('line', { x1: 0, x2: W, y1: P(0, num(st.z))[1], y2: P(0, num(st.z))[1], stroke: 'var(--line)', 'stroke-dasharray': '4 3' }));
      s.appendChild(svg('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: 'none', stroke: 'var(--accent)', 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      pts.forEach((p, i) => s.appendChild(svg('circle', { cx: p[0], cy: p[1], r: i === 3 ? 5 : 6, fill: i === 3 ? 'var(--bad)' : 'var(--text)' })));
      s.appendChild(svg('text', { x: W - 6, y: Hh - 6, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)' }, 'Side view in the leg plane · red = foot'));
      res.append(card('Angles', s, table(['Joint', 'Geometric', 'Servo command'], [
        ['Coxa (yaw)', fmt(r.coxa, 1) + '°', h('b', { class: bad(sC) ? 'bad' : '' }, fmt(sC, 1) + '°')],
        ['Femur (lift, + up)', fmt(r.femur, 1) + '°', h('b', { class: bad(sF) ? 'bad' : '' }, fmt(sF, 1) + '°')],
        ['Tibia (knee interior)', fmt(r.knee, 1) + '°', h('b', { class: bad(sT) ? 'bad' : '' }, fmt(sT, 1) + '°')]]),
        note('Foot position is relative to the coxa joint: x outward, y sideways, z up (negative = below). Servo command = offset ± angle; flip "invert" if a servo is mounted the other way. Red = outside 0–180°.'),
        h('p', { class: 'small', style: 'margin-top:8px' }, h('code', null, `servoWrite(coxa, ${Math.round(sC)}); servoWrite(femur, ${Math.round(sF)}); servoWrite(tibia, ${Math.round(sT)});`))));
    }
    root.append(card('Leg', h('div', { class: 'grid g3' }, nf('Coxa (mm)', st, 'coxa', changed), nf('Femur (mm)', st, 'femur', changed), nf('Tibia (mm)', st, 'tibia', changed))),
      card('Foot position (mm)', h('div', { class: 'grid g3' }, nf('x (out)', st, 'x', changed, { neg: true }), nf('y (side)', st, 'y', changed, { neg: true }), nf('z (up)', st, 'z', changed, { neg: true }))),
      card('Servo mapping', fold('Offsets and directions', h('div', { class: 'grid g3' }, nf('Coxa offset °', st, 'offC', changed, { neg: true }), nf('Femur offset °', st, 'offF', changed, { neg: true }), nf('Tibia offset °', st, 'offT', changed, { neg: true }), cf('Invert coxa', st, 'invC', changed), cf('Invert femur', st, 'invF', changed), cf('Invert tibia', st, 'invT', changed)))), res);
    update();
  }
});

/* ---------- Electronics toolkit ---------- */
const AWG = { '24 AWG': 0.205, '22 AWG': 0.326, '20 AWG': 0.518, '18 AWG': 0.823, '16 AWG': 1.31, '14 AWG': 2.08, '12 AWG': 3.31, '10 AWG': 5.26 };
const E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
CALC.nextE12 = v => { if (!(v > 0)) return NaN; const d = Math.pow(10, Math.floor(Math.log10(v))); for (const e of E12) if (e * d >= v - 1e-9) return e * d; return 10 * d; };
tool({
  id: 'electronics', name: 'Electronics', group: 'Engineering', icon: '⚡',
  desc: 'Resistor colour code, Ohm’s law, cable voltage drop, LED resistor, RC time constant and battery life.',
  render(root) {
    const [st, save] = persisted('electronics', { tab: 'colour', len: '5', I: '10', area: '1.5', V: '24', Vs: '5', Vf: '2.0', nLed: '1', ILed: '20', R: '10000', C: '0.000001', pct: '63.2', cap: '2000', Ia: '50', Is: '0.1', duty: '5' });
    const body = h('div'), res = out(); const changed = () => { save(); calc(); };
    function draw() {
      clear(body);
      if (st.tab === 'colour' || st.tab === 'ohm') { RESISTOR.render(body, st.tab); return; }
      if (st.tab === 'drop') body.append(card('Cable voltage drop (DC, copper, out and back)', grid(nf('Cable length one way (m)', st, 'len', changed), nf('Current (A)', st, 'I', changed),
        sf('Conductor size', st, 'area', [['0.5', '0.5 mm²'], ['0.75', '0.75 mm²'], ['1', '1.0 mm²'], ['1.5', '1.5 mm²'], ['2.5', '2.5 mm²'], ['4', '4 mm²'], ['6', '6 mm²'], ['10', '10 mm²'], ...Object.entries(AWG).map(([k, v]) => [String(v), k])], changed), nf('Supply voltage (V)', st, 'V', changed))));
      else if (st.tab === 'led') body.append(card('LED series resistor', grid(nf('Supply (V)', st, 'Vs', changed), nf('LED forward voltage (V)', st, 'Vf', changed, { hint: 'Red ≈2.0, green ≈2.2, blue/white ≈3.0' }), nf('LEDs in series', st, 'nLed', changed), nf('Current (mA)', st, 'ILed', changed))));
      else if (st.tab === 'rc') body.append(card('RC circuit', grid(nf('R (Ω)', st, 'R', changed), nf('C (F)', st, 'C', changed, { hint: '1 µF = 0.000001' }), nf('Charge to (%)', st, 'pct', changed))));
      else body.append(card('Battery life', grid(nf('Capacity (mAh)', st, 'cap', changed), nf('Active current (mA)', st, 'Ia', changed), nf('Sleep current (mA)', st, 'Is', changed), nf('Active time (%)', st, 'duty', changed))));
      body.append(res); calc();
    }
    function calc() {
      clear(res);
      if (st.tab === 'drop') { const R = 2 * num(st.len) * 0.0172 / num(st.area); const Vd = R * num(st.I); const p = Vd / num(st.V);
        res.append(card(null, stats(stat('Voltage drop', sig(Vd, 3) + ' V', 'hero'), stat('Percent of supply', h('span', { class: p <= 0.03 ? 'good' : p <= 0.05 ? 'warn' : 'bad' }, pct(p))), stat('Voltage at load', sig(num(st.V) - Vd, 4) + ' V'), stat('Cable loss', sig(Vd * num(st.I), 3) + ' W')), note('ρ copper = 0.0172 Ω·mm²/m at 20 °C. Aim for under 3–5%. Check current rating separately.'))); }
      else if (st.tab === 'led') { const Vr = num(st.Vs) - num(st.Vf) * num(st.nLed); const I = num(st.ILed) / 1000; const R = Vr / I;
        res.append(card(null, Vr <= 0 ? h('p', { class: 'err' }, 'Supply is too low for that many LEDs in series.') : stats(stat('Resistor', fmt(R, 1) + ' Ω', 'hero'), stat('Next E12 value up', ohms(CALC.nextE12(R))), stat('Resistor power', sig(Vr * I, 3) + ' W'), stat('Actual current with E12', sig(Vr / CALC.nextE12(R) * 1000, 3) + ' mA')))); }
      else if (st.tab === 'rc') { const tau = num(st.R) * num(st.C); const f = 1 / (2 * Math.PI * tau); const t = -tau * Math.log(1 - Math.min(99.99, num(st.pct)) / 100);
        res.append(card(null, stats(stat('Time constant τ', sig(tau, 4) + ' s', 'hero'), stat('Cut-off frequency', sig(f, 4) + ' Hz'), stat(`Time to ${fmt(num(st.pct))}%`, sig(t, 4) + ' s'), stat('≈ fully charged (5τ)', sig(5 * tau, 4) + ' s')))); }
      else { const d = num(st.duty) / 100; const avg = num(st.Ia) * d + num(st.Is) * (1 - d); const hrs = num(st.cap) * 0.8 / avg;
        res.append(card(null, stats(stat('Battery life', hrs > 48 ? fmt(hrs / 24, 1) + ' days' : fmt(hrs, 1) + ' h', 'hero'), stat('Average current', sig(avg, 4) + ' mA'), stat('Hours', fmt(hrs, 0))), note('Assumes 80% of rated capacity is usable.'))); }
    }
    const tabs = seg([['colour', 'Colour code'], ['ohm', 'Ohm’s law'], ['drop', 'Volt drop'], ['led', 'LED'], ['rc', 'RC'], ['batt', 'Battery']], st.tab, v => { st.tab = v; save(); draw(); }); tabs.classList.add('wrap');
    root.append(tabs, body);
    draw();
  }
});
