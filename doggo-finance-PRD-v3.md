# PRD: Doggo Finance
**Version:** 3.0 - Draft
**Status:** In review
**Last updated:** December 2026
**Builds on:** V1.0 (built), V2.0 (in progress)

---

## Overview

V3 removes the friction of keeping data current. Until now the app has been read-only, with every edit made in the Google Sheet. V3 adds a write path so balances, accounts, goals and snapshots can be managed inside the app, and adds a motion pass and a dot-matrix world map.

This reverses two earlier decisions:
- V1 "app is read-only, goals are sheet-only" is replaced by a controlled write path.
- V1/V2 "no in-app goal creation form" is replaced by create, edit and archive flows.

The Google Sheet remains the database and remains editable by hand. The app and the sheet must stay interchangeable: anything the app writes must be readable and editable in the sheet.

### Confirmed decisions

- The dot-matrix map (HE-01) replaces the Mapbox approach in V2 ticket HE-05. V2 should not build HE-05 as specced.
- "Archived" means hidden from the app and excluded from all totals, which is different from the existing `inactive` status. Archiving a funded account lowers net worth, and older Snapshots rows will not reflect it, so the trend chart can show a step change.
- Both devices (Gabriel and Ana) can write. Edits from either device are accepted, and the AuditLog is the record of who changed what, by time.
- Goals are classified by category with an optional custom image, not by institution.
- The stale-data reminder stays in-app. No scheduled emails in V3.

---

## Architecture: Google Apps Script write endpoint

A script bound to the spreadsheet, deployed as a web app, executing as the sheet owner. The app never holds Sheets write permission. It sends JSON to the script URL, and the script validates and writes.

### Constraints that shape the build

- **CORS:** Apps Script web apps do not answer preflight requests. Send the request body as `text/plain` so the browser treats it as a simple request, and parse JSON inside the script.
- **Concurrency:** wrap every write in `LockService` so simultaneous edits from two devices do not collide.
- **Row lookup:** always find rows by `id`, never by row index.
- **Dates:** write real Date objects and set the column format explicitly so Sheets does not coerce strings into a different format than the app reads.
- **Deployments:** each script change requires a new deployment version, otherwise the URL keeps serving old code.

### Actions

| Action | Purpose | Ticket |
|---|---|---|
| `updateBalance` | Set balance and `last_updated` for one account | QW-01 |
| `updateBalances` | Batch version for guided update mode | ME-04 |
| `appendSnapshot` | Add a Snapshots row | QW-02 |
| `updateSnapshot` | Overwrite the most recent Snapshots row (date kept) with new totals. The script picks the row, only within 7 days of its date | QW-02 |
| `archiveAccount` / `archiveGoal` | Set `archived = TRUE` | QW-03 |
| `createAccount` / `createGoal` | Append a row with a generated `id` | ME-01, ME-02 |
| `updateAccount` / `updateGoal` | Edit fields on an existing row | ME-03 |

No hard-delete action exists. Permanent deletion stays a manual sheet operation.

### Security posture

The shared secret is shipped in the client bundle, the same posture as the V1 password gate: a deterrent, not real security. The difference is that it now grants write access. Mitigations:

- Allowlisted actions only, with server-side validation of every field.
- Sheets version history as the recovery path.
- An `AuditLog` tab written by the script on every change (timestamp, action, id, field, old value, new value). Recommended because it makes any bad edit traceable and reversible by hand.

---

## Schema Changes (Google Sheets)

### Accounts tab: add column

| Column | Type | Notes |
|---|---|---|
| archived | boolean | `TRUE` hides the account everywhere and excludes it from all totals. Blank or `FALSE` means active. |

### Goals tab: add columns

| Column | Type | Notes |
|---|---|---|
| archived | boolean | `TRUE` hides the goal. Blank or `FALSE` means active. |
| category | string | One of the goal categories below. Blank falls back to the initials avatar. |

