/* ================= Ease-of-use layer: icons, help, examples, search actions, swipe, usage, bin, automation ================= */

/* ---------- Icons ---------- */
function ic(name, size = 20) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ic-svg');
  s.innerHTML = ICONS[name] || ICONS['circle-dot']; return s;
}
const TOOL_ICON = {
  split: 'hand-coins', bills: 'receipt-pound-sterling', subs: 'repeat', pay: 'banknote', loan: 'graduation-cap', savings: 'piggy-bank', fuel: 'fuel', unitprice: 'scale', spending: 'credit-card',
  networth: 'trending-up', debt: 'trending-down', growth: 'sprout', pension: 'tree-palm', mileage: 'car', hourly: 'clock', rentsplit: 'house', warranty: 'shield-check', currency: 'coins',
  degree: 'award', deadlines: 'hourglass', pomodoro: 'timer', flashcards: 'layers', revision: 'calendar-check', timetable: 'calendar-days', references: 'book-open', thermofluids: 'thermometer',
  units: 'ruler', gearbox: 'cog', fits: 'crosshair', oee: 'factory', threads: 'bolt', cpk: 'target', stackup: 'square-stack', bolt: 'wrench', beam: 'ruler-dimension-line', bearing: 'circle-dot',
  belt: 'infinity', conveyor: 'package', cycloidal: 'flower', hexapod: 'bug', electronics: 'zap',
  recipe: 'chef-hat', dates: 'cake', notes: 'notebook-pen', habits: 'circle-check', car: 'car-front', gifts: 'gift', qr: 'qr-code', random: 'dices'
};
const GROUP_META = { 'Money': { icon: 'wallet', short: 'Money', slug: 'money', hue: 'g-money' }, 'Uni & study': { icon: 'graduation-cap', short: 'Study', slug: 'study', hue: 'g-study' }, 'Engineering': { icon: 'cog', short: 'Engineering', slug: 'eng', hue: 'g-eng' }, 'Everyday': { icon: 'sparkles', short: 'Everyday', slug: 'everyday', hue: 'g-life' } };
const groupBySlug = s => Object.keys(GROUP_META).find(g => GROUP_META[g].slug === s);
function toolIcon(t, size = 20) { return h('span', { class: 'tico ' + (GROUP_META[t.group] || {}).hue }, ic(TOOL_ICON[t.id] || 'circle-dot', size)); }

/* ---------- Glossary for ⓘ buttons ---------- */
const GLOSS = [
  ['\\bAER\\b', 'AER', 'Annual Equivalent Rate – the interest a savings account pays over a year, including interest on interest. Higher is better.'],
  ['\\bAPR\\b', 'APR', 'Annual Percentage Rate – the yearly cost of borrowing, including interest and most fees. Paying off the highest APR first saves the most money.'],
  ['\\bCpk\\b', 'Cpk', 'How well a process stays inside its limits, allowing for it being off-centre. Under 1.0 means parts out of spec; 1.33 is a common minimum; 1.67+ for critical features.'],
  ['\\bCp\\b', 'Cp', 'How the spread of the process compares to the tolerance width, assuming it is centred. Cpk is the one that matters – Cp shows the best you could get by centring.'],
  ['LSL|Lower spec', 'Spec limits', 'LSL and USL are the lowest and highest acceptable values from the drawing (e.g. 25.000 to 25.021 mm).'],
  ['USL|Upper spec', 'Spec limits', 'LSL and USL are the lowest and highest acceptable values from the drawing (e.g. 25.000 to 25.021 mm).'],
  ['\\bK1\\b', 'K1', 'K1 = e × N ÷ R. It must stay below 1 or the cycloidal disc profile loops over itself. Around 0.5–0.8 is typical.'],
  ['Eccentricity', 'Eccentricity e', 'How far the cycloidal disc centre is offset from the input shaft. It sets the lobe depth – bigger e means deeper lobes but higher K1.'],
  ['Nut factor', 'Nut factor K', 'A single number for all the friction in a bolted joint. Dry steel ≈ 0.2; oiled ≈ 0.15; with anti-seize ≈ 0.12. Lower K means more clamp force for the same torque.'],
  ['Proof load', 'Proof load', 'The force a bolt can take without permanent stretch: proof strength × stress area. Tighten to about 75% of it for reusable joints.'],
  ['Stress area', 'Stress area', 'The effective cross-section of a threaded bolt used for strength sums – a bit less than the area of the plain shank.'],
  ['Friction μ', 'Friction μ', 'How grippy the belt is on its support. A belt sliding on a steel bed ≈ 0.3–0.5; a belt on rollers ≈ 0.03–0.05.'],
  ['Roughness', 'Roughness ε', 'The average height of bumps inside the pipe. Smooth plastic or copper ≈ 0.0015 mm; steel ≈ 0.045 mm. Rougher pipes lose more pressure.'],
  ['Reynolds', 'Reynolds number', 'Ratio of inertial to viscous forces, Re = ρvD/μ. In pipes: under 2300 is smooth (laminar) flow, over 4000 is turbulent.'],
  ['Friction factor', 'Friction factor f', 'The Darcy friction factor – how much pressure is lost per pipe diameter of length. Found from Re and roughness.'],
  ['Head loss', 'Head loss', 'Pressure drop expressed as the height of fluid it would lift, in metres.'],
  ['Repayment threshold', 'Repayment threshold', 'You only repay your student loan on income above this. Plan 5 is £25,000 a year; you pay 9% of everything over it.'],
  ['Pension type', 'Pension type', 'Net pay: comes off before income tax. Salary sacrifice: comes off before tax and National Insurance, so it saves the most. Relief at source: taken after tax and the pension company adds basic-rate tax back. Your payslip or HR will say which.'],
  ['\\bOEE\\b', 'OEE', 'Overall Equipment Effectiveness = availability × performance × quality. 85% is often called world-class; 60% is typical.'],
  ['Takt', 'Takt time', 'How often one unit must be finished to meet customer demand: available time ÷ units needed.'],
  ['Ideal cycle', 'Ideal cycle time', 'The fastest a machine can make one part when nothing goes wrong – from the spec or best ever run.'],
  ['work content', 'Work content', 'Total hands-on time to make one unit across every station. Divide by takt to find how many operators you need.'],
  ['Dynamic rating C', 'Dynamic rating C', 'From the bearing catalogue: the load that gives 1 million revolutions of life. Bigger C, longer life.'],
  ['X factor|Y factor', 'X and Y factors', 'Catalogue factors that turn radial and axial load into one equivalent load P = X·Fr + Y·Fa. With no axial load use X = 1, Y = 0.'],
  ['Equivalent load', 'Equivalent load P', 'Radial and axial loads combined into one number for the life calculation.'],
  ['Reliability', 'Reliability', 'L10 means 90% of bearings will last at least this long. Asking for 95% or 99% gives a shorter, safer figure.'],
  ['inertia', 'Inertia ratio', 'Load inertia (as felt at the motor) ÷ motor rotor inertia. Under about 10:1 keeps servo and BLDC motors easy to tune; over 30:1 gets wobbly.'],
  ['Wrap', 'Wrap angle', 'How far the belt wraps around the small pulley. Below about 120° belts can slip or timing belts can jump teeth.'],
  ['Nominal size', 'Nominal size', 'The basic diameter both parts are designed to, e.g. 25 mm. Limits are given as small deviations from it.'],
  ['Second moment', 'Second moment of area I', 'How stiff a cross-section shape is in bending. Doubling height makes a rectangle 8× stiffer.'],
  ['Safety factor', 'Safety factor', 'How many times stronger the part is than it needs to be. Under 1 means it will yield; 1.5–3 is usual for machines.'],
  ['Span / deflection', 'Span ÷ deflection', 'Bigger is stiffer. L/360 is a common limit for structures; machines usually need much stiffer.'],
  ['Temp\\. coeff', 'Temperature coefficient', 'How much the resistance changes per °C, in parts per million (ppm/K).'],
  ['Time constant', 'Time constant τ', 'τ = R × C. After one τ a capacitor reaches 63% of the supply; after 5τ it is basically full.'],
  ['% thread', '% thread', 'How deep the tapped thread is compared with the full form. 75% gives nearly full strength and is much easier to tap than 100%.'],
  ['Pay off first', 'Avalanche vs snowball', 'Avalanche pays the highest-interest debt first – always cheapest. Snowball pays the smallest balance first – costs a little more but you clear debts sooner, which helps motivation.'],
  ['Shared-space share', 'Shared space', 'The part of the rent that pays for rooms everyone uses (kitchen, lounge, bathroom). It is split equally; the rest is split by bedroom size.'],
  ['Net worth', 'Net worth', 'Everything you own (cash, savings, investments, car) minus everything you owe (cards, loans).'],
  ['Level weightings|Level [4-7]\\b', 'Level weightings', 'How much each year counts towards your final degree mark. Check your programme regulations – 25% Level 5 and 75% Level 6 is common.'],
  ['Belt pull', 'Belt pull', 'The pulling force at the drum surface: output torque ÷ drum radius.'],
  ['Losses', 'Losses', 'Power turned into heat in the gearbox: input power × (1 − efficiency).']
];
let _glossRe = null;
const GLOSS_RE = () => _glossRe || (_glossRe = GLOSS.map(([p, t, x]) => [new RegExp(p, 'i'), t, x]));

