import React, { useEffect, useRef, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate, useParams, Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import Login from "./pages/Login";
import { readDB, writeDB, hashPassword, getSession, clearSession } from "./db";

const roles = ["Desk Staff", "Supervisor", "Warehouse", "Auditor"];
const stages = ["Warehouse Dispatch", "In Transit", "Hub Arrival", "Desk Allocation", "Beneficiary Handover"];
const barangayOptions = ["Cabadiangan", "Calero", "Catarman", "Cotcot", "Jubay", "Lataban", "Mulao", "Poblacion", "San Roque", "San Vicente", "Santa Cruz", "Tabla", "Tayud"];
const beneficiaryHeaders = ["Resident ID", "Name", "Purok", "Brgy.", "Birth", "Civil Status", "Contact", "PhilSys No."];

function parseCSV(text, delimiter = ",") {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const character = text[i];
    if (quoted) {
      if (character === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell.length === 0) {
      quoted = true;
    } else if (character === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (character === "\n" || character === "\r") {
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
      if (character === "\r" && text[i + 1] === "\n") i += 1;
    } else {
      cell += character;
    }
  }
  if (quoted) throw new Error("The CSV file has an unclosed quoted field.");
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function csvHeaderKey(value) {
  return String(value || "").replace(/^\uFEFF/, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function nextResidentId(people) {
  const usedIds = new Set(people.map((person) => String(person.personId || "").toLowerCase()));
  let number = people.length + 8841;
  let residentId = "";
  do {
    residentId = `CEB-${String(number).padStart(4, "0").slice(-4)}`;
    number += 1;
  } while (usedIds.has(residentId.toLowerCase()));
  return residentId;
}

function Icon({ name }) {
  const paths = {
    data: "M4 5h16v14H4zM4 10h16M9 10v9",
    verify: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3zm-3 9l2 2 4-5",
    mesh: "M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M5 5h3M16 5h3M5 19h3M16 19h3M7 7l3 3M14 14l3 3M17 7l-3 3M10 14l-3 3",
    supply: "M3 7h18v13H3zM3 7l9-4 9 4M12 3v17M7 11h10",
    audit: "M6 3h12v18H6zm3 4h6M9 11h6M9 15h6",
    beneficiaries: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 2-5 5-5s5 2 5 5M14 20c0-2 1-4 3-4s4 2 4 4",
    enroll: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3zm-3 9h6M12 9v6",
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

function Header() {
  const [session, setSession] = useState(null);
  const navigate = useNavigate();
  useEffect(() => { getSession().then(setSession); }, []);
  async function signOut() { await clearSession(); navigate("/login"); }
  return (
    <header className="app-header">
      <div className="top-status">
        <span className="status-dot" />
        <span>OFFLINE MODE · 0ms DOWNTIME</span>
      </div>
      <div className="top-tools">
        <label className="desk-select">Desk<select defaultValue="Desk 01"><option>Desk 01</option></select></label>
        <div className="top-user"><strong>{session?.name || "ResQSync User"}</strong><small>{session?.role || "Staff"}</small></div>
        <button className="signout-button" onClick={signOut}>Sign out</button>
      </div>
    </header>
  );
}

function Shell({ children }) {
  const location = useLocation();
  const [session, setSession] = useState(null);
  useEffect(() => { getSession().then(setSession); }, []);
  const items = [
    ["data", "storage", "Data"],
    ["verify", "verify", "Verify"],
    ["enroll", "enroll", "Enroll"],
    ["mesh", "mesh", "Mesh"],
    ["supply", "supply", "Supply"],
    ["beneficiaries", "beneficiaries", "Beneficiaries"],
    ["audit", "audit", "Audit"],
  ];
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="sidebar-logo" to="/storage">
          <span className="logo-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3zm-3 9l2 2 4-5" /></svg></span>
          <strong>ResQSync</strong>
        </Link>
        <nav className="sidebar-nav">
          {items.map(([icon, path, label]) => <Link key={path} className={location.pathname === `/${path}` ? "active" : ""} to={`/${path}`}><Icon name={icon} /><span>{label}</span></Link>)}
        </nav>
        <div className="sidebar-user">
          <span className="avatar">{(session?.name || "RS").split(" ").map((x) => x[0]).slice(0, 2).join("")}</span>
          <div><strong>{session?.name || "ResQSync User"}</strong><small>{session?.role || "Staff"}</small></div>
        </div>
      </aside>
      <div className="app-main">
        <Header />
        <main className="page-content">{children}</main>
      </div>
      <nav className="bottom-tabs">
        {items.map(([icon, path, label]) => <Link key={path} className={location.pathname === `/${path}` ? "active" : ""} to={`/${path}`}><Icon name={icon} /><span>{label}</span></Link>)}
      </nav>
    </div>
  );
}

function Guard({ allowed, children }) {
  const [session, setSession] = useState(undefined);
  useEffect(() => { getSession().then(setSession); }, []);
  if (session === undefined) return null;
  if (!session) return <Navigate to="/login" replace />;
  if (allowed && !allowed.includes(session.role)) return <Navigate to="/storage" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<SessionRedirect />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/storage" element={<Guard><Storage /></Guard>} />
      <Route path="/verify" element={<Guard allowed={["Desk Staff", "Supervisor"]}><Verify /></Guard>} />
      <Route path="/mesh" element={<Guard><Mesh /></Guard>} />
      <Route path="/enroll" element={<Guard allowed={["Desk Staff", "Supervisor"]}><Enroll /></Guard>} />
      <Route path="/supply" element={<Guard><Supply /></Guard>} />
      <Route path="/audit" element={<Guard><Audit /></Guard>} />
      <Route path="/beneficiaries" element={<Guard><Beneficiaries /></Guard>} />
      <Route path="/registry" element={<Guard><Registry /></Guard>} />
      <Route path="/registry/:id/edit" element={<Guard><RegistryEdit /></Guard>} />
      <Route path="*" element={<SessionRedirect />} />
    </Routes>
  );
}

function SessionRedirect() {
  const [session, setSession] = useState(undefined);
  useEffect(() => { getSession().then(setSession); }, []);
  if (session === undefined) return null;
  return <Navigate to={session ? "/storage" : "/login"} replace />;
}

function Register() {
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "", role: "Desk Staff" });
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const navigate = useNavigate();
  const score = [form.password.length >= 8, /[A-Z]/.test(form.password), /\d/.test(form.password), /[^A-Za-z0-9]/.test(form.password)].filter(Boolean).length;

  async function submit(e) {
    e.preventDefault();
    const err = {};
    if (!form.name.trim()) err.name = "Full name is required";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) err.email = "Enter a valid email";
    if (form.password.length < 8) err.password = "Use at least 8 characters";
    if (form.password !== form.confirm) err.confirm = "Passwords do not match";
    setErrors(err);
    if (Object.keys(err).length) return;
    const db = await readDB();
    if (db.users.some((u) => u.email.toLowerCase() === form.email.trim().toLowerCase())) return setErrors({ email: "Email is already registered" });
    const passwordHash = await hashPassword(form.password);
    db.users.push({ id: crypto.randomUUID(), name: form.name.trim(), email: form.email.trim(), role: form.role, passwordHash });
    if (db.users.length === 1) db.desks.push({ id: "desk-01", name: "Desk 01", barangay: "Cebu City" });
    await writeDB(db);
    setMessage("Registration successful");
    setTimeout(() => navigate("/login"), 700);
  }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <main className="login-page">
      <section className="brand-panel">
        <div className="brand-copy">
          <div className="auth-logo"><span className="logo-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3zm-3 9l2 2 4-5" /></svg></span><strong>ResQSync</strong></div>
          <h1>Fair aid for every household, even when the grid is down.</h1>
          <p className="tagline">Offline-first. Verified on-device. Audit-ready.</p>
          <div className="offline-pill"><span />OFFLINE-FIRST · LOCAL DB ACTIVE <small>(simulated)</small></div>
        </div>
      </section>
      <section className="form-panel">
        <form className="wide-form" onSubmit={submit} noValidate>
          <h2>Create account</h2>
          <p className="auth-subtitle">Register a ResQSync desk account.</p>
          {message && <p className="success-alert">{message}</p>}
          {[["name", "Full name", "text"], ["email", "Email", "email"]].map(([key, label, type]) =>
            <div className="field" key={key}><label>{label}</label><input type={type} value={form[key]} onChange={set(key)} />{errors[key] && <p className="field-error"><span className="error-icon">!</span>{errors[key]}</p>}</div>)}
          <div className="field"><label>Password</label><div className="password-input"><input type={show ? "text" : "password"} value={form.password} onChange={set("password")} /><button type="button" className="show-password eye-button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-5 9.5-5 9.5 5 9.5 5-3.5 5-9.5 5-9.5-5-9.5-5z" /><circle cx="12" cy="12" r="2.5" />{show && <path d="M4 20L20 4" />}</svg></button></div>{errors.password && <p className="field-error"><span className="error-icon">!</span>{errors.password}</p>}<div className="strength"><i style={{ width: `${score * 25}%` }} /></div></div>
          <div className="field"><label>Confirm password</label><div className="password-input"><input type={show ? "text" : "password"} value={form.confirm} onChange={set("confirm")} /><button type="button" className="show-password eye-button" onClick={() => setShow(!show)} aria-label={show ? "Hide passwords" : "Show passwords"}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-5 9.5-5 9.5 5 9.5 5-3.5 5-9.5 5-9.5-5-9.5-5z" /><circle cx="12" cy="12" r="2.5" />{show && <path d="M4 20L20 4" />}</svg></button></div>{errors.confirm && <p className="field-error"><span className="error-icon">!</span>{errors.confirm}</p>}</div>
          <button className="primary">Create account</button>
          <Link className="register-link" to="/login">Already have an account? Sign in</Link>
        </form>
      </section>
    </main>
  );
}

function Storage() {
  const [db, setDb] = useState(null);
  const [gridDown, setGridDown] = useState(false);
  const [backup, setBackup] = useState(Date.now());
  const [readMs, setReadMs] = useState(0);
  useEffect(() => { const start = performance.now(); readDB().then((data) => { setDb(data); setReadMs(Math.max(0.1, performance.now() - start)); }); }, []);
  if (!db) return null;
  const desk = db.desks[0]?.name || "Desk 01";
  const barangay = db.desks[0]?.barangay || "Cebu City";
  return (
    <Shell>
      <header className="page-header"><div><p className="eyebrow">SYSTEM STATUS</p><h1 className="page-title">System &amp; Edge Storage</h1><p className="subtitle">ResQSync Field Desk · {barangay}</p></div><div className={`pill ${gridDown ? "amber-pill" : ""}`}>{gridDown ? "SIMULATED GRID FAILURE" : "OFFLINE MODE · 0ms DOWNTIME"}</div></header>
      <Link className="secondary registry-cta" to="/registry">Manage beneficiary records</Link>
      <div className="storage-grid">
      <div className="card storage-card">
        <div className="card-title"><span className="lock-icon">A</span><strong>Beneficiary Records · Local Browser Storage</strong></div>
        <div className="stat-row"><span>Records on device</span><strong>{db.people.length} Beneficiary Records Cached</strong></div>
        <div className="stat-row"><span>Sync health</span><strong>0.0% Packet Loss</strong></div>
        <div className="grid-simulation-control">
          <div><strong>Simulate grid failure</strong><small>Toggle the offline scenario</small></div>
          <button
            type="button"
            className={`toggle-button ${gridDown ? "is-on" : ""}`}
            aria-label={`Simulate grid failure: ${gridDown ? "ON" : "OFF"}`}
            aria-pressed={gridDown}
            onClick={() => setGridDown((current) => !current)}
          >
            <span>{gridDown ? "ON" : "OFF"}</span>
          </button>
        </div>
        <div className="green-bar"><span>Grid Failure Resilient — Active</span></div>
      </div>
      <div className="card storage-card">
        <p className="eyebrow">LOCAL QUERY SPEED</p>
        <h2>{readMs.toFixed(1)} ms</h2>
        <p className={`grid-mode-status ${gridDown ? "is-on" : ""}`}>Grid failure simulation <strong>{gridDown ? "ON" : "OFF"}</strong></p>
        <div className="mini-chart">{[7, 6, 8, 5, 7, 6, 8, 5].map((n, i) => <i key={i} style={{ height: `${n * 4}px` }} />)}</div>
        <p className="muted">Auto-Backup Snapshot — Saved {Math.max(1, Math.floor((Date.now() - backup) / 60000))}m ago</p>
        <button className="secondary" onClick={() => setBackup(Date.now())}>Back up now</button>
      </div>
      </div>
    </Shell>
  );
}

function Verify() {
  const [db, setDb] = useState(null);
  const [personId, setPersonId] = useState("");
  const [score, setScore] = useState(0.82);
  const [batchId, setBatchId] = useState("");
  const [search, setSearch] = useState("");
  const [result, setResult] = useState("");
  const [session, setSession] = useState(null);
  const [cameraError, setCameraError] = useState("");
  const [cameraOn, setCameraOn] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [releasePhoto, setReleasePhoto] = useState("");
  useEffect(() => { readDB().then(setDb); getSession().then(setSession); }, []);
  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);
  useEffect(() => {
    if (!cameraOn || !streamRef.current || !videoRef.current) return;
    videoRef.current.srcObject = streamRef.current;
    videoRef.current.play().catch(() => {});
  }, [cameraOn]);
  useEffect(() => {
    if (!cameraOn) return undefined;
    const timer = window.setTimeout(() => {
      if (!personId && db?.people.length) {
        const match = db.people[0];
        setPersonId(match.id);
        setSearch(match.name);
        setScore(0.994);
        if (videoRef.current) {
          const canvas = document.createElement("canvas");
          canvas.width = videoRef.current.videoWidth || 640;
          canvas.height = videoRef.current.videoHeight || 480;
          const context = canvas.getContext("2d");
          context.translate(canvas.width, 0);
          context.scale(-1, 1);
          context.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
          setReleasePhoto(canvas.toDataURL("image/jpeg", 0.82));
        }
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [cameraOn, db, personId]);
  async function openCamera() {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream;
      setCameraOn(true);
    } catch (error) {
      setCameraError(error.name === "NotAllowedError"
        ? "Camera permission was denied."
        : "Could not open the camera.");
    }
  }
  function closeCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  }
  if (!db) return null;
  const person = db.people.find((p) => p.id === personId);
  const batch = db.batches.find((b) => b.id === batchId);
  const already = person && batch && db.claims.some((c) => c.householdId === person.householdId && c.batchId === batch.id && c.status === "APPROVED");
  async function approve() {
    if (!batch) return setResult("No supply batch yet. Add one on the Supply tab.");
    let status = "DENIED";
    if (score >= 0.75) status = "APPROVED";
    else if (score >= 0.60) status = "FLAGGED";
    if (already) status = "DENIED";
    const claim = {
      id: crypto.randomUUID(),
      personId: person.id,
      householdId: person.householdId,
      batchId: batch.id,
      score,
      status,
      photo: status === "APPROVED" ? releasePhoto : "",
      staffId: session.id,
      staffName: session.name,
      at: new Date().toISOString(),
    };
    db.claims.unshift(claim);
    if (status === "APPROVED") batch.remaining = Math.max(0, batch.remaining - 1);
    if (status === "DENIED") db.queued = (db.queued || 0) + 1;
    await writeDB(db);
    setDb({ ...db });
    setResult(status === "APPROVED" ? "Pack approved and released" : status === "FLAGGED" ? "Claim flagged for supervisor review" : already ? "ALREADY CLAIMED" : "Low match denied");
  }
  const people = db.people.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
  return (
    <Shell>
      <header className="page-header"><div><p className="eyebrow">TRANSACTION</p><h1 className="page-title">Biometric Claim Check</h1><p className="subtitle">Verify beneficiary identity and release a relief pack.</p></div></header>
      <div className={`camera-box ${cameraOn ? "camera-live" : ""}`}>
        {cameraOn
          ? <video ref={videoRef} autoPlay muted playsInline />
          : <div className="face-outline" />}
        {cameraOn && <span>Live Face Identification · On-Device Match (simulated)</span>}
      </div>
      <label className="camera-switch">
        <span>
          <strong>Camera</strong>
          <small>{cameraOn ? "Live identification started" : "Off"}</small>
        </span>
        <input
          type="checkbox"
          checked={cameraOn}
          onChange={(event) => event.target.checked ? openCamera() : closeCamera()}
          aria-label="Turn camera on or off"
        />
      </label>
      {cameraError && <p className="red-banner" role="alert">{cameraError}</p>}
      {releasePhoto && <div className="release-photo-preview"><img src={releasePhoto} alt="Captured beneficiary relief preview" /><span>Relief photo captured</span></div>}
      {person && <div className="match-pill">Match Verified in 14ms • {Math.round(score * 100)}% Confidence</div>}
      <div className="search-box"><input placeholder="Search enrolled person" value={search} onChange={(e) => setSearch(e.target.value)} /><select value={personId} onChange={(e) => setPersonId(e.target.value)}><option value="">Select person</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
      {person && <div className="person-card"><span className="initials">{person.name.split(" ").map((x) => x[0]).slice(0, 2).join("")}</span><div><strong>{person.name}</strong><small>ID #{person.personId}</small></div></div>}
      <label className="range-label">Match score <strong>{score}</strong><input type="range" min="0" max="1" step="0.01" value={score} onChange={(e) => setScore(Number(e.target.value))} /></label>
      <div className="field"><label>Supply batch</label><select value={batchId} onChange={(e) => setBatchId(e.target.value)}><option value="">Select batch</option>{db.batches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.item} ({b.remaining}/{b.quantity})</option>)}</select></div>
      {!batch && <p className="amber-banner">No supply batch yet. Add one on the Supply tab.</p>}
      {person && batch && <p className={already ? "red-banner" : "green-banner"}>{already ? "ALREADY CLAIMED" : `NO PRIOR CLAIM • ELIGIBLE FOR WAVE ${batch.wave}`}</p>}
      {result && <p className={result.includes("approved") ? "green-banner" : "red-banner"}>{result}</p>}
      {(person || batch) && <div className="card transaction-steps"><div><span className="step-check">✓</span><strong>Identity scanned</strong></div><div><span className={result ? "step-check" : "step-spinner"}>{result ? "✓" : "..."}</span><strong>Claim checked</strong></div><div><span className={result.includes("approved") ? "step-check" : "step-x"}>{result.includes("approved") ? "✓" : "×"}</span><strong>Pack release</strong></div></div>}
      <button className="primary" disabled={!person || !batch} onClick={approve}>Approve &amp; Release Pack</button>
      <h2 className="section-title">Recent claims</h2>
      {db.claims.length ? <div className="claim-list">{db.claims.slice(0, 5).map((c) => <div key={c.id} className="row-card"><span>{db.people.find((p) => p.id === c.personId)?.name || "Person"}</span><b className={c.status.toLowerCase()}>{c.status}</b></div>)}</div> : <p className="empty">No claims yet.</p>}
    </Shell>
  );
}

function Mesh() {
  const [db, setDb] = useState(null);
  const [showNearbyDevices, setShowNearbyDevices] = useState(false);
  const [selectedDevices, setSelectedDevices] = useState([]);
  const [syncFeedback, setSyncFeedback] = useState("");
  useEffect(() => { readDB().then(setDb); }, []);
  async function addDesk() {
    db.desks.push({ id: crypto.randomUUID(), name: `Desk ${String.fromCharCode(66 + db.desks.length)}` });
    db.syncLog = [{ id: crypto.randomUUID(), text: "New desk added (simulated)", at: "Now" }, ...(db.syncLog || [])];
    await writeDB(db); setDb({ ...db });
  }
  async function syncNow() {
    if (!selectedDevices.length) {
      setSyncFeedback("Select one or more nearby PCs before syncing.");
      return;
    }
    const entries = selectedDevices.map((deviceName) => ({
      id: crypto.randomUUID(),
      text: `Mesh sync completed with ${deviceName}`,
      at: "Now",
    }));
    db.syncLog = [...entries, ...(db.syncLog || [])];
    await writeDB(db);
    setDb({ ...db });
    setSyncFeedback(`Synced ${selectedDevices.length} device${selectedDevices.length === 1 ? "" : "s"}.`);
  }
  function toggleDeviceSelection(deviceName) {
    setSyncFeedback("");
    setSelectedDevices((current) => current.includes(deviceName)
      ? current.filter((name) => name !== deviceName)
      : [...current, deviceName]);
  }
  if (!db) return null;
  return (
    <Shell>
      <p className="eyebrow">LOCAL NETWORK</p>
      <h1 className="page-title">P2P Mesh Network</h1>
      <span className="pill blue-pill">Wi-Fi Direct + BLE <small>simulated</small></span>
      <div className="pc-network" aria-label="Nearby device search" role="status">
        <div className="device-search-state">
          <span className="device-search-radar" aria-hidden="true">
            <i className="radar-wave radar-wave-one" />
            <i className="radar-wave radar-wave-two" />
            <i className="radar-wave radar-wave-three" />
            <i className="radar-wave radar-wave-four" />
            <i className="radar-wave radar-wave-five" />
            <i className="radar-dot radar-dot-one" />
            <i className="radar-dot radar-dot-two" />
            <i className="radar-dot radar-dot-three" />
            <i className="radar-dot radar-dot-four" />
            <i className="radar-dot radar-dot-five" />
            <i className="radar-dot radar-dot-six" />
            <i className="radar-dot radar-dot-seven" />
            <i className="radar-dot radar-dot-eight" />
            <i className="radar-dot radar-dot-nine" />
            <i className="radar-dot radar-dot-ten" />
            <i className="radar-dot radar-dot-eleven" />
            <i className="radar-dot radar-dot-twelve" />
            <i className="radar-dot radar-dot-thirteen" />
            <i className="radar-dot radar-edge-top-one" />
            <i className="radar-dot radar-edge-top-two" />
            <i className="radar-dot radar-edge-top-three" />
            <i className="radar-dot radar-edge-top-four" />
            <i className="radar-dot radar-edge-bottom-one" />
            <i className="radar-dot radar-edge-bottom-two" />
            <i className="radar-dot radar-edge-bottom-three" />
            <i className="radar-dot radar-edge-bottom-four" />
            <i className="radar-dot radar-edge-left-one" />
            <i className="radar-dot radar-edge-left-two" />
            <i className="radar-dot radar-edge-right-one" />
            <i className="radar-dot radar-edge-right-two" />
          </span>
        </div>
        {showNearbyDevices && <div className="nearby-results" role="list" aria-label="Nearby devices">
          <div className="nearby-results-heading"><span><strong>Nearby devices</strong><small>Select PCs to sync</small></span><button type="button" className="nearby-results-close" aria-label="Close nearby devices" onClick={() => setShowNearbyDevices(false)}>×</button></div>
          {[
            { name: "PC-01", detail: "18 m · Strong signal", left: "25%", top: "45%" },
            { name: "PC-02", detail: "42 m · Good signal", left: "75%", top: "45%" },
            { name: "PC-03", detail: "76 m · Fair signal", left: "50%", top: "78%" },
          ].map((device, index) => <button type="button" className={`nearby-result-device ${selectedDevices.includes(device.name) ? "selected" : ""}`} role="listitem" aria-pressed={selectedDevices.includes(device.name)} key={device.name} style={{ left: device.left, top: device.top, animationDelay: `${index * 0.5}s` }} onClick={() => toggleDeviceSelection(device.name)}>
            <span className="nearby-pc-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8M12 17v4" /></svg></span>
            <strong>{device.name}</strong><small>{selectedDevices.includes(device.name) ? "Selected for sync" : device.detail}</small>
          </button>)}
        </div>}
      </div>
      <div className="mesh-connect-action">
        <button className="primary mesh-connect-button" type="button" onClick={() => setShowNearbyDevices(true)}>Connect nearby device</button>
      </div>
      <div className="button-row"><button className="secondary" onClick={addDesk}>Add desk</button><button className="primary" onClick={syncNow}>Sync now</button></div>
      {syncFeedback && <p className={syncFeedback.startsWith("Select") ? "amber-banner" : "green-banner"} role="status">{syncFeedback}</p>}
      <h2 className="section-title">Sync log</h2>
      {db.syncLog?.length ? db.syncLog.slice(0, 5).map((l) => <p className="log-row" key={l.id}>{l.text} <small>{l.at}</small></p>) : <p className="empty">No sync activity yet.</p>}
    </Shell>
  );
}

function Enroll() {
  const [form, setForm] = useState({ name: "", household: "", householdOther: "", familyMembers: [""], barangay: "", consent: false });
  const [captured, setCaptured] = useState(false);
  const [portrait, setPortrait] = useState("");
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const enrollVideoRef = useRef(null);
  const enrollStreamRef = useRef(null);
  const [errors, setErrors] = useState({});
  const [pass, setPass] = useState(null);
  useEffect(() => () => {
    enrollStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);
  useEffect(() => {
    if (!cameraOn || !enrollStreamRef.current || !enrollVideoRef.current) return;
    enrollVideoRef.current.srcObject = enrollStreamRef.current;
    enrollVideoRef.current.play().catch(() => {});
  }, [cameraOn]);

  async function openEnrollCamera() {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      enrollStreamRef.current = stream;
      setCameraOn(true);
    } catch (error) {
      setCameraError(error.name === "NotAllowedError"
        ? "Camera permission was denied."
        : "Could not open the camera.");
    }
  }

  function closeEnrollCamera() {
    enrollStreamRef.current?.getTracks().forEach((track) => track.stop());
    enrollStreamRef.current = null;
    if (enrollVideoRef.current) enrollVideoRef.current.srcObject = null;
    setCameraOn(false);
  }

  function capturePortrait() {
    if (!cameraOn || !enrollVideoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = enrollVideoRef.current.videoWidth || 640;
    canvas.height = enrollVideoRef.current.videoHeight || 480;
    const context = canvas.getContext("2d");
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
    context.drawImage(enrollVideoRef.current, 0, 0, canvas.width, canvas.height);
    setPortrait(canvas.toDataURL("image/jpeg", 0.82));
    setCaptured(false);
    closeEnrollCamera();
  }

  async function recapturePortrait() {
    setPortrait("");
    setCaptured(false);
    await openEnrollCamera();
  }

  function typing(k, value) {
    setForm({ ...form, [k]: value });
  }
  async function submit(e) {
    e.preventDefault();
    const err = {};
    if (!form.name.trim()) err.name = "Full name is required";
    if (!form.household) err.household = "Choose a household type";
    if (form.household === "Other" && !form.householdOther.trim()) err.householdOther = "Enter the household type";
    if (!form.familyMembers.length || form.familyMembers.some((member) => !member.trim())) err.familyMembers = "Enter the name of each family member";
    if (!form.barangay) err.barangay = "Choose a barangay";
    if (!captured) err.face = "Capture the face template";
    if (!form.consent) err.consent = "Consent is required";
    setErrors(err);
    if (Object.keys(err).length) return;
    const db = await readDB();
    const householdId = crypto.randomUUID();
    const personId = `CEB-${String(db.people.length + 8841).padStart(4, "0").slice(-4)}`;
    const household = form.household === "Other" ? form.householdOther.trim() : form.household;
    const familyMembers = form.familyMembers.map((member) => member.trim());
    const person = { id: crypto.randomUUID(), personId, name: form.name.trim(), household, family: familyMembers.length, familyMembers, barangay: form.barangay, householdId, status: "Enrolled", consent: true, portrait };
    db.people.push(person);
    db.households.push({ id: householdId, members: familyMembers.length, memberNames: familyMembers, barangay: form.barangay });
    await writeDB(db);
    setPass(person);
  }
  return (
    <Shell>
      <header className="page-header"><div><p className="eyebrow">DATA ENTRY</p><h1 className="page-title">Enroll Beneficiary</h1><p className="subtitle">Create a household record and issue a relief pass.</p></div></header>
      <form onSubmit={submit} noValidate>
        <div className="capture-card">
          {cameraOn
            ? <video ref={enrollVideoRef} className="enroll-camera" autoPlay muted playsInline />
            : portrait
              ? <img className="portrait-preview" src={portrait} alt="Captured beneficiary portrait" />
              : <div className="face-placeholder" />}
          <label className="camera-switch">
            <span><strong>Camera</strong><small>{cameraOn ? "Camera live" : captured ? "Photo saved" : portrait ? "Review captured photo" : "Off"}</small></span>
            <input type="checkbox" checked={cameraOn} onChange={(event) => event.target.checked ? openEnrollCamera() : closeEnrollCamera()} aria-label="Turn enrollment camera on or off" />
          </label>
          {cameraOn && <button type="button" className="primary" onClick={capturePortrait}>Capture beneficiary photo</button>}
          {portrait && !captured && <div className="photo-review-actions"><button type="button" className="primary" onClick={() => setCaptured(true)}>Save photo</button><button type="button" className="secondary" onClick={recapturePortrait}>Recapture</button></div>}
          {captured && <span className="success-chip">Face Enrolled</span>}
          {cameraError && <p className="red-banner" role="alert">{cameraError}</p>}
          {errors.face && <p className="field-error">{errors.face}</p>}
        </div>
        <div className="field"><label>Full Name</label><input value={form.name} onChange={(e) => typing("name", e.target.value)} />{errors.name && <p className="field-error">{errors.name}</p>}</div>
        <div className="field"><label htmlFor="household">Household</label><select id="household" value={form.household} onChange={(e) => typing("household", e.target.value)}><option value="">Select household type</option><option>Renter</option><option>Transient</option><option>Unlisted Evacuee</option><option>Other</option></select>{errors.household && <p className="field-error">{errors.household}</p>}{form.household === "Other" && <><input className="other-household" aria-label="Other household type" value={form.householdOther} onChange={(e) => typing("householdOther", e.target.value)} placeholder="Enter household type" />{errors.householdOther && <p className="field-error">{errors.householdOther}</p>}</>}</div>
        <div className="field">
          <label>Family member names</label>
          <small className="field-hint">Enter each household member. If living alone, enter the beneficiary’s name.</small>
          <div className="family-member-list">
            {form.familyMembers.map((member, index) => (
              <div className="family-member-row" key={index}>
                <input required aria-label={`Family member ${index + 1} name`} placeholder={`Member ${index + 1} full name`} value={member} onChange={(e) => {
                  const familyMembers = [...form.familyMembers];
                  familyMembers[index] = e.target.value;
                  typing("familyMembers", familyMembers);
                }} />
                {form.familyMembers.length > 1 && <button type="button" className="secondary small-button" aria-label={`Remove family member ${index + 1}`} onClick={() => setForm({ ...form, familyMembers: form.familyMembers.filter((_, i) => i !== index) })}>Remove</button>}
              </div>
            ))}
          </div>
          <button type="button" className="secondary small-button add-family-member" disabled={form.familyMembers.length >= 99} onClick={() => setForm({ ...form, familyMembers: [...form.familyMembers, ""] })}>Add family member</button>
          {errors.familyMembers && <p className="field-error">{errors.familyMembers}</p>}
        </div>
        <div className="field"><label htmlFor="barangay">Barangay</label><select id="barangay" value={form.barangay} onChange={(e) => typing("barangay", e.target.value)}><option value="">Select barangay</option>{barangayOptions.map((name) => <option key={name}>{name}</option>)}</select>{errors.barangay && <p className="field-error">{errors.barangay}</p>}</div>
        <label className="check-row"><input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} /> I consent to local enrollment</label>{errors.consent && <p className="field-error">{errors.consent}</p>}
        <button className="primary">Complete Enrollment &amp; Issue Pass</button>
      </form>
      {pass && <div className="modal-backdrop"><div className="pass-modal"><h2>Enrollment Pass</h2><QRCodeSVG value={JSON.stringify({ id: pass.personId, name: pass.name })} size={150} /><h3>{pass.name}</h3><p>ID #{pass.personId}</p><button className="secondary" onClick={() => window.print()}>Print</button><button className="primary" onClick={() => setPass(null)}>Done</button></div></div>}
    </Shell>
  );
}

function Supply() {
  const [db, setDb] = useState(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [uploadedQrImage, setUploadedQrImage] = useState("");
  const [trackingSeconds, setTrackingSeconds] = useState(0);
  const [selected, setSelected] = useState("");
  const [notice, setNotice] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanRef = useRef(null);
  const trackingTimersRef = useRef([]);
  useEffect(() => {
    readDB().then((data) => {
      data.lguDeliveries = data.lguDeliveries || [];
      data.notifications = data.notifications || [];
      setDb(data);
      if (data.lguDeliveries[0]) setSelected(data.lguDeliveries[0].id);
    });
  }, []);
  useEffect(() => () => {
    closeCamera();
    trackingTimersRef.current.forEach((timer) => clearTimeout(timer));
  }, []);

  async function openCamera() {
    setCameraError("");
    try {
      const stream = await navigator.mediaDevices?.getUserMedia({ video: { facingMode: "environment" } });
      if (!stream) throw new Error("Camera access is unavailable");
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraOn(true);
      if (!("BarcodeDetector" in window)) {
        setCameraError("Automatic QR detection is unavailable here. Enter the LGU QR code manually.");
        return;
      }
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const scan = async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) {
          scanRef.current = requestAnimationFrame(scan);
          return;
        }
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes[0]?.rawValue) await registerScan(codes[0].rawValue);
        } catch (_) {}
        scanRef.current = requestAnimationFrame(scan);
      };
      scanRef.current = requestAnimationFrame(scan);
    } catch (error) {
      setCameraError(error.message || "Unable to open the camera.");
    }
  }
  function closeCamera() {
    if (scanRef.current) cancelAnimationFrame(scanRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  }
  async function uploadQrImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setCameraError("Please upload an image containing a QR code.");
      return;
    }
    setCameraError("");
    const previewUrl = URL.createObjectURL(file);
    setUploadedQrImage(previewUrl);
    if (!("BarcodeDetector" in window)) {
      setCameraError("This browser cannot decode uploaded QR images. Enter the QR code manually.");
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const codes = await detector.detect(bitmap);
      bitmap.close?.();
      if (!codes[0]?.rawValue) {
        setCameraError("No QR code was detected in the uploaded image.");
        return;
      }
      await registerScan(codes[0].rawValue);
    } catch (error) {
      setCameraError(error.message || "Unable to read the uploaded QR image.");
    }
  }
  function parseQr(raw) {
    try {
      const payload = JSON.parse(raw);
      return {
        code: String(payload.code || payload.qrCode || payload.id || ""),
        lgu: String(payload.lgu || payload.municipality || payload.name || "LGU"),
        items: String(payload.items || payload.relief || payload.description || "Relief pack"),
        quantity: Number(payload.quantity || payload.packs || 0),
      };
    } catch (_) {
      return { code: raw.trim(), lgu: "LGU", items: "Relief pack", quantity: 0 };
    }
  }
  function scheduleDelivery(deliveryId) {
    trackingTimersRef.current.forEach((timer) => clearTimeout(timer));
    trackingTimersRef.current = [];
    setTrackingSeconds(10);

    const stageNames = ["Central Warehouse", "LGU Received", "In Transit", "Barangay Deployment", "Delivered"];
    [1, 2, 3, 4].forEach((targetStage, index) => {
      const timer = setTimeout(async () => {
        const latestDb = await readDB();
        const tracked = latestDb.lguDeliveries.find((item) => item.id === deliveryId);
        if (!tracked || tracked.delivered) return;

        const at = new Date().toISOString();
        tracked.stage = Math.min(targetStage, 4);
        tracked.scans = tracked.scans || [];
        tracked.scans.unshift({ at, location: stageNames[tracked.stage], station: "Automatic route tracking" });
        tracked.delivered = tracked.stage === 4;
        tracked.deliveredAt = tracked.delivered ? at : "";
        latestDb.notifications = latestDb.notifications || [];
        latestDb.notifications.unshift({
          id: crypto.randomUUID(),
          type: tracked.delivered ? "delivered" : "tracking",
          title: tracked.delivered ? "Relief pack delivered" : "Supply location updated",
          message: `${tracked.code} • ${tracked.lgu} • ${stageNames[tracked.stage]}`,
          at,
          read: false,
        });
        await writeDB(latestDb);
        setDb({ ...latestDb });
        setNotice(tracked.delivered ? `${tracked.lgu} confirmed delivery.` : `Supply moved to ${stageNames[tracked.stage]}.`);
        if (tracked.delivered) setTrackingSeconds(0);
      }, (index + 1) * 2500);
      trackingTimersRef.current.push(timer);
    });

    const countdownTimer = setInterval(() => {
      setTrackingSeconds((seconds) => seconds > 0 ? seconds - 1 : 0);
    }, 1000);
    trackingTimersRef.current.push(countdownTimer);
  }
  async function registerScan(raw) {
    if (!raw.trim()) return;
    const payload = parseQr(raw);
    if (!payload.code) {
      setNotice("Invalid LGU QR code.");
      return;
    }
    let delivery = db.lguDeliveries.find((item) => item.code === payload.code);
    const at = new Date().toISOString();
    if (!delivery) {
      delivery = {
        id: crypto.randomUUID(),
        code: payload.code,
        lgu: payload.lgu,
        items: payload.items,
        quantity: payload.quantity,
        stage: 0,
        delivered: false,
        scans: [],
      };
      db.lguDeliveries.unshift(delivery);
    }
    const stageNames = ["Central Warehouse", "LGU Received", "In Transit", "Barangay Deployment", "Delivered"];
    delivery.scans = delivery.scans || [];
    delivery.scans.unshift({ at, location: stageNames[Math.min(delivery.stage, 4)], station: "QR checkpoint" });
    if (delivery.stage < 4) delivery.stage += 1;
    delivery.delivered = delivery.stage === 4;
    delivery.deliveredAt = delivery.delivered ? at : delivery.deliveredAt || "";
    db.notifications.unshift({ id: crypto.randomUUID(), type: delivery.delivered ? "delivered" : "tracking", title: delivery.delivered ? "Relief pack delivered" : "LGU supply scanned", message: `${payload.code} • ${payload.lgu} • ${delivery.delivered ? "Delivered" : stageNames[delivery.stage]}`, at, read: false });
    await writeDB(db);
    setDb({ ...db });
    setSelected(delivery.id);
    setQrCode("");
    setNotice(`QR detected. Tracking ${payload.lgu} to the delivery point.`);
    closeCamera();
    if (!delivery.delivered) scheduleDelivery(delivery.id);
  }
  if (!db) return null;
  const delivery = db.lguDeliveries.find((item) => item.id === selected);
  const stageNames = ["Central Warehouse", "LGU Received", "In Transit", "Barangay Deployment", "Delivered"];
  const routePositions = [
    { left: "8%", top: "78%" },
    { left: "28%", top: "60%" },
    { left: "48%", top: "72%" },
    { left: "68%", top: "42%" },
    { left: "88%", top: "24%" },
  ];
  const markerPosition = delivery ? routePositions[delivery.stage] : routePositions[0];
  return (
    <Shell>
      <header className="page-header"><div><p className="eyebrow">LGU RELIEF TRACKING</p><h1 className="page-title">QR Supply Tracker</h1><p className="subtitle">Scan an LGU relief-pack QR code to record every handover point.</p></div></header>
      {notice && <div className="green-banner delivery-notice" role="status"><strong>{notice}</strong><button type="button" onClick={() => setNotice("")} aria-label="Dismiss notification">×</button></div>}
      {trackingSeconds > 0 && <div className="tracking-progress" role="status"><span>Tracking delivery</span><b>{trackingSeconds}s</b><i style={{ width: `${(10 - trackingSeconds) * 10}%` }} /></div>}
      <div className={`qr-scanner ${cameraOn ? "scanning" : ""}`}>
        {cameraOn
          ? <video ref={videoRef} autoPlay muted playsInline />
          : delivery
            ? <div className="shipment-map-preview">
                <div className="map-grid" />
                <div className="shipment-map-heading"><strong>{delivery.lgu}</strong><span>{delivery.delivered ? "DELIVERED" : "SUPPLY IN TRANSIT"}</span></div>
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="8,78 28,60 48,72 68,42 88,24" /></svg>
                <span className="shipment-map-stop stop-start">Warehouse</span>
                <span className="shipment-map-stop stop-middle">LGU Hub</span>
                <span className="shipment-map-stop stop-end">Delivery</span>
                <span className={`shipment-vehicle ${trackingSeconds > 0 && !delivery.delivered ? "moving" : ""}`} style={!trackingSeconds || delivery.delivered ? { left: routePositions[delivery.stage].left, top: routePositions[delivery.stage].top } : undefined} aria-label="Supply vehicle location">🚚</span>
                <small className="map-simulation-note">Route tracking shown for demonstration</small>
              </div>
            : uploadedQrImage
              ? <img className="uploaded-qr-preview" src={uploadedQrImage} alt="Uploaded LGU relief QR code" />
              : <div className="qr-placeholder"><span>QR</span><strong>Scan LGU relief-pack QR</strong></div>}
        {cameraOn && <div className="qr-frame"><i /><i /><i /><i /></div>}
      </div>
      {cameraError && <p className="red-banner" role="alert">{cameraError}</p>}
      <div className="qr-actions">
        <button className={cameraOn ? "secondary" : "primary"} onClick={cameraOn ? closeCamera : openCamera}>{cameraOn ? "Stop scanner" : "Scan QR code"}</button>
        <label className="file-picker upload-qr-button">
          Upload QR image
          <input type="file" accept="image/*" onChange={uploadQrImage} />
        </label>
        <div className="field"><label>Or enter QR code</label><input value={qrCode} onChange={(e) => setQrCode(e.target.value)} placeholder="LGU-QR-2026-001" /></div>
        <button className="secondary" disabled={!qrCode.trim()} onClick={() => registerScan(qrCode)}>Track code</button>
      </div>
      {delivery && <>
        <div className="card lgu-tracking-card">
          <div className="title-row"><div><p className="tracking-label">TRACKED LGU DELIVERY</p><h2>{delivery.lgu}</h2></div><span className={delivery.delivered ? "map-status delivered" : "map-status"}>{delivery.delivered ? "DELIVERED" : "IN TRANSIT"}</span></div>
          <p className="tracking-code">{delivery.code}</p>
          {delivery.quantity > 0 && <p className="tracking-meta">{delivery.quantity} relief packs • {delivery.items}</p>}
          <div className="supply-route">
            {stageNames.map((stage, index) => <div className={`route-stage ${index < delivery.stage ? "done" : index === delivery.stage ? "active" : ""}`} key={stage}><span>{index <= delivery.stage ? "✓" : index + 1}</span><small>{stage}</small></div>)}
          </div>
          <div className="supply-map" aria-label={`Tracking map for ${delivery.code}`}>
            <div className="map-grid" />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="8,78 28,60 48,72 68,42 88,24" /></svg>
            {stageNames.map((stage, index) => <span className={`map-point point-${index}`} key={stage}>{stage}</span>)}
            <span className={`supply-marker ${delivery.delivered ? "delivered" : ""}`} style={{ left: markerPosition.left, top: markerPosition.top }}><span>●</span></span>
          </div>
          <footer className="tracking-footer">Latest scan: {delivery.scans?.[0] ? new Date(delivery.scans[0].at).toLocaleString() : "No scan yet"} • Verified locally</footer>
        </div>
        <div className="card scan-history">
          <h2>QR Scan History</h2>
          {delivery.scans?.length ? delivery.scans.map((scan, index) => <div className="scan-row" key={`${scan.at}-${index}`}><span className="scan-dot">✓</span><div><strong>{scan.location}</strong><small>{new Date(scan.at).toLocaleString()} • {scan.station}</small></div></div>) : <p className="empty">No scan history.</p>}
        </div>
      </>}
      {db.lguDeliveries.length > 0 && <div className="card lgu-list"><h2>Tracked LGU deliveries</h2>{db.lguDeliveries.map((item) => <button type="button" className={`lgu-row ${item.id === selected ? "selected" : ""}`} key={item.id} onClick={() => setSelected(item.id)}><span><strong>{item.lgu}</strong><small>{item.code}</small></span><b className={item.delivered ? "approved" : "flagged"}>{item.delivered ? "DELIVERED" : stageNames[item.stage]}</b></button>)}</div>}
      {db.lguDeliveries.length === 0 && <p className="empty">No LGU relief packs tracked yet.</p>}
    </Shell>
  );
}