`icon_url` already exists from V2. For goals it is an optional override: when set, it replaces the category icon (e.g. an RMIT goal keeps `category = education` but shows the RMIT logo).

**Backfill:** existing goals (e.g. the RMIT tuition goals) need a `category` value entered by hand once. Until then they keep their current `icon_url` behaviour, so nothing breaks.

### Goal categories

Fixed list, defined once as an app constant and mirrored in the sheet's data validation dropdown.

| Value | Label |
|---|---|
| education | Education |
| travel | Travel |
| house | House |
| visa | Visa |
| health | Health |
| pet | Pet |
| vehicle | Vehicle |
| emergency | Emergency fund |
| other | Other |

Each category maps to a built-in icon from the app's own icon set, drawn in the same flat vector style as the V2 nav icons (V2 HE-03). The list is a starting point and is easy to extend, because adding a category is one constant plus one icon.

**Icon resolution order for a goal:**
1. `icon_url` set: show the image from the URL
2. `category` is a built-in value: show that category's icon
3. Otherwise: initials avatar

If the image at `icon_url` fails to load, fall back to step 2 (the category icon), then step 3.

### AuditLog tab: new tab (script-written)

| Column | Type | Notes |
|---|---|---|
| timestamp | datetime | When the write happened |
| action | string | Action name from the table above |
| record_id | string | Account, goal or snapshot identifier |
| field | string | Field changed, or `row` for create/archive |
| old_value | string | Previous value, blank on create |
| new_value | string | New value |

### Existing tabs

Snapshots schema is unchanged. The app now writes to it, but the manual path keeps working.

---

## ID and Option Rules (shared by account and goal creation)

IDs are generated by the script, never typed by the user. The script generates them inside the write lock so two devices cannot produce the same ID.

- **IDs are immutable.** `goal_order` in `localStorage` is keyed by goal ID, so changing an ID would orphan saved ordering.
- **IDs are never reused.** Archived rows still count when computing the next number.
- **Existing IDs are untouched.** New IDs follow the established pattern but old ones are not rewritten.

**Account ID:** `{country}-{bank_slug}-{nn}`, e.g. `au-anz-03`. If an account from the same bank already exists, reuse the slug already in its ID. Otherwise slugify the bank name. `nn` is the highest existing number for that prefix plus one, zero-padded.

**Goal ID:** `goal-{name_slug}-{nn}`, e.g. `goal-rmit-tuition-02`. This differs slightly from existing IDs such as `goal-rmit-s1`, which stay as they are. A free-form suffix cannot be derived reliably from the subtitle, so a counter is used.

**Dropdown sources:**
- Fixed enums come from app constants that mirror the sheet schema: type, status, country, currency, owner, accent.
- Banks are derived from the unique, trimmed, case-insensitive `bank` values already in the Accounts tab, plus an "Add new bank" option.
- Selecting an existing bank copies its `icon_url` from the first existing row that has one. The user does not paste a URL again.
- A new bank shows an optional `icon_url` field with a live preview. Empty means the initials fallback from V2 QW-03.

---

## V3 Features

---

### FOUNDATION

#### FD-01: Apps Script endpoint

Build the script per the architecture section: action routing, shared-secret check, `LockService`, server-side validation, id-based row lookup, real Date writes, AuditLog entries.

**Response contract:** every call returns `{ ok: boolean, error?: string, data?: object }`. The app never assumes success.

**Acceptance criteria:**
- [ ] Request without a valid secret is rejected
- [ ] Unknown action is rejected
- [ ] Invalid field values are rejected with a readable error
- [ ] Concurrent writes do not corrupt rows
- [ ] Every successful write produces an AuditLog row

#### FD-02: Schema changes

Add `archived` to Accounts and Goals, add `category` to Goals (with dropdown validation), create the AuditLog tab. Do this before any app work.

#### FD-03: App write layer

A single client module for all write calls.

