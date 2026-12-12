import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { FaPiggyBank } from "react-icons/fa";
import { useAuth } from "./useAuth";
import { errMsg } from "../utils/apiError";
import "./Auth.css";

const Register = () => {
  const { user, register } = useAuth();
  const [form, setForm] = useState({ first_name: "", username: "", email: "", password: "", confirm: "" });
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm) return setError("The two passwords don't match.");
    setBusy(true);
    try {
      await register({ first_name: form.first_name.trim(), username: form.username.trim(), email: form.email.trim(), password: form.password });
    } catch (err) {
      setError(
        err.response?.status === 429 ? "Too many sign-ups. Try again later."
        : !err.response ? "Can't reach the server. Is the backend running?"
        : errMsg(err, "Could not create the account.")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand"><FaPiggyBank /><div><b>SmartFinance</b><small>Personal Finance</small></div></div>
        <h1>Create your account</h1>
        <p className="auth-sub">It takes a minute.</p>
        <form className="auth-form" onSubmit={submit}>
          <label>Your name
            <input name="first_name" value={form.first_name} onChange={set} autoComplete="given-name" autoFocus />
          </label>
          <label>Username
            <input name="username" value={form.username} onChange={set} autoComplete="username" required />
            <span className="auth-hint">3-30 letters, numbers, dots, dashes or underscores</span>
          </label>
          <label>Email
            <input type="email" name="email" value={form.email} onChange={set} autoComplete="email" required />
          </label>
          <label>Password
            <span className="auth-pass">
              <input type={show ? "text" : "password"} name="password" value={form.password} onChange={set} autoComplete="new-password" required />
              <button type="button" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>
            </span>
            <span className="auth-hint">At least 8 characters, not a common password or all numbers</span>
          </label>
          <label>Confirm password
            <input type={show ? "text" : "password"} name="confirm" value={form.confirm} onChange={set} autoComplete="new-password" required />
          </label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="auth-submit" disabled={busy}>{busy ? "Creating..." : "Create account"}</button>
        </form>
        <div className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></div>
      </div>
    </div>
  );
};

export default Register;
