import { useState } from "react";
import { Link } from "react-router-dom";
import api, { tokens } from "../api/api";
import { useAuth } from "../auth/useAuth";
import { errMsg } from "../utils/apiError";
import { initials } from "../utils/user";
import "../planner/Planner.css";
import "./Account.css";

const fmt = (d) =>
  d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "-";

const Account = () => {
  const { user, setUser, logout } = useAuth();
  const [profile, setProfile] = useState({ first_name: user.first_name, last_name: user.last_name, email: user.email });
  const [pmsg, setPmsg] = useState({ ok: "", err: "" });
  const [pw, setPw] = useState({ old_password: "", new_password: "", confirm: "" });
  const [wmsg, setWmsg] = useState({ ok: "", err: "" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState("");

  const saveProfile = async (e) => {
    e.preventDefault();
    setPmsg({ ok: "", err: "" });
    setBusy("profile");
    try {
      const res = await api.patch("auth/me/", profile);
      setUser(res.data);
      setPmsg({ ok: "Profile saved.", err: "" });
    } catch (err) {
      setPmsg({ ok: "", err: errMsg(err) });
    } finally {
      setBusy("");
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setWmsg({ ok: "", err: "" });
    if (pw.new_password !== pw.confirm) return setWmsg({ ok: "", err: "The new passwords don't match." });
    setBusy("pw");
    try {
      const res = await api.post("auth/change-password/", { old_password: pw.old_password, new_password: pw.new_password });
      tokens.set(res.data.access, res.data.refresh);
      setPw({ old_password: "", new_password: "", confirm: "" });
      setWmsg({ ok: "Password changed.", err: "" });
    } catch (err) {
      setWmsg({ ok: "", err: errMsg(err) });
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="pl-page">
      <div className="acct-head">
        <div className="acct-avatar">{initials(user)}</div>
        <div>
          <h1>{user.first_name ? `${user.first_name} ${user.last_name}`.trim() : user.username}</h1>
          <p className="pl-sub">@{user.username} · member since {fmt(user.date_joined).split(",")[0]}</p>
        </div>
      </div>

      <div className="pl-list" style={{ alignItems: "flex-start" }}>
        <form className="pl-form" onSubmit={saveProfile} style={{ width: 400 }}>
          <h3>Profile</h3>
          <label>Username <small>can't be changed</small><input value={user.username} disabled /></label>
          <label>First name<input value={profile.first_name} maxLength={150} onChange={(e) => setProfile({ ...profile, first_name: e.target.value })} /></label>
          <label>Last name<input value={profile.last_name} maxLength={150} onChange={(e) => setProfile({ ...profile, last_name: e.target.value })} /></label>
          <label>Email<input type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} required /></label>
          {pmsg.err && <div className="pl-error">{pmsg.err}</div>}
          {pmsg.ok && <div className="pl-pos">{pmsg.ok}</div>}
          <button className="pl-btn green" style={{ alignSelf: "flex-start" }} disabled={busy === "profile"}>Save profile</button>
        </form>

        <form className="pl-form" onSubmit={changePassword} style={{ width: 400 }}>
          <h3>Change password</h3>
          <label>Current password<input type={show ? "text" : "password"} autoComplete="current-password" value={pw.old_password} onChange={(e) => setPw({ ...pw, old_password: e.target.value })} required /></label>
          <label>New password <small>8+ characters, not common or all numbers</small><input type={show ? "text" : "password"} autoComplete="new-password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} required /></label>
          <label>Confirm new password<input type={show ? "text" : "password"} autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required /></label>
          <label className="row"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show passwords</label>
          {wmsg.err && <div className="pl-error">{wmsg.err}</div>}
          {wmsg.ok && <div className="pl-pos">{wmsg.ok}</div>}
          <button className="pl-btn green" style={{ alignSelf: "flex-start" }} disabled={busy === "pw"}>Change password</button>
        </form>

        <div className="pl-card" style={{ width: 400 }}>
          <h3>Session &amp; data</h3>
          <small>Last sign-in: {fmt(user.last_login)}</small>
          <small>You stay signed in on this browser for up to 7 days of inactivity.</small>
          <div className="pl-actions">
            <button className="pl-btn light" onClick={logout}>Sign out</button>
            <Link to="/reports" className="pl-btn light" style={{ textDecoration: "none" }}>Export / backup my data</Link>
          </div>
          <small className="pl-note">
            Everyone with an account on this app sees the same financial data. Create accounts only for people you trust.
          </small>
        </div>
      </div>
    </div>
  );
};

export default Account;
