/**
 * Doggo Finance write endpoint (V3 FD-01).
 * Bound to the spreadsheet, deployed as a web app (Execute as: Me, Access: Anyone).
 * The shared secret lives in Script Properties under WRITE_SECRET, never in code.
 * Request: POST text/plain JSON { secret, action, actor?, payload }.
 * Response: { ok, error?, code?, data? }.
 */

const TABS = { accounts: 'Accounts', goals: 'Goals', snapshots: 'Snapshots', audit: 'AuditLog' };

const ENUMS = {
  country: ['AU', 'JP', 'EC'],
  currency: ['AUD', 'JPY', 'USD', 'EUR'],
  type: ['cash', 'transaction', 'savings', 'term_deposit', 'super', 'other'],
  status: ['active', 'matured', 'pending_renewal', 'inactive'],
  owner: ['gabriel', 'ana', 'joint'],
  accent: ['teal', 'gold', 'pink', 'orange'],
  category: ['education', 'travel', 'house', 'visa', 'health', 'pet', 'vehicle', 'emergency', 'other'],
};

const ACCOUNT_FIELDS = {
  account_name: { kind: 'string', max: 80 },
  bank: { kind: 'string', max: 60, nullable: true },
  country: { kind: 'enum' },
  currency: { kind: 'enum' },
  type: { kind: 'enum' },
  owner: { kind: 'enum' },
  balance: { kind: 'number' },
  interest_rate: { kind: 'number', nullable: true, min: 0, max: 100 },
  status: { kind: 'enum' },
  maturity_date: { kind: 'date', nullable: true },
  icon_url: { kind: 'url', nullable: true },
  notes: { kind: 'string', max: 500, nullable: true },
};

const GOAL_FIELDS = {
  goal_name: { kind: 'string', max: 80 },
  subtitle: { kind: 'string', max: 120, nullable: true },
  target_amount_aud: { kind: 'number', positive: true },
  start_date: { kind: 'date' },
  due_date: { kind: 'date' },
  accent: { kind: 'enum' },
  category: { kind: 'enum' },
  icon_url: { kind: 'url', nullable: true },
  notes: { kind: 'string', max: 500, nullable: true },
};

const ACCOUNT_REQUIRED = ['account_name', 'country', 'currency', 'type', 'owner', 'balance', 'status'];
const GOAL_REQUIRED = ['goal_name', 'target_amount_aud', 'start_date', 'due_date', 'category'];

// The latest snapshot can be amended for this many days after its date; older history is never rewritten.
const MAX_AMEND_DAYS = 7;

class ValidationError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

let AUDIT = [];
let TZ = null;

// ─── entry points ────────────────────────────────────────────────────────────

function doGet() {
  return json({ ok: true, data: { service: 'doggo-finance-write' } });
}

function doPost(e) {
  AUDIT = [];
  let req;
  try {
    const body = e && e.postData && e.postData.contents;
    if (!body || body.length > 100000) throw new Error('bad body');
    req = JSON.parse(body);
  } catch (err) {
    return json({ ok: false, error: 'Invalid request.' });
  }

  const secret = PropertiesService.getScriptProperties().getProperty('WRITE_SECRET');
  if (!secret) return json({ ok: false, error: 'The write endpoint is not configured.' });
  if (!req || req.secret !== secret) return json({ ok: false, error: 'Not authorised.' });

  if (req.action === 'ping') return json({ ok: true, data: { pong: true } });

  const handler = ACTIONS[req.action];
  if (!handler) return json({ ok: false, error: 'Unknown action.' });

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    return json({ ok: false, error: 'The sheet is busy. Try again in a moment.', code: 'BUSY' });
  }
  try {
    const payload = req.payload && typeof req.payload === 'object' ? req.payload : {};
    const data = handler(payload);
    flushAudit(String(req.actor || '').slice(0, 40));
    SpreadsheetApp.flush();
    return json({ ok: true, data: data || {} });
  } catch (err) {
    if (err instanceof ValidationError) {
      return json({ ok: false, error: err.message, code: err.code });
    }
    console.error(err && err.stack ? err.stack : String(err));
    return json({ ok: false, error: 'Something went wrong writing to the sheet.' });
  } finally {
    lock.releaseLock();
  }
}

