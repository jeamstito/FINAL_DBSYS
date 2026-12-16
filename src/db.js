const KEY = "resqsync";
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

export async function readDB() {
  // TODO(API): Replace localStorage with a MySQL API read.
  return parseStoredDB(localStorage.getItem(KEY)) || {
    users: [], people: [], households: [], batches: [], claims: [], desks: [],
    reports: [], syncLog: [], barangays: [], notifications: [], lguDeliveries: [], auditLogs: [], queued: 0,
  };
}

export async function writeDB(db) {
  // TODO(API): Replace localStorage with a MySQL API write.
  const previous = parseStoredDB(localStorage.getItem(KEY)) || {
    users: [], people: [], households: [], batches: [], claims: [], desks: [],
    reports: [], syncLog: [], barangays: [], notifications: [], lguDeliveries: [], auditLogs: [], queued: 0,
  };
  const next = { ...db, auditLogs: Array.isArray(db.auditLogs) ? [...db.auditLogs] : [] };
  next.auditLogs.unshift(...createAuditEntries(previous, next));
  localStorage.setItem(KEY, JSON.stringify(next));
  Object.assign(db, next);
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
