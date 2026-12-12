import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { FaPiggyBank } from "react-icons/fa";
import { useAuth } from "./useAuth";
import { errMsg } from "../utils/apiError";
import "./Auth.css";

const Login = () => {
  const { user, login } = useAuth();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={location.state?.from || "/dashboard"} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      const s = err.response?.status;
      setError(
        s === 401 ? "Wrong username/email or password."
        : s === 429 ? "Too many attempts. Wait a minute and try again."
        : !err.response ? "Can't reach the server. Is the backend running?"
        : errMsg(err, "Could not sign in.")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand"><FaPiggyBank /><div><b>SmartFinance</b><small>Personal Finance</small></div></div>
        <h1>Welcome back</h1>
        <p className="auth-sub">Sign in to see your money.</p>
        <form className="auth-form" onSubmit={submit}>
          <label>Username or email
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus required />
          </label>
          <label>Password
            <span className="auth-pass">
              <input type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
              <button type="button" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>
            </span>
          </label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="auth-submit" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
        </form>
        <div className="auth-switch">New here? <Link to="/register">Create an account</Link></div>
      </div>
    </div>
  );
};

export default Login;