/* ---------- How to use (3 steps) and one-time tips ---------- */
const HOWTO = {
  split: ['Add everyone in People.', 'Add each cost with who paid – or tap Scan a receipt to split by item.', 'Settle up shows who pays who; tap Mark paid once it’s done.'],
  bills: ['Add every regular bill and how often it’s paid.', 'Add the day of the month it leaves your account.', 'See the true monthly and yearly cost and what’s coming up.'],
  subs: ['Add each subscription with its cost and billing cycle.', 'Add any renewal date so it can work out the next one.', 'Tick "Thinking of cancelling" to see what you’d save.'],
  pay: ['Enter your salary.', 'Pick your pension type and student loan plan.', 'Read your take-home per month, year and week.'],
  loan: ['Pick your plan and enter your balance.', 'Enter your salary and expected pay rises.', 'See monthly repayments and whether it clears before write-off.'],
  savings: ['Name the goal and enter the target.', 'Enter what you’ve saved and a target date.', 'See how much to save each month – or when you’ll get there.'],
  fuel: ['Enter the distance and your car’s mpg.', 'Enter the pump price in pence per litre.', 'Add people to split it and share the result.'],
  unitprice: ['Add each pack: price and size.', 'For multipacks set Packs (e.g. 4 × 330 ml).', 'The cheapest per kg, litre or item is marked Best value.'],
  spending: ['Tap Add (or + on Home) whenever you spend.', 'Set a monthly budget per category in Budgets & rules.', 'Import a bank CSV to fill in a whole month at once.'],
  networth: ['Add what you own (accounts, savings, car).', 'Add what you owe (cards, loans).', 'A snapshot is saved monthly so you can see the trend.'],
  debt: ['Add each debt with balance, APR and minimum payment.', 'Add any extra you can pay each month.', 'See your debt-free date and which order saves most.'],
  growth: ['Enter a starting amount and monthly saving.', 'Enter a growth rate and how many years.', 'See the final value, in today’s money too.'],
  pension: ['Enter your age and pot.', 'Enter salary and contribution percentages.', 'See your pot at retirement and the income it could give.'],
  mileage: ['Add each business trip with miles.', 'Add parking, trains and other costs.', 'Share the summary with whoever pays your expenses.'],
  hourly: ['Choose hourly or salary.', 'Enter the amount and hours per week.', 'See every other pay period, plus take-home.'],
  rentsplit: ['Enter the total rent and shared bills.', 'Add each room with its size.', 'Share the fair split with your housemates.'],
  warranty: ['Add the item, date bought and warranty length.', 'Snap the receipt so it’s never lost.', 'Tap the calendar icon to be reminded before cover ends.'],
  currency: ['Enter an amount.', 'Pick the currencies.', 'Rates update when online and are kept for offline use.'],
  degree: ['Set how much each year counts.', 'Add each module with credits and your mark.', 'Leave marks blank to see what you need on the rest.'],
  deadlines: ['Add each exam or hand-in with its date.', 'Swipe a row right or tick Done when it’s finished.', 'Tap the calendar icon to get a reminder.'],
  pomodoro: ['Tap Start and focus until it rings.', 'Take the short break, then go again.', 'Every 4th break is a longer one.'],
  flashcards: ['Make a deck for each module.', 'Add cards: question on the front, answer on the back.', 'Study the due cards each day and rate how well you knew it.'],
  revision: ['Add each exam with its date.', 'List its topics, separated by commas.', 'Follow today’s sessions and tick them off.'],
  timetable: ['Add each weekly class with day, time and room.', 'See what’s on now and next.', 'Add any class to your calendar as a weekly event.'],
  references: ['Pick the style your course uses.', 'Choose the source type and fill in the details.', 'Add it to your list and copy the whole list into your work.'],
  thermofluids: ['Pick a tab: pipe flow, ideal gas or heat.', 'Choose a fluid or material preset.', 'Fill in what you know – results update instantly.'],
  units: ['Pick what you’re converting (length, torque…).', 'Type the value and pick its unit.', 'Tap any result to copy it.'],
  gearbox: ['Enter the motor speed and torque.', 'Enter the ratio, or the gear teeth for each stage.', 'Add a roller size to get belt speed and pull.'],
  fits: ['Enter the nominal size.', 'Pick a hole and shaft tolerance, or tap a common fit.', 'Read the limits and whether it’s a clearance, transition or interference fit.'],
  oee: ['Takt tab: enter shift time and demand.', 'OEE tab: enter planned time, downtime and counts.', 'Results update as you type.'],
  threads: ['Search for a thread size.', 'Read the tap drill and clearance holes.', 'Use Custom for any diameter and pitch.'],
  cpk: ['Paste your measurements.', 'Enter the lower and upper spec limits.', 'Read Cpk – 1.33 or more is usually fine.'],
  stackup: ['Add each dimension in the chain.', 'Mark whether it opens (+) or closes (−) the gap.', 'Compare worst case with RSS.'],
  bolt: ['Pick the bolt size and grade.', 'Pick the friction (nut factor).', 'Read the tightening torque.'],
  beam: ['Pick the support and load case.', 'Pick the material and section.', 'Read the deflection, stress and safety factor.'],
  bearing: ['Enter C from the catalogue.', 'Enter the loads and speed.', 'Read the life in hours.'],
  belt: ['Enter both pulley sizes and the centre distance.', 'Add the timing belt pitch if it has teeth.', 'Use a stock belt length to find the centre distance.'],
  conveyor: ['Enter the load, belt speed and drum size.', 'Enter the gearbox ratio and efficiency.', 'Read the motor torque, speed and power.'],
  cycloidal: ['Enter ring pins, pin circle, pin size and eccentricity.', 'Keep K1 green (below 1).', 'Copy the XYZ points into CAD.'],
  hexapod: ['Enter the leg link lengths.', 'Enter where you want the foot.', 'Read the servo angles – adjust offsets to match your build.'],
  electronics: ['Pick a tab at the top.', 'Fill in the values you know.', 'Results update instantly.'],
  recipe: ['Paste the ingredients, one per line.', 'Enter how many it serves and how many you need.', 'Copy the scaled list.'],
  dates: ['Add birthdays and anniversaries with the real year.', 'See how many days to go and ages.', 'Tap the calendar icon for a yearly reminder.'],
  notes: ['Tap + Note or + Checklist.', 'Type – it saves as you go.', 'Swipe a list item right to tick it, left to delete.'],
  habits: ['Add a habit.', 'Tap a day to tick it.', 'Keep the streak going.'],
  car: ['Add your registration.', 'Add MOT, service, tax and insurance dates.', 'Tap the calendar icons for reminders.'],
  gifts: ['Add a person (use the same name as in Birthdays).', 'Jot down ideas with prices and links.', 'Tap the status to move it from idea → bought → given.'],
  qr: ['Pick link, Wi-Fi or contact.', 'Fill in the details.', 'Save the image or show it on screen.'],
  random: ['List the options, one per line.', 'Tap Pick one, Make teams or Shuffle.', 'Use the other tabs for dice and numbers.']
};
const TIPS = {
  split: 'Tip: tap a person’s name to add their Monzo.me or PayPal.me link – settle-up then gets a Pay button.',
  spending: 'Tip: on Home, tap + and type something like “£12 Tesco” – it fills everything in.',
  bills: 'Tip: monthly bills with a due day are added to your Spending tracker automatically on that day.',
  deadlines: 'Tip: swipe a deadline right to mark it done.',
  notes: 'Tip: swipe left on anything to delete it – Settings → Recently deleted keeps it for 30 days.',
  flashcards: 'Tip: paste lots of cards at once as “question | answer” lines.',
  units: 'Tip: tap a result to copy it.'
};

