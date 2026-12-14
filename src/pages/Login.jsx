import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { readDB, hashPassword, saveSession } from "../db";

export default function Login() {
  const navigate = useNavigate();
  const remembered = localStorage.getItem("rememberedEmail") || "";
  const [email, setEmail] = useState(remembered);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(Boolean(remembered));
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [failed, setFailed] = useState("");

  async function submit(e) {
    e.preventDefault();
    const err = {};
    if (!email.trim()) err.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) err.email = "Enter a valid email";
    if (!password) err.password = "Password is required";
    setErrors(err);
    setFailed("");
    if (Object.keys(err).length) return;
    setBusy(true);
    const db = await readDB();
    const hash = await hashPassword(password);
    const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.passwordHash === hash);
    setBusy(false);
    if (!user) return setFailed("Wrong email or password");
    remember ? localStorage.setItem("rememberedEmail", email.trim()) : localStorage.removeItem("rememberedEmail");
    await saveSession({ id: user.id, name: user.name, email: user.email, role: user.role });
    navigate("/storage");
  }

  return (
    <main className="login-page">
      <section className="brand-panel">
        <div className="brand-copy">
          <div className="auth-logo"><span className="logo-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3zm-3 9l2 2 4-5" /></svg></span><strong>ResQSync</strong></div>
          <h1>Fair aid for every household, even when the grid is down.</h1>
          <p className="tagline">Offline-first. Verified on-device. Audit-ready.</p>
          <div className="feature-list">
            <div><span className="feature-icon"><svg viewBox="0 0 24 24"><path d="M5 12h14M12 5v14" /></svg></span><div><strong>Works with no internet</strong><small>Continue relief operations offline</small></div></div>
            <div><span className="feature-icon"><svg viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3zm-3 9l2 2 4-5" /></svg></span><div><strong>Blocks duplicate claims</strong><small>Household-level verification</small></div></div>
            <div><span className="feature-icon"><svg viewBox="0 0 24 24"><path d="M6 3h12v18H6zm3 4h6M9 11h6M9 15h6" /></svg></span><div><strong>Audit-ready reports</strong><small>Clear, verifiable handover trails</small></div></div>
          </div>
          <div className="offline-pill"><span />OFFLINE-FIRST · LOCAL DB ACTIVE <small>(simulated)</small></div>
        </div>
      </section>
      <section className="form-panel">
        <form className="login-form" onSubmit={submit} noValidate>
          <h2>Welcome back</h2>
          <p className="auth-subtitle">Sign in to continue to your relief desk.</p>
          <div className="field">
            <label>Email</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" />
            {errors.email && <p className="field-error"><span className="error-icon">!</span>{errors.email}</p>}
          </div>
          <div className="field">
            <label>Password</label>
            <div className="password-input">
              <input value={password} onChange={(e) => setPassword(e.target.value)} type={show ? "text" : "password"} />
              <button type="button" className="show-password" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>
            </div>
            {errors.password && <p className="field-error"><span className="error-icon">!</span>{errors.password}</p>}
          </div>
          <label className="check-row"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember my email</label>
          {failed && <p className="login-error" role="alert">{failed}</p>}
          <button className="primary" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
          <Link className="register-link" to="/register">No account? Register</Link>
        </form>
      </section>
    </main>
  );
}
