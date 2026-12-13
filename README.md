# Toolbox – installation guide

Toolbox is a single web app with 49 tools, organised into four sections (Money, Study, Engineering, Everyday) with a tab bar along the bottom. Once it is on your Home Screen it opens full screen like a normal app and works offline. Everything you type in is saved **on your phone only**.

## What's in this folder

| File | What it is |
|---|---|
| `index.html` | The app: home page, Money, Everyday and most Study tools, styling and code |
| `eng.bundle.js`, `study.bundle.js`, `qr.bundle.js` | Engineering tools, the bigger Study tools and the QR maker. Each loads only the first time you open one of its tools, so the app starts faster |
| `manifest.webmanifest` | App name, colours and icons, so it can be installed |
| `sw.js` | Service worker that lets the app work offline |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon.png` | App icons |
| `tesseract.min.js`, `worker.min.js`, `tesseract-core-*.wasm.js`, `eng.traineddata.gz` | Receipt text reader (OCR). Loaded only when you scan a receipt |
| `README.md` | This guide |

All the files sit at the top level of the folder, with no subfolders, so you can upload them from a phone.

---

## Step 1 – Put it online (free, one time)

The app has to be served from a web address (`https://…`) before your phone will install it and run it offline. Use one of the options below.

### Option A: GitHub Pages (works from your phone, free, permanent)

1. **Unzip** `Toolbox.zip`.
   *iPhone:* open the Files app, find the zip and tap it once. A `Toolbox` folder appears.
   *Android:* in Files by Google, tap the zip, then **Extract**.
2. Go to **github.com** and sign up or sign in.
   Tip: on iPhone, tap **aA → Request Desktop Website** in Safari. The upload buttons are easier to find on the desktop site.
3. Tap **+ → New repository**. Name it `toolbox`, leave it **Public** and tap **Create repository**.
4. On the new repository page, tap **uploading an existing file** (or **Add file → Upload files**).
   Choose **all the files** inside the `Toolbox` folder (not the folder itself), then tap **Commit changes**.
5. Go to **Settings → Pages**. Under *Build and deployment*, set **Source: Deploy from a branch**, **Branch: main**, folder **/ (root)**, then tap **Save**.
6. Wait 1–2 minutes and refresh the page. It shows your address, which looks like:
   **`https://YOUR-USERNAME.github.io/toolbox/`**

The repository is public, so anyone could see the app's code. They can't see your data, because that only ever exists on your phone.

### Option B: Netlify Drop (quickest if you're on a computer)

1. Unzip `Toolbox.zip`.
2. Go to **app.netlify.com/drop** and drag the `Toolbox` folder onto the page.
3. Create a free account when asked, so the site stays up permanently. You get an address like `https://something.netlify.app`.

---

## Step 2 – Add it to your Home Screen

**iPhone (Safari)**
1. Open your app's address in **Safari**. Other browsers on iPhone can't install web apps properly.
2. Tap the **Share** button (the square with an arrow).
3. Scroll down, tap **Add to Home Screen**, then **Add**.

**Android (Chrome)**
1. Open your app's address in **Chrome**.
2. Tap **⋮ → Install app** (on some phones it says **Add to Home screen**).
3. Long-press the icon to jump straight to Bill splitter, Monthly bills, Focus timer or Unit converter.

> **iPhone tip:** apps added to the Home Screen keep their data separately from Safari. Install the app first and enter your data in the installed app, not in a Safari tab.

---

## Using it

- **Tab bar:** Home · Money · Study · Engineering · Everyday sit along the bottom. Each section lists its tools with the ones you use most at the top.
- **Home** greets you and sums up what's coming up (deadlines, birthdays, bills, renewals), money, study and pinned notes. Tap anything to jump to that tool. Your most-used tools sit near the top.
- **Search does things.** Type in the search box on Home or any section: "split bill", "add deadline", "scan receipt", "back up". Type a spend like **£12 Tesco food** and it offers to log it straight away.
- **Hide tools you don't use:** **Settings → Tools shown**. Hidden tools disappear from the tabs, Home and search. Tick them again any time.
- **Remembers your place:** going back to a page returns you to where you'd scrolled.
- Your changes save as you type. A small **Saved ✓** appears at the top each time.
- **Settings** (the cog icon) has backup and restore, theme, sync, app lock and calendar export.

### Small things that make it quicker

