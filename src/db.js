const KEY = "resqsync";

export async function readDB() {
  // TODO(API): Replace localStorage with a MySQL API read.
  return JSON.parse(localStorage.getItem(KEY) || "null") || {
    users: [], people: [], households: [], batches: [], claims: [], desks: [],
    reports: [], syncLog: [], barangays: [], notifications: [], lguDeliveries: [], queued: 0,
  };
}

export async function writeDB(db) {
  // TODO(API): Replace localStorage with a MySQL API write.
  localStorage.setItem(KEY, JSON.stringify(db));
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