- Send as `text/plain` with the secret and action.
- Show a pending state on the triggering control, and a success or failure confirmation (toast or inline).
- Refetch sheet data after every successful write so the UI never shows a stale view.
- Failure never silently discards what the user typed. Keep the form state and offer retry.
- App-wide read and write errors use plain language, with no raw error strings.

---

### QUICK WINS

#### QW-01: Quick balance edit

**What:** Tap an account row's expanded detail to edit its balance. Saving writes the balance and sets `last_updated` to today.

**Acceptance criteria:**
- [ ] Numeric input only, in the account's native currency
- [ ] Shows the AUD equivalent live as the user types
- [ ] Saved balance and updated freshness indicator appear without a manual reload
- [ ] Failed save keeps the typed value and shows the error

#### QW-02: Save snapshot button

**What:** A "Save snapshot" action that sends the current `total_aud`, `liquid_aud` and `deposits_aud` (as calculated by the app with live FX) and appends a Snapshots row with today's date. Replaces the manual entry step.

**Behaviour:**
- Confirmation shows the three values before saving.
- **New snapshot (today):** appends a row dated today.
- **Update latest snapshot:** overwrites the most recent snapshot's three totals with the current live totals and keeps its original date. Intended for late changes that belong to a period already snapshotted (e.g. a deposit arriving the day after the 15th or 30th). The dialog shows old to new for each value.
- If the latest snapshot is dated today, only "Replace today's snapshot" is offered.
- Update is only offered for the most recent snapshot and only within 7 days of its date (`MAX_AMEND_DAYS`, enforced by the script). Older history is never rewritten from the app.
- Update stores the live totals at the moment of saving, so it also captures any other balance changes made since the snapshot date.
- Every changed value is recorded in the AuditLog.

**Placement:** Home tab, near the net worth delta chip (V2 ME-04), and offered at the end of guided update mode (ME-04).

#### QW-03: Archive account and archive goal

**What:** Archive action in the account detail view and on goal cards. Archived items disappear from the app and are excluded from totals.

**Behaviour:**
- Confirmation dialog states what will happen and that it can be undone in the sheet.
- Archiving an account with a non-zero balance shows a warning that the balance will leave net worth totals.
- Archived IDs left in `goal_order` are ignored.

**Note:** this is separate from `inactive`, which stays counted in net worth with a flag.

---

### MEDIUM EFFORT

#### ME-01: Create account

**What:** A bottom-sheet form to add an account.

**Fields:** bank (existing or new), account name, country, currency, type, owner, balance, status, plus conditional fields.

**Rules:**
- `id` is generated by the script, not entered.
- Interest rate shows only for savings and term deposit.
- Maturity date shows only for term deposit.
- Cash hides bank, interest rate and maturity date, consistent with V2.
- `last_updated` is set to today by the script.
- Bank, icon and option behaviour follow the ID and Option Rules section.
- Entry point: a "New account" button in the Accounts tab header. The old "Update accounts in Google Sheets" button is shown only when in-app saving isn't configured.

#### ME-02: Create goal

**What:** A bottom-sheet form to add a goal.

**Fields:** goal name, subtitle, target amount (AUD), start date, due date, accent, icon URL, notes.

**Rules:**
- `id` generated by the script.
- Server-side validation: numeric target, due date after start date, accent limited to teal, gold, pink or orange.
- Category picker is a visual grid of the built-in category icons. Required, since it drives the default icon and classification.
- Below the picker, an optional "Use a custom image" field takes an `icon_url` with a live preview. Empty means the category icon is used.
- Clearing the field removes the override and reverts to the category icon.
- A new goal appears last in the user's saved order.
- Entry point: a "New goal" button in the Goals tab header. The old "Add a goal in Google Sheets" button is shown only when in-app saving isn't configured.

#### ME-03: Edit account and edit goal

**What:** The same forms as ME-01 and ME-02, prefilled, calling `updateAccount` and `updateGoal`.