const ACTIONS = {
  updateBalance: (p) => updateBalances({ updates: [{ id: p.id, balance: p.balance }] }, 'updateBalance'),
  updateBalances: (p) => updateBalances(p, 'updateBalances'),
  appendSnapshot,
  updateSnapshot,
  archiveAccount: (p) => archiveRow(TABS.accounts, 'Account', 'archiveAccount', p),
  archiveGoal: (p) => archiveRow(TABS.goals, 'Goal', 'archiveGoal', p),
  createAccount,
  createGoal,
  updateAccount: (p) => updateRow(TABS.accounts, 'Account', 'updateAccount', ACCOUNT_FIELDS, p),
  updateGoal: (p) => updateRow(TABS.goals, 'Goal', 'updateGoal', GOAL_FIELDS, p),
};

// ─── actions ─────────────────────────────────────────────────────────────────

function updateBalances(p, actionName) {
  const updates = p.updates;
  if (!Array.isArray(updates) || updates.length === 0 || updates.length > 200) {
    throw new ValidationError('Send between 1 and 200 balance updates.');
  }
  openAudit();
  const table = openTable(TABS.accounts);
  requireCols(table, ['id', 'balance', 'last_updated']);
  const rows = readRows(table);
  const today = todayStr();

  const seen = {};
  const plan = updates.map((u) => {
    if (!u || typeof u !== 'object') throw new ValidationError('Invalid balance update.');
    const key = normId(u.id);
    if (seen[key]) throw new ValidationError('Account "' + u.id + '" appears twice in this update.');
    seen[key] = true;
    const hit = findRowById(table, rows, u.id, 'Account');
    if (isArchived(table, hit.values)) throw new ValidationError('Account "' + u.id + '" is archived.');
    return { id: String(u.id).trim(), hit, balance: coerce('balance', ACCOUNT_FIELDS.balance, u.balance) };
  });

  const lastRow = table.sheet.getLastRow();
  table.sheet.getRange(2, table.cols.last_updated, Math.max(lastRow - 1, 1), 1).setNumberFormat('yyyy-mm-dd');

  plan.forEach((item) => {
    const oldBalance = display(item.hit.values[table.cols.balance - 1]);
    const oldUpdated = display(item.hit.values[table.cols.last_updated - 1]);
    if (String(item.balance) !== oldBalance) {
      writeCell(table.sheet, item.hit.row, table.cols.balance, 'number', item.balance);
      logAudit(actionName, item.id, 'balance', oldBalance, String(item.balance));
    }
    writeCell(table.sheet, item.hit.row, table.cols.last_updated, 'date', today);
    logAudit(actionName, item.id, 'last_updated', oldUpdated, today);
  });
  return { updated: plan.length };
}

const SNAPSHOT_FIELDS = { total_aud: { kind: 'number' }, liquid_aud: { kind: 'number' }, deposits_aud: { kind: 'number' } };

function snapshotValues(p) {
  const values = {};
  Object.keys(SNAPSHOT_FIELDS).forEach((k) => { values[k] = coerce(k, SNAPSHOT_FIELDS[k], p[k]); });
  return values;
}