- **Tap a number to replace it.** Tapping a number box selects what's there, so you just type the new value.
- **− / + buttons** on small counts (people, quantities, servings, dice, sessions).
- **More options:** advanced inputs (pension type, interest rates, inflation, safety factors and so on) are folded away under **More options** with sensible defaults.
- **ⓘ buttons** explain jargon such as AER, Cpk, nut factor or repayment threshold.
- **Clear error messages:** a box with something that isn't a number, or a negative where one doesn't make sense, says what's wrong underneath. Deadlines warn if the date has already passed.
- **How to use:** every tool has a three-step guide folded at the top. It opens by itself the first time, with a tip for the main tools.
- **Try with example data** on the list tools, so you can see how they work before typing anything. **Clear it** puts things back.
- **Swipe** a row left to delete it. Swipe a checklist item right to tick it off.
- **Same again:** the copy icon on bills, subscriptions, mileage trips, split costs and spending entries duplicates the row.
- **Recently deleted:** anything you delete is kept for 30 days in **Settings → Recently deleted**, where you can restore it.
- **Sync dot:** with sync turned on, a dot in the top bar shows green (synced), amber (waiting or offline) or red (a problem – tap it).
- **Offline banner:** a strip at the top tells you when you're offline. Everything still works, apart from live currency rates and sync.

## Updating the app later

Replace `index.html` (and any other changed files) in your GitHub repository or Netlify site. The app checks for updates in the background, so the new version shows up the **second** time you open it. Your saved data stays where it is.

If you ever move the app to a different web address, the data won't move with it automatically. Save a backup on the old address and restore it on the new one.

## Scanning receipts (Bill splitter)

In **Bill splitter**, tap **Scan a receipt** and take or choose a photo.

- Toolbox reads the receipt **on your phone**, so the photo is never uploaded. It finds each item, its quantity, any discounts (Clubcard or Nectar prices, multi-buy savings, coupons, staff discount) and charges (service charge), plus the receipt total.
- **Discounts are applied automatically.** An item discount comes off that item. A multi-buy saving is shared between the matching items. Whole-receipt discounts and service charges are spread across all items in proportion to their price. Each item shows its final price, and the price per unit when there are several.
- **Group identical items** combines duplicate lines (e.g. 2 × Coca Cola), with the discount applied to the group.
- **Tap who had what.** Tap a name once for one item, again for ×2, ×3 and so on. Items nobody is ticked on are shared by everyone. "Who pays what" updates as you go, to the penny.
- **Check:** the app compares its total with the receipt total. If OCR misread a digit (0/6, 1/7, 3/8…), it tries to fix it so the numbers add up, and marks the fix for you to check against the photo.
- **Add my share to Spending tracker** (on by default) logs your share in Spending tracker too. It finds you as the person called "Me", or by the name you set in Settings.
- **Add to bill splitter** saves it as one cost, split by item. You can reopen it later with **Edit items & who had what**.
- For long receipts, use **+ Add next part**. You can also correct the text that was read and tap **Re-read items from text**, or add items by hand.
- **Tips:** lay the receipt flat in good light, fill the frame, and avoid shadows.

**The first scan downloads the text reader (about 15 MB) from your own site.** After that it works offline. The reader is made up of these files: `tesseract.min.js`, `worker.min.js`, `tesseract-core-lstm.wasm.js`, `tesseract-core-simd-lstm.wasm.js`, `tesseract-core-relaxedsimd-lstm.wasm.js` and `eng.traineddata.gz`. Upload them with the other files.

## Features

- **Favourites:** tap the star at the top of any tool. Favourites show as shortcuts on the home page. You can reorder them in Settings.
- **Quick add:** the **+** button on the home page logs spending, a deadline, a note or a shopping-list item in a couple of taps.
- **Type spending like a text:** in quick add (or **Type or paste it** in Spending tracker), write "£12 Tesco food" or "8.50 coffee yesterday". You can also paste a bank notification or email ("You spent £23.40 at TESCO STORES"). It picks out the amount, the shop, the category and the date. **Same again** chips re-log your recent spends in one tap.
- **Bills flow into spending:** monthly bills from Bills & costs are logged in Spending tracker on their due day. Turn this off in **Spending tracker → Budgets & rules**.
- **Settle up properly:** in Bill splitter, tap a person to add their Monzo.me or PayPal.me link, or their bank details. Settle up then shows a **Pay** button (or **Copy bank details**) and **Mark paid**, which records the payment so the balances update. The shared summary includes the payment links.
- **Undo:** deleting a row, person, note, card or entry shows an **Undo** button for 6 seconds. After that it's still in **Recently deleted** for 30 days.
- **Share:** the bill splitter, fuel, rent split, mileage and team picker results can go straight to WhatsApp, the share sheet, or the clipboard.
- **Add to calendar:** the calendar buttons on deadlines, birthdays, bills, subscriptions, classes, car dates and warranties add an event with a reminder. You get an `.ics` file for Apple or Outlook calendars, or a Google Calendar link. To add everything at once, use **Settings → Calendar → Export to calendar**.
- **Charts over time:** a snapshot is saved each month. Spending tracker, Net worth and Savings goal chart it.
- **Bank statement import:** in **Spending tracker → Import CSV**, choose a CSV export from your bank. Outgoing payments are imported and sorted into categories by keyword. You can edit the rules.
- **App lock:** **Settings → App lock** sets a 4–8 digit PIN. This stops casual snooping, but the data itself isn't encrypted.
- **Backup reminder:** if you haven't backed up for a month (and sync is off), the home page reminds you.
- **Sync and cloud backup:** see below.