/* ---------- Example data (try a tool before filling it in) ---------- */
const dPlus = n => { const d = new Date(); d.setDate(d.getDate() + n); return isoOf(d); };
const mAgo = (n, day) => { const d = new Date(); d.setMonth(d.getMonth() - n, day); return isoOf(d); };
const EXAMPLES = {
  split: () => ({ people: [{ id: 'a', name: 'Me' }, { id: 'b', name: 'Alex' }, { id: 'c', name: 'Sam' }], expenses: [
    { id: uid(), desc: 'Tesco shop', amount: '42.60', paidBy: 'a', w: { a: 1, b: 1, c: 1 }, uneven: false },
    { id: uid(), desc: 'Pizza night', amount: '36.00', paidBy: 'b', w: { a: 1, b: 1, c: 1 }, uneven: false },
    { id: uid(), desc: 'Taxi home', amount: '18.40', paidBy: 'c', w: { a: 1, b: 1, c: 0 }, uneven: false }] }),
  bills: () => ({ income: '1850', bills: [{ name: 'Rent', amount: '650', freq: 'monthly', day: '1', cat: 'Housing' }, { name: 'Energy', amount: '85', freq: 'monthly', day: '15', cat: 'Utilities' },
    { name: 'Council tax', amount: '120', freq: 'monthly', day: '10', cat: 'Council tax' }, { name: 'Phone', amount: '18', freq: 'monthly', day: '22', cat: 'Phone & internet' }, { name: 'Car insurance', amount: '540', freq: 'yearly', day: '', cat: 'Insurance' }] }),
  subs: () => ({ subs: [{ name: 'Spotify', cost: '11.99', cycle: 'monthly', renew: dPlus(5), cancel: false }, { name: 'Netflix', cost: '10.99', cycle: 'monthly', renew: dPlus(17), cancel: true }, { name: 'Amazon Prime', cost: '95', cycle: 'yearly', renew: dPlus(80), cancel: false }, { name: 'Gym', cost: '29', cycle: 'monthly', renew: dPlus(2), cancel: false }] }),
  spending: () => ({ cats: clone(SPEND_CATS), rules: SPEND_RULES, tab: 'month', month: monthKey(new Date()), entries: [
    ['Groceries', '23.40', 'Tesco', 0], ['Eating out', '8.50', 'Greggs', 0], ['Transport', '45.00', 'Shell', 1], ['Fun', '12.00', 'Cinema', 2], ['Groceries', '31.10', 'Aldi', 3], ['Shopping', '24.99', 'Amazon', 4],
    ['Groceries', '210', 'Groceries', 31], ['Eating out', '64', 'Eating out', 32], ['Transport', '95', 'Fuel', 33], ['Groceries', '188', 'Groceries', 62], ['Fun', '40', 'Gig', 63]
  ].map(([cat, amount, note, ago]) => ({ id: uid(), date: dPlus(-ago), amount, cat, note })) }),
  deadlines: () => ({ items: [{ name: 'Thermofluids exam', date: dPlus(9), time: '09:30', done: false }, { name: 'Business pitch report', date: dPlus(30), time: '23:59', done: false }, { name: 'FYP progress meeting', date: dPlus(3), time: '14:00', done: false }] }),
  dates: () => ({ items: [{ name: 'Mum’s birthday', date: (() => { const d = new Date(); d.setDate(d.getDate() + 12); d.setFullYear(1972); return isoOf(d); })(), kind: 'Birthday' }, { name: 'Our anniversary', date: (() => { const d = new Date(); d.setDate(d.getDate() + 40); d.setFullYear(2023); return isoOf(d); })(), kind: 'Anniversary' }] }),
  networth: () => ({ items: [{ name: 'Current account', value: '850', kind: 'asset' }, { name: 'Savings', value: '2400', kind: 'asset' }, { name: 'Stocks & shares ISA', value: '1200', kind: 'asset' }, { name: 'Credit card', value: '300', kind: 'debt' }], loan: false }),
  mileage: () => ({ trips: [{ date: dPlus(-6), desc: 'Supplier visit', miles: '42', vehicle: 'car', ret: true }, { date: dPlus(-2), desc: 'Customer site', miles: '18', vehicle: 'car', ret: true }], costs: [{ date: dPlus(-6), desc: 'Parking', amount: '6.50' }], paidRate: '' }),
  warranty: () => ({ items: [{ id: uid(), name: 'Headphones', date: mAgo(10, 3), price: '149', months: '12', shop: 'Currys', photo: '' }, { id: uid(), name: 'Laptop', date: mAgo(5, 20), price: '899', months: '24', shop: 'John Lewis', photo: '' }] }),
  degree: () => ({ w4: '0', w5: '25', w6: '75', target: '70', modules: [{ name: 'Year 2 average', credits: '120', mark: '66', level: '5' }, { name: 'Engineering management', credits: '20', mark: '72', level: '6' }, { name: 'Final year project', credits: '40', mark: '', level: '6' }, { name: 'Thermofluids', credits: '20', mark: '', level: '6' }, { name: 'Business development', credits: '20', mark: '', level: '6' }] }),
  flashcards: () => ({ decks: [{ id: uid(), name: 'Thermofluids', cards: [['Reynolds number?', 'Re = ρvD/μ – inertial ÷ viscous forces'], ['Laminar pipe flow below…', 'Re ≈ 2300'], ['Darcy–Weisbach', 'Δp = f (L/D) ρv²/2'], ['Ideal gas law', 'pV = mRT']].map(([f, b]) => ({ id: uid(), f, b })) }] }),
  revision: () => ({ exams: [{ name: 'Thermofluids', date: dPlus(14), topics: 'Pipe flow, Heat exchangers, Power cycles, Refrigeration' }, { name: 'Control', date: dPlus(21), topics: 'Transfer functions, Root locus, Bode plots' }], perDay: '3', start: todayISO(), rest: 'Sun', done: {}, all: false }),
  timetable: () => ({ classes: [{ day: 'Mon', start: '09:00', end: '11:00', title: 'Thermofluids', kind: 'Lecture', room: 'P335' }, { day: 'Tue', start: '13:00', end: '14:00', title: 'FYP meeting', kind: 'Tutorial', room: 'Behnam’s office' }, { day: 'Wed', start: '08:00', end: '16:30', title: 'Parvalux', kind: 'Work', room: '' }, { day: 'Thu', start: '10:00', end: '12:00', title: 'Control lab', kind: 'Lab', room: 'Lab 2' }] }),
  references: () => ({ style: 'apa', draft: { type: 'book', authors: '', year: '', title: '' }, refs: [{ type: 'book', authors: 'Çengel, Yunus\nCimbala, John', year: '2018', title: 'Fluid mechanics: fundamentals and applications', edition: '4', publisher: 'McGraw-Hill' }, { type: 'website', authors: '', site: 'BBC News', year: '2026', title: 'Engineering skills shortage', url: 'https://www.bbc.co.uk/news', accessed: todayISO() }] }),
  notes: () => ({ notes: [{ id: uid(), title: 'Shopping', type: 'list', body: '', items: ['Milk', 'Eggs', 'Bread', 'Coffee'].map((t, i) => ({ id: uid(), t, done: i === 1 })), updated: Date.now(), pin: true }, { id: uid(), title: 'Ideas for FYP', type: 'note', body: 'Try a 12-pin ring with e = 1.5 mm\nAsk about printing the disc in PETG', items: [], updated: Date.now() - 86400000, pin: false }] }),
  habits: () => ({ habits: [{ id: uid(), name: 'Revise 30 min', log: Object.fromEntries([1, 2, 3, 5].map(n => [dPlus(-n), 1])) }, { id: uid(), name: 'Gym', log: Object.fromEntries([2, 4].map(n => [dPlus(-n), 1])) }, { id: uid(), name: 'Read 10 pages', log: { [dPlus(-1)]: 1 } }] }),
  car: () => ({ cars: [{ name: 'Fiesta', reg: 'AB12 CDE', mot: dPlus(20), service: dPlus(75), tax: dPlus(45), insurance: dPlus(130), breakdown: '', mileage: '48210' }] }),
  gifts: () => ({ people: [{ id: uid(), name: 'Mum', budget: '40', ideas: [{ id: uid(), t: 'Garden centre voucher', price: '25', url: '', status: 'idea' }, { id: uid(), t: 'Photo book', price: '30', url: '', status: 'bought' }] }] })
};
const EX_EMPTY = {
  split: s => !(s.expenses || []).length, bills: s => !(s.bills || []).some(b => num(b.amount)), subs: s => !(s.subs || []).length, spending: s => !(s.entries || []).length,
  deadlines: s => !(s.items || []).length, dates: s => !(s.items || []).length, networth: s => !(s.items || []).some(i => num(i.value)), mileage: s => !(s.trips || []).length,
  warranty: s => !(s.items || []).length, degree: s => !(s.modules || []).some(m => has(m.mark)), flashcards: s => !(s.decks || []).length, revision: s => !(s.exams || []).some(e => e.date),
  timetable: s => !(s.classes || []).length, references: s => !(s.refs || []).length, notes: s => !(s.notes || []).length, habits: s => !(s.habits || []).length,
  car: s => !(s.cars || []).some(c => c.mot || c.service || c.tax || c.insurance), gifts: s => !(s.people || []).length
};
function exampleBanner(id) {
  if (!EXAMPLES[id]) return null; const meta = Meta.get(); meta.example = meta.example || {};
  if (meta.example[id]) return h('div', { class: 'ex-banner' }, ic('sparkles', 16), h('span', { class: 'grow' }, 'You’re looking at example data.'),
    h('button', { class: 'btn sm ghost', type: 'button', onclick: async () => { if (!(await ask('Clear the example data from this tool? Anything you added to it goes too.', 'Clear'))) return; Store.remove(id); const m = Meta.get(); delete (m.example || {})[id]; Meta.set(m); route(); } }, 'Clear it'));
  const st = Store.get(id, null); if (st && !(EX_EMPTY[id] && EX_EMPTY[id](st))) return null;
  return h('div', { class: 'ex-banner' }, ic('lightbulb', 16), h('span', { class: 'grow' }, 'New here? See how it works first.'),
    h('button', { class: 'btn sm soft', type: 'button', onclick: () => { Store.set(id, EXAMPLES[id]()); const m = Meta.get(); m.example = m.example || {}; m.example[id] = 1; Meta.set(m); route(); } }, 'Try with example data'));
}