function appendSnapshot(p) {
  const fields = SNAPSHOT_FIELDS;
  const values = snapshotValues(p);

  openAudit();
  const table = openTable(TABS.snapshots);
  requireCols(table, ['date', 'total_aud', 'liquid_aud', 'deposits_aud']);
  const rows = readRows(table);
  const today = todayStr();

  const dateIdx = table.cols.date - 1;
  let existing = -1;
  rows.forEach((r, i) => { if (display(r[dateIdx]).slice(0, 10) === today) existing = i; });

  if (existing >= 0) {
    if (p.replace !== true) {
      throw new ValidationError('A snapshot for today already exists.', 'SNAPSHOT_EXISTS');
    }
    const row = existing + 2;
    Object.keys(fields).forEach((k) => {
      const old = display(rows[existing][table.cols[k] - 1]);
      writeCell(table.sheet, row, table.cols[k], 'number', values[k]);
      if (old !== String(values[k])) logAudit('appendSnapshot', today, k, old, String(values[k]));
    });
    return { date: today, replaced: true };
  }

  const row = nextFreeRow(table, rows, 'date');
  writeCell(table.sheet, row, table.cols.date, 'date', today);
  Object.keys(fields).forEach((k) => writeCell(table.sheet, row, table.cols[k], 'number', values[k]));
  logAudit('appendSnapshot', today, 'row', '', JSON.stringify(values));
  return { date: today, replaced: false };
}

// Overwrites the most recent snapshot (date kept) with new totals. The script picks the row, never the client.
function updateSnapshot(p) {
  const values = snapshotValues(p);
  openAudit();
  const table = openTable(TABS.snapshots);
  requireCols(table, ['date', 'total_aud', 'liquid_aud', 'deposits_aud']);
  const rows = readRows(table);
  const dateIdx = table.cols.date - 1;

  let latest = -1;
  let latestDate = '';
  rows.forEach((r, i) => {
    const d = display(r[dateIdx]).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d >= latestDate) { latest = i; latestDate = d; }
  });
  if (latest < 0) {
    throw new ValidationError('There is no snapshot to update yet. Save a new one instead.', 'NO_SNAPSHOT');
  }
  if (daysBetween(latestDate, todayStr()) > MAX_AMEND_DAYS) {
    throw new ValidationError(
      'The latest snapshot (' + latestDate + ') is more than ' + MAX_AMEND_DAYS + ' days old. Save a new snapshot instead.',
      'SNAPSHOT_TOO_OLD',
    );
  }

  const row = latest + 2;
  Object.keys(SNAPSHOT_FIELDS).forEach((k) => {
    const old = display(rows[latest][table.cols[k] - 1]);
    if (old === String(values[k])) return;
    writeCell(table.sheet, row, table.cols[k], 'number', values[k]);
    logAudit('updateSnapshot', latestDate, k, old, String(values[k]));
  });
  return { date: latestDate, replaced: true };
}

function createAccount(p) {
  const clean = cleanFields(ACCOUNT_FIELDS, p, ACCOUNT_REQUIRED);
  if (clean.type === 'cash' && !clean.bank) clean.bank = 'Cash';
  if (clean.type !== 'cash' && !clean.bank) throw new ValidationError('Bank is required.');

  openAudit();
  const table = openTable(TABS.accounts);
  requireCols(table, ['id', 'last_updated', 'archived'].concat(Object.keys(clean)));
  const rows = readRows(table);

  const id = nextAccountId(table, rows, clean);
  const row = nextFreeRow(table, rows, 'id');
  writeCell(table.sheet, row, table.cols.id, 'string', id);
  Object.keys(clean).forEach((k) => writeCell(table.sheet, row, table.cols[k], ACCOUNT_FIELDS[k].kind, clean[k]));
  writeCell(table.sheet, row, table.cols.last_updated, 'date', todayStr());
  writeArchived(table, row, false);

  logAudit('createAccount', id, 'row', '', JSON.stringify(clean));
  return { id: id };
}

function createGoal(p) {
  const input = Object.assign({ accent: 'teal' }, p);
  const clean = cleanFields(GOAL_FIELDS, input, GOAL_REQUIRED.concat(['accent']));
  if (clean.due_date <= clean.start_date) throw new ValidationError('Due date must be after the start date.');

  openAudit();
  const table = openTable(TABS.goals);
  requireCols(table, ['id', 'archived'].concat(Object.keys(clean)));
  const rows = readRows(table);

  const id = nextGoalId(table, rows, clean.goal_name);
  const row = nextFreeRow(table, rows, 'id');
  writeCell(table.sheet, row, table.cols.id, 'string', id);
  Object.keys(clean).forEach((k) => writeCell(table.sheet, row, table.cols[k], GOAL_FIELDS[k].kind, clean[k]));
  writeArchived(table, row, false);

  logAudit('createGoal', id, 'row', '', JSON.stringify(clean));
  return { id: id };
}