**Rules:**
- `id` is read-only.
- Only changed fields are written, and each is recorded in the AuditLog.
- Editing an existing goal is also how the current goals get their `category` without touching the sheet.
- Entry points: an **Edit** link beside Archive on each expanded account and on each goal card. The account form omits the balance (edited inline, which also stamps `last_updated`) and fields that don't apply to the chosen type are left untouched, never cleared. Saving with no changes shows "No changes to save."

Included because create and archive leave an obvious gap: correcting a target, due date or status after the fact.

#### ME-04: Guided update mode

**What:** An "Update balances" flow that steps through accounts one at a time with the current balance prefilled.

**Per account, three actions:**
- Enter a new balance
- Confirm unchanged: balance stays, `last_updated` is set to today
- Skip: nothing is written

**Behaviour:**
- Progress indicator (e.g. 7 of 18).
- Entry point from the fortnightly reminder banner (V2 QW-04), replacing its link to the sheet.
- All changes are held in the client and sent in one `updateBalances` call at the end, so there is one lock and one write.
- Final screen shows the changes and offers "Save snapshot" (QW-02).
- Leaving mid-flow asks to discard or keep progress.
- Built: entry points are the reminder banner's **Update now** (the Sheets link remains only when saving isn't configured) and an **Update all** button in the Accounts header. Inactive accounts are skipped; accounts follow sheet order. Typing the existing balance counts as "still correct". The review screen lists each change and the net AUD effect, and rows are tappable to revisit. "Save snapshot" waits until the refetched totals reflect the new balances (8 second cap).

#### ME-05: Drag to switch tabs in the nav pill

**What:** On mobile, press and drag across the glass nav pill (V2 ME-01) to switch tabs, in addition to tapping.

**Behaviour:**
- The active indicator follows the finger with spring physics and snaps to the nearest tab on release.
- Tab content changes on release, not continuously during the drag, to avoid flicker.
- Tap behaviour is unchanged. A drag starts only from the selected indicator, so a press on any other tab is a plain tap, and the click that follows a drag is ignored.
- While dragging, the tab under the indicator lights up as a preview. The indicator is confined to the tab area with no overshoot.
- The drag is confined to the nav pill, so it does not conflict with the horizontal swipes in the geography section or converter cards.
- Tabs remain real buttons with keyboard and screen reader support.

**Technical notes:** built as one persistent indicator positioned from the tabs' final layout (computed, not measured mid-animation, so there is no rebound) and dragged with Framer Motion drag controls started from a pointer-down on the indicator. On release it springs from where it was dropped to the nearest tab. This replaces the per-tab `layoutId` indicator. Haptic feedback via the Vibration API is not available on iOS Safari as far as I know, so feedback is visual only.

#### ME-06: Motion system

See the Motion section below. Delivered as a shared set of tokens first, then applied screen by screen.

**Delivered:** shared tokens in `src/utils/motion.js` (two spring presets, three durations, one easing, reduced-motion transition); `MotionConfig reducedMotion="user"` at the app root; sheets and toasts use the tokens; inline form errors shake (`FormError`); new account and goal rows flash briefly; archived accounts and goals slide out; a dropped goal flashes and lifts while dragged; goal progress and time bars fill from zero on entry with the threshold marker dropping in after; the delta chip number rolls and its arrow flips (`RollingNumber`); Accounts sections fade and reflow when the filter changes; the geography swipe has slight parallax and the map dots fade in outward from pulsing pins; the Convert sparkline draws left to right when the series changes and the trend label crossfades; the net worth chart morphs in 400ms between ranges; pull-to-refresh releases with a spring.
**Not done:** donut sweep (there is no donut chart) and the skeleton shimmer (skeletons still pulse).

---

### HIGHER EFFORT

#### HE-01: Dot-matrix world map (replaces V2 HE-05 Mapbox approach)

**What:** The third view in the geography swipe (V2 ME-03): a minimalist world map drawn as a grid of dots, with a flag and AUD amount placed over Australia, Japan and Ecuador.

