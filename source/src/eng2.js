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