function updateRow(tabName, label, action, spec, p) {
  const changes = p.changes;
  if (!changes || typeof changes !== 'object' || Object.keys(changes).length === 0) {
    throw new ValidationError('There is nothing to change.');
  }
  const clean = cleanFields(spec, changes, []);

  openAudit();
  const table = openTable(tabName);
  requireCols(table, ['id'].concat(Object.keys(clean)));
  if (clean.balance !== undefined) requireCols(table, ['last_updated']);
  const rows = readRows(table);
  const hit = findRowById(table, rows, p.id, label);
  if (isArchived(table, hit.values)) throw new ValidationError(label + ' "' + p.id + '" is archived.');
  const id = String(p.id).trim();

  const current = (name) => (name in clean ? clean[name] : display(hit.values[table.cols[name] - 1]));
  if (tabName === TABS.goals) {
    if (current('due_date').slice(0, 10) <= current('start_date').slice(0, 10)) {
      throw new ValidationError('Due date must be after the start date.');
    }
  } else {
    if (current('type') !== 'cash' && !String(current('bank')).trim()) throw new ValidationError('Bank is required.');
  }

  const changed = [];
  Object.keys(clean).forEach((k) => {
    const old = display(hit.values[table.cols[k] - 1]);
    if (old === String(clean[k])) return;
    writeCell(table.sheet, hit.row, table.cols[k], spec[k].kind, clean[k]);
    logAudit(action, id, k, old, String(clean[k]));
    changed.push(k);
  });
  if (changed.indexOf('balance') >= 0) {
    const today = todayStr();
    const old = display(hit.values[table.cols.last_updated - 1]);
    writeCell(table.sheet, hit.row, table.cols.last_updated, 'date', today);
    logAudit(action, id, 'last_updated', old, today);
  }
  return { changed: changed };
}

function archiveRow(tabName, label, action, p) {
  openAudit();
  const table = openTable(tabName);
  requireCols(table, ['id', 'archived']);
  const rows = readRows(table);
  const hit = findRowById(table, rows, p.id, label);
  if (isArchived(table, hit.values)) throw new ValidationError(label + ' "' + p.id + '" is already archived.');
  writeArchived(table, hit.row, true);
  logAudit(action, String(p.id).trim(), 'row', 'active', 'archived');
  return { id: String(p.id).trim() };
}

// ─── validation ──────────────────────────────────────────────────────────────

function cleanFields(spec, input, required) {
  const out = {};
  Object.keys(input).forEach((k) => {
    if (!spec[k]) throw new ValidationError('Unknown field "' + k + '".');
    out[k] = coerce(k, spec[k], input[k]);
  });
  required.forEach((k) => {
    if (out[k] === undefined || out[k] === '') throw new ValidationError(humanise(k) + ' is required.');
  });
  return out;
}