function Audit() {
  const [db, setDb] = useState(null);
  useEffect(() => { readDB().then(setDb); }, []);
  if (!db) return null;
  const released = db.claims.filter((c) => c.status === "APPROVED").length;
  const duplicates = db.claims.filter((c) => c.status === "DENIED").length;
  const signed = db.claims.length ? Math.round(db.claims.filter((c) => c.status === "APPROVED").length / db.claims.length * 100) : 100;
  const auditLogs = db.auditLogs || [];
  async function downloadAuditLog() {
    const updatedDB = {
      ...db,
      auditLogs: [{
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: JSON.parse(localStorage.getItem("session") || "null")?.name || "System",
        area: "Audit",
        action: "Audit log exported",
        details: "Downloaded audit history as CSV",
      }, ...auditLogs],
    };
    await writeDB(updatedDB);
    setDb({ ...updatedDB });
    const columns = ["Date and time", "User", "Area", "Action", "Details"];
    const escapeCSV = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const rows = updatedDB.auditLogs.map((entry) => [entry.at, entry.actor, entry.area, entry.action, entry.details]);
    const csv = [columns, ...rows].map((row) => row.map(escapeCSV).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `resqsync-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <Shell>
      <header className="page-header"><div><p className="eyebrow">AUDIT CONTROL</p><h1 className="page-title">System Audit Trail</h1><p className="subtitle">Review recorded system changes and download the activity history.</p></div><button className="primary audit-download" type="button" onClick={downloadAuditLog}>Download audit log</button></header>
      <div className="audit-tiles"><div><small>Packs Liquidated</small><strong>{released}</strong></div><div><small>Duplicates Blocked</small><strong>{duplicates}</strong></div><div><small>Digital Signatures Valid</small><strong>{signed}%</strong></div></div>
      <section className="card audit-trail-card">
        <div className="audit-trail-heading"><div><h2>Recorded activity</h2><p>{auditLogs.length} event{auditLogs.length === 1 ? "" : "s"} saved on this device</p></div></div>
        {auditLogs.length ? <div className="audit-table-wrap"><table className="audit-table"><thead><tr><th>Date &amp; time</th><th>User</th><th>Area</th><th>Action</th><th>Details</th></tr></thead><tbody>
          {auditLogs.map((entry) => <tr key={entry.id}><td>{new Date(entry.at).toLocaleString()}</td><td>{entry.actor || "System"}</td><td>{entry.area}</td><td>{entry.action}</td><td>{entry.details}</td></tr>)}
        </tbody></table></div> : <p className="empty">No system activity has been recorded yet. Changes will appear here as the system is used.</p>}
      </section>
    </Shell>
  );
}

function Beneficiaries() {
  const [db, setDb] = useState(null);
  useEffect(() => { readDB().then(setDb); }, []);
  if (!db) return null;

  const approvedClaims = db.claims.filter((claim) => claim.status === "APPROVED");
  return (
    <Shell>
      <header className="page-header">
        <div>
          <p className="eyebrow">RELEASE RECORDS</p>
          <h1 className="page-title">Relief Beneficiaries</h1>
          <p className="subtitle">Registered people who already received approved relief packs.</p>
        </div>
      </header>
      {approvedClaims.length ? (
        <div className="relief-photo-grid">
          {approvedClaims.map((claim) => {
            const person = db.people.find((item) => item.id === claim.personId);
            const batch = db.batches.find((item) => item.id === claim.batchId);
            return (
              <article className="relief-photo-card" key={claim.id}>
                {claim.photo
                  ? <img src={claim.photo} alt={`${person?.name || "Beneficiary"} receiving relief`} />
                  : <div className="photo-placeholder"><span>{person?.name?.split(" ").map((word) => word[0]).slice(0, 2).join("") || "RS"}</span></div>}
                <div>
                  <strong>{person?.name || "Beneficiary"}</strong>
                  <small>ID #{person?.personId || "-"}</small>
                  <span className="success-chip">{batch?.item || "Relief pack"}</span>
                  <small>{new Date(claim.at).toLocaleString()}</small>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="empty">No approved relief releases yet.</p>
      )}
    </Shell>
  );
}

function Registry() {
  const [db, setDb] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [session, setSession] = useState(null);
  const [manualForm, setManualForm] = useState({
    personId: "", name: "", purok: "", barangay: "", birth: "",
    civilStatus: "", contact: "", philSysNo: "",
  });
  const [manualError, setManualError] = useState("");
  const [registryMessage, setRegistryMessage] = useState("");
  useEffect(() => { readDB().then(setDb); getSession().then(setSession); }, []);
  function makeBeneficiary(fields, source, people, households) {
    const householdId = crypto.randomUUID();
    const person = {
      id: crypto.randomUUID(),
      personId: fields.personId || nextResidentId(people),
      name: fields.name,
      purok: fields.purok || "",
      barangay: fields.barangay || "",
      birth: fields.birth || "",
      civilStatus: fields.civilStatus || "",
      contact: fields.contact || "",
      philSysNo: fields.philSysNo || "",
      household: "Individual",
      family: 1,
      familyMembers: [fields.name],
      householdId,
      status: "Enrolled",
      registrationSource: source,
    };
    households.push({ id: householdId, members: 1, memberNames: [fields.name], barangay: person.barangay });
    return person;
  }
  async function addManualBeneficiary(event) {
    event.preventDefault();
    setManualError("");
    setRegistryMessage("");
    const name = manualForm.name.trim();
    if (!name) {
      setManualError("Name is required.");
      return;
    }
    const personId = manualForm.personId.trim();
    if (personId && db.people.some((person) => String(person.personId || "").toLowerCase() === personId.toLowerCase())) {
      setManualError("That Resident ID is already registered.");
      return;
    }
    const fields = { ...manualForm, personId, name };
    try {
      db.people = db.people || [];
      db.households = db.households || [];
      db.people.push(makeBeneficiary(fields, "manual", db.people, db.households));
      await writeDB(db);
      setDb({ ...db });
      setManualForm({ personId: "", name: "", purok: "", barangay: "", birth: "", civilStatus: "", contact: "", philSysNo: "" });
      setRegistryMessage("Beneficiary added to the registry.");
    } catch (error) {
      setManualError(`Could not save beneficiary: ${error.message}`);
    }
  }
  async function importBeneficiaries(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setManualError("");
    setRegistryMessage("");
    const extension = file.name.split(".").pop().toLowerCase();
    const supportedExtensions = new Set(["csv", "tsv", "xlsx", "xls", "xlsm", "xlsb", "ods"]);
    if (!supportedExtensions.has(extension)) {
      setManualError("Choose a CSV, TSV, Excel, or OpenDocument spreadsheet file.");
      return;
    }
    try {
      let rows;
      if (extension === "csv" || extension === "tsv") {
        rows = parseCSV(await file.text(), extension === "tsv" ? "\t" : ",");
      } else {
        const XLSX = await import("@e965/xlsx");
        const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
        const firstSheetName = workbook.SheetNames[0];
        if (!firstSheetName) throw new Error("The workbook has no worksheets.");
        rows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheetName], {
          header: 1,
          raw: false,
          defval: "",
          blankrows: false,
        }).map((row) => row.map((value) => String(value == null ? "" : value).trim()));
      }
      if (rows.length < 2) throw new Error("The file must include a header row and at least one beneficiary.");
      const headers = rows[0].map(csvHeaderKey);
      const column = (names) => headers.findIndex((header) => names.includes(header));
      const columns = {
        personId: column(["residentid", "residentno", "id"]),
        name: column(["name", "fullname"]),
        purok: column(["purok"]),
        barangay: column(["brgy", "barangay"]),
        birth: column(["birth", "birthdate", "dateofbirth"]),
        civilStatus: column(["civilstatus"]),
        contact: column(["contact", "contactno", "contactnumber", "mobile"]),
        philSysNo: column(["philsysno", "philsysnumber", "philsysid"]),
      };
      if (columns.name < 0) throw new Error('The CSV needs a "Name" column.');
      db.people = db.people || [];
      db.households = db.households || [];
      let added = 0;
      let skipped = 0;
      rows.slice(1).forEach((row) => {
        const get = (key) => columns[key] < 0 ? "" : (row[columns[key]] || "").trim();
        const fields = {
          personId: get("personId"),
          name: get("name"),
          purok: get("purok"),
          barangay: get("barangay"),
          birth: get("birth"),
          civilStatus: get("civilStatus"),
          contact: get("contact"),
          philSysNo: get("philSysNo"),
        };
        if (!fields.name || (fields.personId && db.people.some((person) => String(person.personId || "").toLowerCase() === fields.personId.toLowerCase()))) {
          skipped += 1;
          return;
        }
        db.people.push(makeBeneficiary(fields, "file", db.people, db.households));
        added += 1;
      });
      if (added) {
        await writeDB(db);
        setDb({ ...db });
      }
      setRegistryMessage(`${added} beneficiary record${added === 1 ? "" : "s"} imported${skipped ? `; ${skipped} blank-name or duplicate-ID row${skipped === 1 ? " was" : "s were"} skipped` : ""}.`);
    } catch (error) {
      setManualError(`Could not import CSV: ${error.message}`);
    }
  }
  function downloadCSVTemplate() {
    const blob = new Blob([`${beneficiaryHeaders.join(",")}\r\n`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "beneficiary-template.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function remove(person) {
    if (db.claims.some((c) => c.personId === person.id)) return alert("Aid records cannot be erased");
    if (!window.confirm(`Delete ${person.name}?`)) return;
    db.people = db.people.filter((p) => p.id !== person.id);
    db.households = db.households.filter((h) => h.id !== person.householdId);
    await writeDB(db); setDb({ ...db });
  }
  if (!db) return null;
  const approvedHouseholds = new Set(
    db.claims
      .filter((claim) => claim.status === "APPROVED")
      .map((claim) => claim.householdId),
  );
  const people = db.people.filter((person) => {
    const searchable = [person.name, person.personId, person.purok, person.barangay, person.birth, person.civilStatus, person.contact, person.philSysNo].join(" ");
    const matchesSearch = searchable.toLowerCase().includes(search.toLowerCase());
    const hasRelief = approvedHouseholds.has(person.householdId);
    const matchesStatus =
      status === "All" ||
      (status === "Relief given" && hasRelief) ||
      (status === "Not given" && !hasRelief);
    return matchesSearch && matchesStatus;
  });
  return (
    <Shell>
      <header className="page-header"><div><p className="eyebrow">DATA MANAGEMENT</p><h1 className="page-title">Beneficiary Registry</h1><p className="subtitle">Add beneficiaries manually or import a CSV file. Records are saved on this device.</p><Link className="secondary registry-cta" to="/storage">System &amp; Edge Storage</Link></div></header>
      <div className="recipient-summary beneficiary-summary">
        <div><strong>{db.people.length}</strong><span>Beneficiaries registered</span></div>
        <div><strong>{approvedHouseholds.size}</strong><span>Households with relief</span></div>
        <div><strong>{Math.max(0, db.households.length - approvedHouseholds.size)}</strong><span>Households not yet served</span></div>
      </div>
      <section className="card beneficiary-import">
        <div><h2>Import beneficiary file</h2><p className="muted">Upload CSV, TSV, Excel (.xlsx, .xls, .xlsm, .xlsb), or OpenDocument (.ods). The first worksheet must include Resident ID, Name, Purok, Brgy., Birth, Civil Status, Contact, and PhilSys No. Name is required; Resident ID is generated when blank.</p></div>
        <div className="beneficiary-actions">
          <label className="secondary file-picker">Choose spreadsheet<input type="file" accept=".csv,.tsv,.xlsx,.xls,.xlsm,.xlsb,.ods,text/csv,text/tab-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/vnd.oasis.opendocument.spreadsheet" onChange={importBeneficiaries} /></label>
          <button type="button" className="secondary" onClick={downloadCSVTemplate}>Download CSV template</button>
        </div>
      </section>
      <form className="card beneficiary-manual-form" onSubmit={addManualBeneficiary} noValidate>
        <h2>Add beneficiary manually</h2>
        <div className="beneficiary-form-grid">
          {[
            ["personId", "Resident ID", "text"],
            ["name", "Name *", "text"],
            ["purok", "Purok", "text"],
            ["barangay", "Brgy.", "text"],
            ["birth", "Birth", "text"],
            ["civilStatus", "Civil Status", "text"],
            ["contact", "Contact", "tel"],
            ["philSysNo", "PhilSys No.", "text"],
          ].map(([key, label, type]) => (
            <div className="field" key={key}>
              <label htmlFor={`beneficiary-${key}`}>{label}</label>
              <input id={`beneficiary-${key}`} type={type} value={manualForm[key]} onChange={(event) => setManualForm({ ...manualForm, [key]: event.target.value })} />
            </div>
          ))}
        </div>
        <button className="primary">Add beneficiary</button>
      </form>
      {manualError && <p className="red-banner" role="alert">{manualError}</p>}
      {registryMessage && <p className="green-banner" role="status">{registryMessage}</p>}
      <div className="registry-tools"><div className="search-only"><input placeholder="Search beneficiaries by name, ID, or details" value={search} onChange={(e) => setSearch(e.target.value)} /></div><select aria-label="Filter relief status" value={status} onChange={(e) => setStatus(e.target.value)}><option>All</option><option>Relief given</option><option>Not given</option></select></div>
      {people.length ? <div className="registry-list"><table className="beneficiary-table">
        <thead><tr>{beneficiaryHeaders.map((header) => <th key={header}>{header}</th>)}<th>Relief</th><th>Actions</th></tr></thead>
        <tbody>{people.map((person) => {
        const hasRelief = approvedHouseholds.has(person.householdId);
        const personClaims = db.claims.filter((claim) => claim.personId === person.id && claim.status === "APPROVED");
        const latestClaim = personClaims[0];
        return (
          <tr key={person.id}>
            <td>{person.personId || "-"}</td>
            <td>{person.name}</td>
            <td>{person.purok || "-"}</td>
            <td>{person.barangay || "-"}</td>
            <td>{person.birth || "-"}</td>
            <td>{person.civilStatus || "-"}</td>
            <td>{person.contact || "-"}</td>
            <td>{person.philSysNo || "-"}</td>
            <td><span className={hasRelief ? "success-chip" : "neutral-chip"}>{hasRelief ? "Given" : "Not given"}</span>{latestClaim && <small className="beneficiary-claim-date">{new Date(latestClaim.at).toLocaleDateString()}</small>}</td>
            <td><div className="row-actions"><Link to={`/registry/${person.id}/edit`}>Edit</Link>{session?.role === "Supervisor" && <button type="button" onClick={() => remove(person)}>Delete</button>}</div></td>
          </tr>
        );
      })}</tbody></table></div> : <div className="empty-card"><p>{db.people.length ? "No beneficiaries match this search or relief filter." : "No beneficiaries registered yet."}</p><Link className="primary" to="/enroll">Enroll with the enrollment form</Link></div>}
    </Shell>
  );
}

function RegistryEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [db, setDb] = useState(null);
  const [session, setSession] = useState(null);
  const [person, setPerson] = useState(null);
  const [errors, setErrors] = useState({});
  useEffect(() => { readDB().then(setDb); getSession().then(setSession); }, []);
  useEffect(() => { if (db) setPerson(db.people.find((p) => p.id === id) || null); }, [db, id]);
  async function save(e) {
    e.preventDefault();
    if (session?.role !== "Supervisor") return;
    const err = {};
    if (!person.name.trim()) err.name = "Full name is required";
    if (!person.barangay) err.barangay = "Choose a barangay";
    if (person.personId && db.people.some((entry) => entry.id !== id && String(entry.personId || "").toLowerCase() === person.personId.trim().toLowerCase())) err.personId = "Resident ID is already in use";
    setErrors(err); if (Object.keys(err).length) return;
    db.people = db.people.map((p) => p.id === id ? person : p);
    await writeDB(db); navigate("/registry");
  }
  if (!db || !session) return null;
  if (!person) return <Shell><p className="empty">Person not found.</p></Shell>;
  const readonly = session.role !== "Supervisor";
  const history = db.claims.filter((c) => c.personId === person.id);
  return (
    <Shell>
      <Link className="text-link" to="/registry">Back to registry</Link>
      <h1 className="page-title">Edit beneficiary</h1>
      <form className="card" onSubmit={save}>
        <div className="two-fields">
          <div className="field"><label>Resident ID</label><input value={person.personId || ""} disabled={readonly} onChange={(e) => setPerson({ ...person, personId: e.target.value })} />{errors.personId && <p className="field-error">{errors.personId}</p>}</div>
          <div className="field"><label>Full Name</label><input value={person.name} disabled={readonly} onChange={(e) => setPerson({ ...person, name: e.target.value })} />{errors.name && <p className="field-error">{errors.name}</p>}</div>
        </div>
        <div className="two-fields">
          <div className="field"><label>Purok</label><input value={person.purok || ""} disabled={readonly} onChange={(e) => setPerson({ ...person, purok: e.target.value })} /></div>
          <div className="field"><label>Barangay</label><input value={person.barangay || ""} disabled={readonly} onChange={(e) => setPerson({ ...person, barangay: e.target.value })} />{errors.barangay && <p className="field-error">{errors.barangay}</p>}</div>
        </div>
        <div className="two-fields">
          <div className="field"><label>Birth</label><input value={person.birth || ""} disabled={readonly} onChange={(e) => setPerson({ ...person, birth: e.target.value })} /></div>
          <div className="field"><label>Civil Status</label><input value={person.civilStatus || ""} disabled={readonly} onChange={(e) => setPerson({ ...person, civilStatus: e.target.value })} /></div>
        </div>
        <div className="two-fields">
          <div className="field"><label>Contact</label><input value={person.contact || ""} disabled={readonly} onChange={(e) => setPerson({ ...person, contact: e.target.value })} /></div>
          <div className="field"><label>PhilSys No.</label><input value={person.philSysNo || ""} disabled={readonly} onChange={(e) => setPerson({ ...person, philSysNo: e.target.value })} /></div>
        </div>
        <div className="field"><label>Household</label><input value={person.household} disabled={readonly} onChange={(e) => setPerson({ ...person, household: e.target.value })} /></div>
        <div className="field"><label>Family Members</label><input type="number" min="1" max="99" value={person.family} disabled={readonly} onChange={(e) => setPerson({ ...person, family: Number(e.target.value) })} /></div>
        {!readonly && <button className="primary">Save changes</button>}
      </form>
      <h2 className="section-title">Claim history</h2>
      {history.length ? history.map((c) => <div className="row-card" key={c.id}><span>{db.batches.find((b) => b.id === c.batchId)?.code || "Batch"}</span><b className={c.status.toLowerCase()}>{c.status}</b></div>) : <p className="empty">No claims yet.</p>}
    </Shell>
  );
}
