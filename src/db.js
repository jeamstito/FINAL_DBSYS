const KEY = "resqsync";
const PENDING_PEOPLE_KEY = "resqsync:pendingPeople";
const EMPTY_DB = {
  users: [], people: [], households: [], batches: [], claims: [], desks: [],
  reports: [], syncLog: [], barangays: [], notifications: [], lguDeliveries: [], auditLogs: [], queued: 0,
};
const AUDITED_COLLECTIONS = [
  ["users", "Accounts"],
  ["people", "Beneficiary records"],
  ["households", "Household records"],
  ["batches", "Supply batches"],
  ["claims", "Relief claims"],
  ["desks", "Mesh desks"],
  ["syncLog", "Mesh sync"],
  ["reports", "Reports"],
  ["barangays", "Barangay records"],
  ["lguDeliveries", "LGU deliveries"],
  ["notifications", "Notifications"],
];
let lastReadDB = null;

function parseStoredDB(value) {
  const parsed = JSON.parse(value || "null");
  if (!parsed) return null;
  return {
    users: [], people: [], households: [], batches: [], claims: [], desks: [],
    reports: [], syncLog: [], barangays: [], notifications: [], lguDeliveries: [], auditLogs: [], queued: 0,
    ...parsed,
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
  };
}

function createAuditEntries(previous, next) {
  const actor = (() => {
    try { return JSON.parse(localStorage.getItem("session") || "null")?.name || "System"; }
    catch { return "System"; }
  })();
  const at = new Date().toISOString();
  return AUDITED_COLLECTIONS.flatMap(([key, area]) => {
    const before = Array.isArray(previous[key]) ? previous[key] : [];
    const after = Array.isArray(next[key]) ? next[key] : [];
    const beforeById = new Map(before.map((item, index) => [item.id || `row-${index}`, item]));
    const afterById = new Map(after.map((item, index) => [item.id || `row-${index}`, item]));
    let added = 0;
    let updated = 0;
    let removed = 0;
    afterById.forEach((item, id) => {
      if (!beforeById.has(id)) added += 1;
      else if (JSON.stringify(beforeById.get(id)) !== JSON.stringify(item)) updated += 1;
    });
    beforeById.forEach((_, id) => { if (!afterById.has(id)) removed += 1; });
    if (!added && !updated && !removed) return [];
    return [{
      id: crypto.randomUUID(),
      at,
      actor,
      area,
      action: `${area} changed`,
      details: [`${added} added`, `${updated} updated`, `${removed} removed`].join(" · "),
    }];
  });
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function readPendingPeople() {
  return JSON.parse(localStorage.getItem(PENDING_PEOPLE_KEY) || "[]");
}

async function responseError(response) {
  let message = `API request failed (${response.status}).`;
  try {
    const body = await response.json();
    if (body.message) message = body.message;
  } catch {
    // The dev proxy may return a non-JSON error when the local API is unavailable.
  }
  const error = new Error(message);
  error.statusCode = response.status;
  return error;
}

async function requestPeopleSync(changes) {
  const response = await fetch("/api/people/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
  if (!response.ok) throw await responseError(response);
}

async function flushPendingPeople() {
  const pending = readPendingPeople();
  while (pending.length) {
    await requestPeopleSync(pending[0]);
    pending.shift();
    localStorage.setItem(PENDING_PEOPLE_KEY, JSON.stringify(pending));
  }
}

function diffRows(previousRows, nextRows) {
  const previous = new Map((previousRows || []).map((row) => [row.id, row]));
  const next = new Map((nextRows || []).map((row) => [row.id, row]));
  return {
    upsert: [...next.values()].filter((row) => JSON.stringify(previous.get(row.id)) !== JSON.stringify(row)),
    delete: [...previous.keys()].filter((id) => !next.has(id)),
  };
}

function mergeRows(localRows, remoteRows, pending, collection) {
  const rows = new Map((localRows || []).map((row) => [row.id, row]));
  remoteRows.forEach((row) => rows.set(row.id, row));
  pending.forEach((change) => {
    change[collection].upsert.forEach((row) => rows.set(row.id, row));
    change[collection].delete.forEach((id) => rows.delete(id));
  });
  return [...rows.values()];
}

function isTemporaryApiFailure(error) {
  return !error.statusCode || error.statusCode >= 500;
}

export async function readDB() {
  const localDB = parseStoredDB(localStorage.getItem(KEY)) || clone(EMPTY_DB);
  try {
    await flushPendingPeople();
    const response = await fetch("/api/people");
    if (!response.ok) throw await responseError(response);
    const remote = await response.json();
    const pending = readPendingPeople();
    const data = {
      ...localDB,
      people: mergeRows(localDB.people, remote.people, pending, "people"),
      households: mergeRows(localDB.households, remote.households, pending, "households"),
      queued: pending.length,
    };
    localStorage.setItem(KEY, JSON.stringify(data));
    lastReadDB = clone(data);
    return data;
  } catch (error) {
    if (!isTemporaryApiFailure(error)) throw error;
    console.warn("Using the local beneficiary cache; MySQL sync will retry when available.", error.message);
    lastReadDB = clone(localDB);
    return localDB;
  }
}

export async function writeDB(db) {
  const previous = lastReadDB || parseStoredDB(localStorage.getItem(KEY)) || clone(EMPTY_DB);
  const next = { ...db, auditLogs: Array.isArray(db.auditLogs) ? [...db.auditLogs] : [] };
  next.auditLogs.unshift(...createAuditEntries(previous, next));

  const changes = {
    people: diffRows(previous.people, next.people),
    households: diffRows(previous.households, next.households),
  };
  if (changes.people.upsert.length || changes.people.delete.length
      || changes.households.upsert.length || changes.households.delete.length) {
    try {
      await flushPendingPeople();
      await requestPeopleSync(changes);
      next.queued = 0;
    } catch (error) {
      if (!isTemporaryApiFailure(error)) throw error;
      const pending = readPendingPeople();
      pending.push(changes);
      localStorage.setItem(PENDING_PEOPLE_KEY, JSON.stringify(pending));
      next.queued = pending.length;
      console.warn("Beneficiary changes saved locally and queued for MySQL sync.", error.message);
    }
  }

  localStorage.setItem(KEY, JSON.stringify(next));
  Object.assign(db, next);
  lastReadDB = clone(next);
  return db;
}

export async function hashPassword(value) {
  // TODO(API): Move password hashing and verification to the authentication API.
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function shaText(value) {
  // TODO(API): Replace local SHA-256 calculation with a server-side report hash.
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function getSession() {
  // TODO(API): Replace local session storage with a server-issued session.
  return JSON.parse(localStorage.getItem("session") || "null");
}

export async function saveSession(user) {
  // TODO(API): Replace local session storage with a server-issued session.
  localStorage.setItem("session", JSON.stringify(user));
}

export async function clearSession() {
  // TODO(API): Replace local sign-out with API session revocation.
  localStorage.removeItem("session");
}