function coerce(name, spec, raw) {
  const label = humanise(name);
  const blank = raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '');
  if (blank) {
    if (spec.nullable) return '';
    throw new ValidationError(label + ' is required.');
  }
  switch (spec.kind) {
    case 'string': {
      const s = String(raw).trim();
      if (s.length > spec.max) throw new ValidationError(label + ' must be ' + spec.max + ' characters or fewer.');
      return s;
    }
    case 'number': {
      if (typeof raw === 'boolean') throw new ValidationError(label + ' must be a number.');
      const n = typeof raw === 'number' ? raw : Number(String(raw).replace(/,/g, ''));
      if (!isFinite(n)) throw new ValidationError(label + ' must be a number.');
      if (spec.positive && n <= 0) throw new ValidationError(label + ' must be greater than zero.');
      if (spec.min !== undefined && n < spec.min) throw new ValidationError(label + ' must be at least ' + spec.min + '.');
      if (spec.max !== undefined && n > spec.max) throw new ValidationError(label + ' must be at most ' + spec.max + '.');
      return Math.round(n * 100) / 100;
    }
    case 'date':
      return parseDateStr(raw, label);
    case 'url': {
      const u = String(raw).trim();
      if (!/^https?:\/\/\S+$/i.test(u) || u.length > 1000) throw new ValidationError(label + ' must be a valid http(s) link.');
      return u;
    }
    case 'enum': {
      const s = String(raw).trim().toLowerCase();
      const hit = ENUMS[name].filter((x) => x.toLowerCase() === s)[0];
      if (!hit) throw new ValidationError(label + ' must be one of: ' + ENUMS[name].join(', ') + '.');
      return hit;
    }
  }
  throw new ValidationError('Unsupported field "' + name + '".');
}

function parseDateStr(raw, label) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(raw).trim());
  const bad = new ValidationError(label + ' must be a date in YYYY-MM-DD format.');
  if (!m) throw bad;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) throw bad;
  return m[0];
}

// ─── sheet helpers ───────────────────────────────────────────────────────────

function openTable(name) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet) throw new ValidationError('The "' + name + '" tab is missing from the sheet.');
  const width = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, width).getValues()[0].map(normHeader);
  const cols = {};
  headers.forEach((h, i) => { if (h && !(h in cols)) cols[h] = i + 1; });
  return { sheet: sheet, cols: cols, width: width };
}

function openAudit() {
  const table = openTable(TABS.audit);
  requireCols(table, ['timestamp', 'action', 'record_id', 'field', 'old_value', 'new_value']);
  return table;
}

function requireCols(table, names) {
  names.forEach((n) => {
    if (!table.cols[n]) {
      throw new ValidationError('The "' + n + '" column is missing from the "' + table.sheet.getName() + '" tab.');
    }
  });
}

function readRows(table) {
  const last = table.sheet.getLastRow();
  if (last < 2) return [];
  return table.sheet.getRange(2, 1, last - 1, table.width).getValues();
}

function findRowById(table, rows, id, label) {
  const key = normId(id);
  if (!key) throw new ValidationError(label + ' id is required.');
  const idIdx = table.cols.id - 1;
  const hits = [];
  rows.forEach((r, i) => { if (normId(r[idIdx]) === key) hits.push(i); });
  if (hits.length === 0) throw new ValidationError(label + ' "' + id + '" was not found.');
  if (hits.length > 1) {
    throw new ValidationError('More than one row has the id "' + id + '". Fix the duplicate in the sheet first.');
  }
  return { row: hits[0] + 2, values: rows[hits[0]] };
}

// Last row with content in the key column + 1, so stray cells further down never push new rows away.
function nextFreeRow(table, rows, keyCol) {
  const idx = table.cols[keyCol] - 1;
  let last = 1;
  rows.forEach((r, i) => { if (String(r[idx]).trim() !== '') last = i + 2; });
  return last + 1;
}

function isArchived(table, values) {
  if (!table.cols.archived) return false;
  const v = values[table.cols.archived - 1];
  return v === true || String(v).trim().toUpperCase() === 'TRUE';
}

function writeArchived(table, row, value) {
  const range = table.sheet.getRange(row, table.cols.archived);
  range.setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());
  range.setValue(value);
}

// Text-formatted cells keep "=..." as plain text, so user input can never run as a formula.
function writeCell(sheet, row, col, kind, value) {
  const range = sheet.getRange(row, col);
  if (value === '' || value === null || value === undefined) {
    range.clearContent();
    return;
  }
  if (kind === 'date') {
    range.setNumberFormat('yyyy-mm-dd').setValue(Utilities.parseDate(value, tz(), 'yyyy-MM-dd'));
  } else if (kind === 'number') {
    range.setValue(value);
  } else {
    range.setNumberFormat('@').setValue(value);
  }
}