/* ---------- Usage (for "most used" sorting) ---------- */
function bumpUsage(id) { const u = Store.get('_usage', {}); const o = u[id] || { n: 0, last: 0 }; o.n++; o.last = Date.now(); u[id] = o; Store.set('_usage', u); }
function usageScore(id) { const o = Store.get('_usage', {})[id]; if (!o) return 0; const days = (Date.now() - o.last) / DAY; return o.n / (1 + days / 21); }
const hiddenTools = () => Prefs.get().hidden || {};
function visibleTools(group) { const hid = hiddenTools(); return TOOLS.filter(t => (!group || t.group === group) && !hid[t.id]); }
function byUse(list) { const u = Store.get('_usage', {}); const sc = id => { const o = u[id]; return o ? o.n / (1 + (Date.now() - o.last) / DAY / 21) : 0; }; return list.map((t, i) => [t, sc(t.id), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]); }

/* ---------- Natural-language spending ("£12 Tesco food", pasted bank texts) ---------- */
const CAT_WORDS = [['Groceries', /\b(groceries|grocery|food shop|weekly shop|supermarket)\b/i], ['Eating out', /\b(lunch|dinner|breakfast|coffee|takeaway|restaurant|pub|drinks?|meal|food)\b/i], ['Transport', /\b(fuel|petrol|diesel|train|bus|taxi|parking|uber)\b/i],
  ['Shopping', /\b(clothes|shopping|shoes)\b/i], ['Fun', /\b(cinema|gig|concert|game|games|fun|night out)\b/i], ['Health', /\b(gym|pharmacy|medicine|dentist|prescription)\b/i], ['Bills', /\b(bill|rent|phone|electric|electricity|gas|water|broadband)\b/i]];