**Visual spec:**
- Land is rendered as uniform dots on a regular grid. Ocean is empty.
- Non-highlighted land dots: `#30363D`. Highlighted countries: teal for AU, gold for JP, grey for EC, consistent with the V1 palette.
- Each of the three regions carries a pin label: flag icon plus AUD equivalent in DM Mono.
- Labels anchor away from the map edge so they never clip. Ecuador sits near the right edge of a Pacific-centred map.
- Tap a label to navigate to the Accounts tab filtered to that country, matching geography tile behaviour.
- No political borders, no graticule, no text other than amounts.

**Generating the map asset:**
- Produced once, at build time, from Natural Earth land data (public domain): project, sample a regular grid, keep points inside land polygons, write a static SVG or a JSON array of dot coordinates.
- Nothing is generated at runtime, and no mapping or geo library ships in the app bundle.
- Country membership of each dot is stored so AU, JP and EC dots can be coloured separately.

**Projection decision:** the three countries span the Pacific, so a map centred on roughly 180 degrees longitude keeps Japan, Australia and Ecuador in one view without splitting at the edge. A simple equirectangular projection keeps the grid uniform. Crop away Antarctica and the far north to use the vertical space.

**Mobile fit:** at 390px wide the dot grid must stay legible. Dot spacing and size are tuned for that width first.

**Flag icons:** use an SVG flag set (not emoji, which render inconsistently), round or rectangular to be decided with the design.

**Built (decisions):** round flags (18px) with the AUD amount; all land dimmed (`#30363D`) with AU teal, JP gold and EC pink (grey was rejected as too dull); Pacific-centred Mercator crop (so the map is tall enough to fill the card), longitude 86E-300E and latitude 75N-58S, 2 degree grid (about 3,200 dots, 19 KB JSON). Ecuador's label opens to the left so it never clips. The geography section is now a two-view swipe (cards, map) with pagination dots; both views share the cards view's height so nothing below shifts. V2 ME-03's donut view was not built. Regenerate the dots with `node scripts/generate-world-dots.mjs <ne_110m_admin_0_countries.geojson>` (Natural Earth, public domain).

**Acceptance criteria:**
- [ ] Map asset renders crisply at 390px and desktop widths
- [ ] Labels never overlap each other or clip at any supported width
- [ ] Amounts update with the live FX rates and match the geography tiles
- [ ] Tapping a label filters the Accounts tab to that country
- [ ] Map view adds negligible weight compared with the Mapbox option (static asset, no map library)

#### HE-02: Reads through the script (optional)

**What:** Serve the spreadsheet data through the Apps Script `doGet`, so the Sheets API key leaves the client bundle and the spreadsheet stays fully private.

**Tradeoffs:**
- Improves the security posture of reads.
- Apps Script cold starts are typically slower than direct Sheets API calls, so initial load may feel slower. Needs measuring before committing.
- Adds a second script responsibility, so a failed deployment affects both reads and writes.

Recommended only if the exposed API key becomes a concern. Does not block any other V3 ticket.

---

## Motion

Existing V1 motion stays: hero count-up, staggered card entrance, currency crossfade, tab fade, stale pulse. V2 adds the nav indicator. V3 adds a deliberate motion pass.

### Principles

- Motion explains a change of state, gives feedback, or maintains continuity. Decoration alone does not qualify.
- Durations 150 to 400ms. Two spring presets only (snappy for controls, soft for sheets and cards), defined as shared tokens.
- Animate `transform` and `opacity`. Avoid animating layout properties except through Framer Motion `layout`.
- Respect `prefers-reduced-motion`: replace movement with a short fade.
- One hero moment per screen. Count-up animates on first load only, not on every refresh, so balances do not re-announce themselves on each pull.
- Looping animation is limited to the stale pulse and the map pin pulse.

### Candidate list by screen