### Sync between phone and laptop (optional)

Your data is stored in a **private Gist** on your own GitHub account. No other server is involved.

1. Go to **Settings → Sync between devices** and tap the link. It opens GitHub's *New personal access token (classic)* page with only the **gist** box ticked.
2. Pick an expiry, tap **Generate token**, then copy it.
3. Paste the token into Toolbox and tap **Connect**.
4. Do the same on your laptop or other devices **with the same token**. Their data merges: for each tool, the most recently changed version wins.

From then on, Toolbox syncs when it opens, when you leave it, and shortly after each change. To stop, tap Disconnect, or revoke the token on GitHub.

## The tools (49)

**Money (18):** Bill splitter (with receipt scanning) · Monthly bills · Subscriptions · Take-home pay (UK 2026/27) · Student loan · Savings goal · Fuel cost · Unit price compare · Spending tracker (budgets, CSV import, rules, 12-month chart) · Net worth · Debt payoff (avalanche/snowball) · ISA & compound growth · Pension projection · Mileage & expenses (HMRC rates) · Hourly ↔ salary · Rent split by room size · Warranties & receipts (with photos) · Currency converter

**Uni & study (8):** Degree calculator · Deadlines & exams · Focus timer · Flashcards (spaced repetition) · Revision planner · Timetable · Reference generator (APA 7 and BU Harvard) · Thermofluids (Reynolds, pipe pressure drop, ideal gas, heat transfer)

**Engineering (15):** Unit converter · Motor & gearbox · Limits & fits (ISO 286) · Takt time & OEE · Threads & tap drills · Process capability (Cp/Cpk) · Tolerance stack-up · Bolt torque & preload · Beam deflection & stress · Bearing life (L10) · Belt & pulley · Conveyor motor sizing · Cycloidal drive (profile, checks, CAD points) · Leg inverse kinematics (hexapod) · Electronics (resistor colour code, Ohm's law, volt drop, LED resistor, RC, battery life)

**Everyday (8):** Recipe scaler · Birthdays & dates · Notes & checklists · Habit tracker · Car reminders · Gift ideas · QR code maker · Random picker & dice

## Notes on accuracy

- **Take-home pay** uses the 2026/27 rates for England, Wales and Northern Ireland: £12,570 personal allowance, 20/40/45% income tax, 8%/2% NI, and the student loan thresholds for Plans 1, 2, 4 and 5 and postgraduate loans. Scotland's income tax bands are different. The rates live in the `UK` object in `index.html`, so you can update them each April.
- **Mileage** uses the 2026/27 approved rates: 55p a mile for the first 10,000 business miles in a car or van (25p after that), 24p for motorbikes and 20p for bicycles.
- **ISA & compound growth** flags contributions above the £20,000 ISA allowance (2026/27). Growth isn't guaranteed.
- **References:** BU's default style is now APA 7, with BU Harvard still used on some courses. Always check your brief and the library guide.
- **Currency** rates are European Central Bank reference rates from Frankfurter (frankfurter.dev). They are cached for offline use. Banks add their own margin.
- **Limits & fits** follows the ISO 286-1 rules and tables for sizes up to 500 mm. **Bolt torque**, **beam**, **bearing**, **conveyor** and **cycloidal** results are first-pass engineering estimates. Check critical designs against standards and maker data.
- **Credits:** Receipt reading uses Tesseract.js and Tesseract OCR (Apache 2.0 licence). QR codes are made with qrcode-generator by Kazuhiko Arase (MIT licence).
- Every tool gives an estimate to help you plan, not financial, legal or engineering sign-off.