// ─── ids ─────────────────────────────────────────────────────────────────────

function nextAccountId(table, rows, clean) {
  const country = clean.country.toLowerCase();
  const bankKey = clean.bank.trim().toLowerCase();
  const idIdx = table.cols.id - 1;
  const bankIdx = table.cols.bank ? table.cols.bank - 1 : -1;

  let slug = '';
  if (bankIdx >= 0) {
    rows.forEach((r) => {
      if (slug || String(r[bankIdx]).trim().toLowerCase() !== bankKey) return;
      const m = /^[a-z]{2}-(.+)-\d+$/i.exec(String(r[idIdx]).trim());
      if (m) slug = m[1].toLowerCase();
    });
  }
  if (!slug) slug = slugify(clean.bank, 20) || 'acct';
  return withNumber(rows, idIdx, country + '-' + slug + '-');
}

function nextGoalId(table, rows, name) {
  const slug = slugify(name, 30) || 'goal';
  return withNumber(rows, table.cols.id - 1, 'goal-' + slug + '-');
}

// Highest existing number for the prefix + 1. Archived rows still count, so ids are never reused.
function withNumber(rows, idIdx, prefix) {
  const re = new RegExp('^' + prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\d+)$', 'i');
  let max = 0;
  rows.forEach((r) => {
    const m = re.exec(String(r[idIdx]).trim());
    if (m) max = Math.max(max, Number(m[1]));
  });
  const n = String(max + 1);
  return prefix + (n.length < 2 ? '0' + n : n);
}

function slugify(s, maxLen) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, maxLen);
}

// ─── audit ───────────────────────────────────────────────────────────────────

function logAudit(action, recordId, field, oldValue, newValue) {
  AUDIT.push({ action: action, record_id: recordId, field: field, old_value: oldValue, new_value: newValue });
}

function flushAudit(actor) {
  if (AUDIT.length === 0) return;
  const table = openAudit();
  const now = new Date();
  const out = AUDIT.map((a) => {
    const row = new Array(table.width).fill('');
    const set = (name, v) => { if (table.cols[name]) row[table.cols[name] - 1] = v; };
    set('timestamp', now);
    set('action', a.action);
    set('record_id', a.record_id);
    set('field', a.field);
    set('old_value', a.old_value);
    set('new_value', a.new_value);
    set('actor', actor);
    return row;
  });
  let first = 1;
  if (table.cols.timestamp) {
    const col = table.sheet.getRange(1, table.cols.timestamp, Math.max(table.sheet.getLastRow(), 1), 1).getValues();
    col.forEach((r, i) => { if (String(r[0]).trim() !== '') first = i + 1; });
  } else {
    first = Math.max(table.sheet.getLastRow(), 1);
  }
  const start = first + 1;
  const range = table.sheet.getRange(start, 1, out.length, table.width);
  range.setNumberFormat('@');
  if (table.cols.timestamp) {
    table.sheet.getRange(start, table.cols.timestamp, out.length, 1).setNumberFormat('yyyy-mm-dd hh:mm:ss');
  }
  range.setValues(out);
}

// ─── misc ────────────────────────────────────────────────────────────────────

function tz() {
  if (!TZ) TZ = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  return TZ;
}

function daysBetween(fromStr, toStr) {
  const a = fromStr.split('-').map(Number);
  const b = toStr.split('-').map(Number);
  return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000);
}

function todayStr() {
  return Utilities.formatDate(new Date(), tz(), 'yyyy-MM-dd');
}

function display(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, tz(), 'yyyy-MM-dd');
  return v === null || v === undefined ? '' : String(v);
}

function normHeader(h) {
  return String(h === null || h === undefined ? '' : h).trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
}

function normId(v) {
  return String(v === null || v === undefined ? '' : v).trim().toLowerCase();
}

function humanise(name) {
  const s = name.replace(/_aud$/, ' (AUD)').replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