| Screen | Motion | Purpose |
|---|---|---|
| Home | Delta chip: value rolls to new number, arrow flips direction | Communicates change |
| Home | Donut segments sweep in on first view of that card | Draws attention, aids reading |
| Home | Geography swipe: cards slide with slight parallax between views | Spatial continuity |
| Home | Map: dots fade in outward from the three pins, pins drop with spring, then pulse softly | Hero moment for the map view |
| Home | Pull to refresh: stretch and release spring, then skeleton shimmer while loading | Feedback |
| Accounts | Filter and search: rows reflow with `layout` animation, removed rows fade | Continuity |
| Accounts | Row expand: height spring with detail fade | Clarity |
| Accounts | New account: row enters with brief highlight | Confirms the write |
| Accounts | Archive: row slides out and list collapses | Confirms the action |
| Goals | Progress bar fills from zero on entry, threshold marker drops in after | Draws the eye to the key comparison |
| Goals | Drag reorder: lifted card (scale and shadow), neighbours reflow | Direct manipulation |
| Convert | Sparkline path draws on entry and on card swap | Reveals trend |
| Convert | Trend label crossfades when it changes | Avoids abrupt text change |
| Trend chart | Line morphs between time ranges | Continuity |
| Global | Bottom sheets rise with soft spring, scrim fades | Orientation |
| Global | Save confirmation: control shows a brief tick state, error shakes slightly | Feedback |
| Global | Nav indicator follows finger during drag (ME-05) | Direct manipulation |

### Delivery

1. Define motion tokens and a reduced-motion wrapper.
2. Ship feedback animations alongside the write features (saves, archives, sheets), because they are part of making writes feel trustworthy.
3. Apply the visual and chart animations as a polish pass.

---

## Out of Scope: V3

- Hard delete from the app
- Push notifications (needs service worker and backend)
- Light mode
- Migration to Notion or another database
- Per-person authentication or permissions
- Scheduled reminder emails (the reminder stays in-app; could be revisited later via an Apps Script timer trigger)
- Transaction history and bank sync
- Super fund integration

---

## Open Items

Product questions are resolved (see Confirmed decisions). Remaining inputs for the map ticket (HE-01):

1. Flag style: round, rectangular, or flag inside a small pin
2. Dot density: choose from two or three rendered variants
3. Non-highlighted land: dim dots for all continents (recommended) or only AU, JP and EC
4. Crop: Pacific-centred view recommended
5. Final list of goal categories and their icons (starting list above)

---

## Summary Table

| ID | Feature | Tier | Depends on |
|---|---|---|---|
| FD-01 | Apps Script endpoint | Foundation | FD-02 |
| FD-02 | Schema: archived, category, AuditLog | Foundation | None |
| FD-03 | App write layer | Foundation | FD-01 |
| QW-01 | Quick balance edit | Quick win | FD-03 |
| QW-02 | Save snapshot button | Quick win | FD-03, V2 ME-04 |
| QW-03 | Archive account and goal | Quick win | FD-02, FD-03 |
| ME-01 | Create account | Medium | FD-03 |
| ME-02 | Create goal (category picker) | Medium | FD-03, V2 HE-03 icon style |
| ME-03 | Edit account and goal | Medium | ME-01, ME-02 |
| ME-04 | Guided update mode | Medium | QW-01, QW-02, V2 QW-04 |
| ME-05 | Drag to switch tabs | Medium | V2 ME-01 |
| ME-06 | Motion system | Medium | Spans all |
| HE-01 | Dot-matrix world map | Higher effort | V2 ME-03 |
| HE-02 | Reads through script | Higher effort | FD-01 |

---

## Recommended Build Order

1. FD-02 schema, then FD-01 script, then FD-03 write layer
2. QW-01, QW-03, QW-02 (smallest end-to-end write paths, validate the whole pipeline)
3. ME-01, ME-02, then ME-03
4. ME-04 guided update mode (needs QW-01 and QW-02)
5. ME-05 nav drag (independent, slot in anywhere after V2 ME-01)
6. HE-01 map (independent of the write path, can run in parallel)
7. ME-06 motion pass, feedback animations alongside steps 2 to 4, visual polish last
8. HE-02 only if the exposed API key becomes a concern