CALC.parseSpend = function (text, rules = SPEND_RULES, cats = SPEND_CATS) {
  let s = String(text || '').replace(/\s+/g, ' ').trim(); if (!s) return null;
  if (/\b(refund(ed)?|received|paid in|credited|incoming|salary|wages|you got|has sent you)\b/i.test(s) && !/\b(spent|purchase|payment to|paid to)\b/i.test(s)) return { income: true };
  const m = /(?:£|gbp\s?)\s?(\d{1,6}(?:[.,]\d{1,2})?)/i.exec(s) || /(?:^|\s)(\d{1,6}[.,]\d{2})(?=\s|$|[.,;])/.exec(s) || /^(\d{1,5})(?=\s|$)/.exec(s) || /(?:^|\s)(\d{1,4})(?=\s|$)/.exec(s);
  if (!m) return null; const amount = parseFloat(m[1].replace(',', '.')); if (!(amount > 0)) return null;
  let date = todayISO();
  if (/\byesterday\b/i.test(s)) date = dPlus(-1);
  const dm = /\b(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?\b/.exec(s.replace(m[0], ' '));
  if (dm && +dm[2] <= 12) { let y = dm[3] ? +dm[3] : new Date().getFullYear(); if (y < 100) y += 2000; const d = new Date(y, +dm[2] - 1, +dm[1]); if (!isNaN(d) && d <= new Date()) date = isoOf(d); }
  const MON = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
  const dn = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MON})[a-z]*`, 'i').exec(s); if (dn) { const d = new Date(new Date().getFullYear(), MON.split('|').indexOf(dn[2].toLowerCase().slice(0, 3)), +dn[1]); if (d <= new Date()) date = isoOf(d); }
  let merchant = '';
  const mm = /\b(?:at|to|@|from)\s+([A-Za-z0-9&'’.\- ]{2,40}?)(?=\s+(?:on|for|using|with|via|card|ending|today|yesterday|\d{1,2}[\/.-]|£)|[,;!]|\.\s|\.$|$)/i.exec(s);
  if (mm) merchant = mm[1];
  else merchant = s.replace(m[0], ' ').replace(/\b(spent|spend|paid|payment|purchase|card|debit|contactless|on|for|today|yesterday|at|of|the|my|a)\b/gi, ' ').replace(dm ? dm[0] : '\u0000', ' ').replace(/[£$]/g, ' ');
  let cat = '';
  const known = (cats || SPEND_CATS).map(c => c.name);
  for (const [c, re] of CAT_WORDS) if (re.test(s) && known.includes(c)) { cat = c; if (!mm) merchant = merchant.replace(re, ' '); break; }
  merchant = merchant.replace(/\b\d{3,}\b/g, ' ').replace(/\s{2,}/g, ' ').trim().replace(/[.,;:]+$/, '');
  const ruled = CALC.categorise(merchant || s, rules); if (ruled !== 'Other' && known.includes(ruled)) cat = ruled;
  if (!cat) { const named = known.find(c => new RegExp('\\b' + c.replace(/[^a-z ]/gi, '') + '\\b', 'i').test(s)); cat = named || (known.includes('Other') ? 'Other' : known[0]); }
  merchant = merchant.replace(new RegExp('\\b' + cat + '\\b', 'i'), '').trim();
  if (merchant === merchant.toUpperCase() || merchant === merchant.toLowerCase()) merchant = merchant.toLowerCase().replace(/\b([a-z])/g, x => x.toUpperCase());
  return { amount: +amount.toFixed(2), merchant: merchant.slice(0, 40), cat, date };
};
function addSpend(e) {
  const st = Store.get('spending', null) || { cats: clone(SPEND_CATS), entries: [], rules: SPEND_RULES, tab: 'month', month: monthKey(new Date()) };
  st.entries = st.entries || []; st.entries.push({ id: uid(), date: e.date || todayISO(), amount: num(e.amount).toFixed(2), cat: e.cat, note: e.note || e.merchant || '' }); Store.set('spending', st);
}
function recentSpends(n = 4) { const es = (Store.get('spending', { entries: [] }).entries || []).slice().reverse(); const seen = new Set(), out = []; for (const e of es) { const k = (e.note || e.cat) + '|' + e.amount; if (seen.has(k) || e.auto) continue; seen.add(k); out.push(e); if (out.length >= n) break; } return out; }

/* ---------- Search that does things ---------- */
const ACTIONS = [
  { t: 'Add spending', k: 'add spend spent spending log expense money', icon: 'credit-card', run: () => quickAdd('spend') },
  { t: 'Add a deadline', k: 'deadline exam due hand in add', icon: 'hourglass', run: () => quickAdd('deadline') },
  { t: 'New note', k: 'note write jot memo', icon: 'notebook-pen', run: () => quickAdd('note') },
  { t: 'Add to a shopping list', k: 'shopping list item buy groceries', icon: 'list-checks', run: () => quickAdd('item') },
  { t: 'Scan a receipt', k: 'scan receipt photo camera split bill', icon: 'scan-line', run: () => { const st = Store.get('split', null) || { people: [{ id: 'a', name: 'Me' }, { id: 'b', name: 'Friend' }], expenses: [] }; st.receiptDraft = { store: '', date: todayISO(), items: [], adj: [], total: '', group: false, paidBy: (st.people[0] || {}).id }; st.editing = null; st.view = 'receipt'; Store.set('split', st); go('split'); } },
  { t: 'Split a bill', k: 'split bill owe who owes', icon: 'hand-coins', go: 'split' },
  { t: 'Add a birthday', k: 'birthday anniversary date', icon: 'cake', go: 'dates' },
  { t: 'Start the focus timer', k: 'pomodoro focus timer study concentrate', icon: 'timer', go: 'pomodoro' },
  { t: 'Back up now', k: 'backup back up save export file', icon: 'cloud', run: () => saveBackup() },
  { t: 'Sync now', k: 'sync laptop devices github', icon: 'cloud', run: () => { Sync.run('manual'); toast('Syncing…'); } },
  { t: 'Recently deleted', k: 'deleted bin trash restore undo recover', icon: 'trash-2', go: 'trash' },
  { t: 'Show or hide tools', k: 'hide show tools customise customize menu', icon: 'eye', go: 'settings' },
  { t: 'Export everything to calendar', k: 'calendar export ics reminders', icon: 'calendar-plus', run: () => addToCalendar(allCalendarEvents(), 'toolbox-calendar') },
  { t: 'Set an app lock PIN', k: 'lock pin passcode security', icon: 'shield-check', go: 'settings' }
];
function go(id) { location.hash = '#/' + id; }
function searchMatches(q, toolsList) {
  const ql = q.trim().toLowerCase(); if (!ql) return { acts: [], tools: [] };
  const words = ql.split(/\s+/);
  const acts = ACTIONS.filter(a => words.every(w => (a.t + ' ' + a.k).toLowerCase().includes(w)) || (a.k.split(' ').some(k => k.startsWith(ql)) && ql.length > 2)).slice(0, 4);
  const sp = /\d/.test(ql) ? CALC.parseSpend(q) : null;
  if (sp && !sp.income && sp.amount) acts.unshift({ t: `Add ${gbp(sp.amount)} spending${sp.merchant ? ' – ' + sp.merchant : ''} (${sp.cat})`, icon: 'plus', run: () => quickAdd('spend', { text: q }) });
  const tools = (toolsList || visibleTools()).filter(t => words.every(w => (t.name + ' ' + t.desc + ' ' + t.group).toLowerCase().includes(w)));
  return { acts, tools };
}
function searchBox(defaultContent, { placeholder, toolsList } = {}) {
  const wrap = h('div'); const results = h('div', { class: 'search-results' });
  const inp = h('input', { type: 'search', placeholder: placeholder || 'Search tools or type “£12 Tesco”', class: 'home-search', autocomplete: 'off', enterkeyhint: 'search' });
  const run = a => { inp.value = ''; draw(); if (a.go) go(a.go); else a.run(); };
  const draw = () => {
    const q = inp.value; clear(results);
    if (!q.trim()) { results.hidden = true; if (defaultContent) defaultContent.hidden = false; return; }
    results.hidden = false; if (defaultContent) defaultContent.hidden = true;
    const { acts, tools } = searchMatches(q, toolsList);
    if (acts.length) results.append(h('div', { class: 'list-out', style: 'margin-bottom:12px' }, acts.map(a => h('button', { class: 'item act', type: 'button', onclick: () => run(a) }, h('span', { class: 'tico g-act' }, ic(a.icon || 'zap', 18)), h('div', { class: 'grow t' }, a.t), ic('chevron-right', 18)))));
    if (tools.length) results.append(h('div', { class: 'tiles' }, tools.map(tileFor)));
    if (!acts.length && !tools.length) results.append(h('p', { class: 'muted' }, 'Nothing found. Try “split”, “exam” or “£5 coffee”.'));
  };
  inp.addEventListener('input', draw);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const { acts, tools } = searchMatches(inp.value, toolsList); if (acts[0]) run(acts[0]); else if (tools[0]) { inp.value = ''; go(tools[0].id); } } });
  results.hidden = true; wrap.append(inp, results); return wrap;
}

/* ---------- Swipe rows: left = delete, right = done ---------- */
function swipeable(row, { left, right } = {}) {
  if (!left && !right) return row;
  const wrap = h('div', { class: 'swipe-wrap' }, h('div', { class: 'swipe-bg', 'aria-hidden': 'true' }, h('span', { class: 'sw-r' }, right ? [ic('check', 18), ' Done'] : null), h('span', { class: 'sw-l' }, left ? ['Delete ', ic('trash-2', 18)] : null)), row);
  row.classList.add('swipe-row');
  let sx = 0, sy = 0, dx = 0, mode = 0; // 0 undecided, 1 swiping, -1 scrolling
  let swipedAt = 0;
  row.addEventListener('click', e => { if (Date.now() - swipedAt < 400) { e.stopPropagation(); e.preventDefault(); } }, true);
  row.addEventListener('touchstart', e => { const tg = e.target; if (tg === document.activeElement && tg.matches('input,textarea,select') || tg.matches('input[type=range],canvas')) { mode = -1; return; } const t = e.touches[0]; sx = t.clientX; sy = t.clientY; dx = 0; mode = 0; row.style.transition = 'none'; }, { passive: true });
  row.addEventListener('touchmove', e => {
    if (mode === -1) return; const t = e.touches[0]; const x = t.clientX - sx, y = t.clientY - sy;
    if (mode === 0) { if (Math.abs(x) > 12 && Math.abs(x) > Math.abs(y) * 1.3) mode = 1; else if (Math.abs(y) > 10) { mode = -1; return; } else return; }
    dx = x; if ((dx < 0 && !left) || (dx > 0 && !right)) dx = dx / 6;
    wrap.classList.toggle('sw-left', dx < 0); wrap.classList.toggle('sw-right', dx > 0); row.style.transform = `translateX(${dx}px)`;
  }, { passive: true });
  row.addEventListener('touchend', () => {
    if (mode !== 1) return; swipedAt = Date.now(); row.style.transition = 'transform .2s ease';
    if (dx < -90 && left) { row.style.transform = 'translateX(-110%)'; setTimeout(left, 160); }
    else if (dx > 90 && right) { row.style.transform = 'translateX(0)'; right(); }
    else row.style.transform = 'translateX(0)';
    mode = 0; dx = 0;
  });
  return wrap;
}

/* ---------- Recently deleted (30 days) ---------- */
function findPath(o, target, path, d) { if (o === target) return path; if (d > 4 || !o || typeof o !== 'object') return null; for (const k of Object.keys(o)) { const v = o[k]; if (v && typeof v === 'object') { const r = findPath(v, target, path.concat(k), d + 1); if (r) return r; } } return null; }
const itemLabel = it => { if (!it || typeof it !== 'object') return 'Item'; const s = it.name || it.desc || it.title || it.t || it.note || it.f || it.who || ''; const a = it.amount != null && num(it.amount) ? gbp(num(it.amount)) : it.price != null && num(it.price) ? gbp(num(it.price)) : ''; return [s, a].filter(Boolean).join(' · ') || 'Item'; };
const Trash = {
  get() { const cut = Date.now() - 30 * DAY; return Store.get('_trash', []).filter(e => e.ts > cut); },
  set(a) { Store.set('_trash', a.slice(0, 200)); },
  add(item, arr, idx, items) {
    let loc = null; for (const key in PERSIST) { const p = findPath(PERSIST[key], arr, [], 0); if (p) { loc = { key, path: p }; break; } }
    if (!loc) return null;
    const e = { id: uid(), ts: Date.now(), key: loc.key, path: loc.path, idx, tool: currentId(), item: items ? null : clone(item), items: items ? clone(items) : null, label: items ? `${plural(items.length, 'item')}` : itemLabel(item) };
    this.set([e, ...this.get()]); return e.id;
  },
  remove(id) { this.set(this.get().filter(e => e.id !== id)); },
  restore(id) {
    const e = this.get().find(x => x.id === id); if (!e) return;
    const st = Store.get(e.key, null) || {}; let o = st;
    for (let i = 0; i < e.path.length; i++) { const k = e.path[i]; if (o[k] == null) o[k] = []; o = o[k]; }
    if (Array.isArray(o)) { const add = e.items || [e.item]; o.splice(Math.min(e.idx ?? o.length, o.length), 0, ...add); }
    Store.set(e.key, st); this.remove(id); toast('Restored ' + e.label);
  }
};
function renderTrash(main) {
  const list = Trash.get(); const box = h('div', { class: 'list-out' });
  if (!list.length) box.append(h('p', { class: 'muted' }, 'Nothing deleted in the last 30 days.'));
  for (const e of list) {
    const t = TOOLS.find(x => x.id === e.tool) || TOOLS.find(x => x.id === e.key);
    box.append(h('div', { class: 'item' }, t ? toolIcon(t, 18) : ic('trash-2'), h('div', { class: 'grow' }, h('div', { class: 't' }, e.label), h('div', { class: 's' }, `${t ? t.name : e.key} · deleted ${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(e.ts))}`)),
      h('button', { class: 'btn sm soft', type: 'button', onclick: () => { Trash.restore(e.id); route(); } }, 'Restore')));
  }
  main.append(card(null, h('p', { class: 'small muted', style: 'margin:0 0 10px' }, 'Things you delete stay here for 30 days on this device.'), box,
    list.length ? h('div', { class: 'btn-row' }, h('button', { class: 'btn danger sm', type: 'button', onclick: async () => { if (await ask('Permanently delete everything in the bin?', 'Empty bin')) { Trash.set([]); route(); } } }, 'Empty bin')) : null));
}

/* ---------- Bills flow into Spending tracker on their due day ---------- */
function autoBills() {
  const sp = Store.get('spending', null), bills = Store.get('bills', null); if (!sp || !bills || sp.autoBills === false) return 0;
  const today = startOfDay(new Date()); const init = !sp.billsFrom; if (init) sp.billsFrom = todayISO();
  const from = parseISO(sp.billsFrom); sp.billsDone = sp.billsDone || {}; let added = 0; const cats = (sp.cats || []).map(c => c.name);
  for (const b of bills.bills || []) {
    if (b.freq !== 'monthly' || !num(b.amount) || !(num(b.day) >= 1)) continue;
    for (let d = new Date(from.getFullYear(), from.getMonth(), 1); d <= today; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); const due = new Date(d.getFullYear(), d.getMonth(), Math.min(Math.round(num(b.day)), last));
      if (due < from || due > today) continue; const key = (b.name || 'Bill') + '|' + isoOf(due); if (sp.billsDone[key]) continue;
      sp.billsDone[key] = 1; sp.entries = sp.entries || [];
      sp.entries.push({ id: uid(), date: isoOf(due), amount: num(b.amount).toFixed(2), cat: cats.includes(b.cat) ? b.cat : cats.includes('Bills') ? 'Bills' : (cats.includes('Other') ? 'Other' : cats[0]), note: b.name || 'Bill', auto: 'bill' }); added++;
    }
  }
  const cut = isoOf(new Date(Date.now() - 400 * DAY)); let pruned = false; for (const k in sp.billsDone) if (k.split('|')[1] < cut) { delete sp.billsDone[k]; pruned = true; }
  if (added || init || pruned) Store.set('spending', sp);
  if (added) toast(`Added ${plural(added, 'bill')} to Spending tracker`);
  return added;
}

/* ---------- Saved tick, sync dot, offline banner ---------- */
let routeAt = 0;
function savedFlash() { const el = document.getElementById('saved'); if (!el || Date.now() - routeAt < 900) return; el.classList.add('show'); clearTimeout(savedFlash._t); savedFlash._t = setTimeout(() => el.classList.remove('show'), 1300); }
function paintSyncDot(state) {
  const el = document.getElementById('syncDot'); if (!el) return; const c = Sync.cfg();
  if (!c.token) { el.hidden = true; return; } el.hidden = false;
  const s = state || (!navigator.onLine ? 'wait' : c.error ? 'err' : Sync.busy ? 'wait' : Sync.pending ? 'wait' : 'ok');
  el.className = 'sync-dot ' + s; el.title = s === 'ok' ? 'Synced' : s === 'err' ? 'Sync problem – tap for details' : navigator.onLine ? 'Syncing soon' : 'Offline – will sync later';
  el.setAttribute('aria-label', el.title);
}
function paintOnline() { const b = document.getElementById('offline'); if (b) b.hidden = navigator.onLine; paintSyncDot(); }

/* Any list row with a Delete/Remove button gets swipe-left-to-delete; checklist rows also get swipe-right-to-tick. */
function autoSwipe(node) {
  if (!node || node.nodeType !== 1) return;
  const rows = []; const SEL = '.list-out > .item, .ck';
  if (node.matches(SEL)) rows.push(node); node.querySelectorAll(SEL).forEach(r => rows.push(r));
  for (const row of rows) {
    if (row.dataset.sw || row.closest('.swipe-wrap') || !row.parentNode) continue;
    const del = row.querySelector('.icon-btn.del[aria-label^="Delete"], .icon-btn.del[aria-label^="Remove"]');
    const cb = row.classList.contains('ck') ? row.querySelector('input[type=checkbox]') : null;
    if (!del && !cb) continue;
    row.dataset.sw = '1'; const parent = row.parentNode, next = row.nextSibling;
    parent.insertBefore(swipeable(row, { left: del ? () => del.click() : null, right: cb ? () => { cb.checked = !cb.checked; cb.dispatchEvent(new Event('change')); } : null }), next);
  }
}
