import { useState, useEffect } from "react";
import api from "../api/api";
import { formatINR } from "../utils/currency";
import { errMsg } from "../utils/apiError";
import "./Planner.css";

const TYPES = ["Life", "Term", "Health", "Vehicle", "Home", "Travel", "Other"];
const FREQ = [["monthly", "Monthly"], ["quarterly", "Quarterly"], ["half-yearly", "Half-yearly"], ["yearly", "Yearly"]];
const EMPTY = { name: "", policy_type: "Health", insurer: "", holder: "", cover_amount: "", premium_amount: "", frequency: "yearly", first_due_date: "", end_date: "" };
const fmt = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const monthName = (m) => new Date(`${m}-01`).toLocaleDateString("en-IN", { month: "long" });

const Insurance = () => {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);
  const [filter, setFilter] = useState("Active");

  const load = async () => {
    try {
      setItems((await api.get("planner/insurance/")).data);
    } catch (err) {
      console.error(err);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const close = () => { setShow(false); setEditId(null); setForm(EMPTY); setError(""); };

  const save = async (e) => {
    e.preventDefault();
    const body = {
      ...form, premium_amount: Number(form.premium_amount),
      cover_amount: form.cover_amount === "" ? null : Number(form.cover_amount),
      end_date: form.end_date || null,
    };
    try {
      if (editId) await api.patch(`planner/insurance/${editId}/`, body);
      else await api.post("planner/insurance/", body);
      close();
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const edit = (p) => {
    setEditId(p.id);
    setForm({ name: p.name, policy_type: p.policy_type, insurer: p.insurer, holder: p.holder,
      cover_amount: p.cover_amount ?? "", premium_amount: p.premium_amount, frequency: p.frequency,
      first_due_date: p.first_due_date, end_date: p.end_date || "" });
    setShow(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const act = async (p, what, body = {}) => {
    try {
      await api.post(`planner/insurance/${p.id}/${what}/`, body);
      load();
    } catch (err) {
      alert(errMsg(err));
    }
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete ${p.name} and its payment history?`)) return;
    await api.delete(`planner/insurance/${p.id}/`);
    load();
  };

  const active = items.filter((i) => i.status === "Active");
  const yearly = active.reduce((t, i) => t + Number(i.yearly_premium), 0);
  const cover = active.reduce((t, i) => t + Number(i.cover_amount || 0), 0);
  const shown = filter === "All" ? items : items.filter((i) => i.status === filter);

  return (
    <div className="pl-page">
      <h1>Insurance</h1>
      <p className="pl-sub">Life, health, term, vehicle and other policies with their premium dates. Don't enter policy numbers - this app has no login yet.</p>

      <div className="pl-summary">
        <div><span>Active policies</span><b>{active.length}</b></div>
        <div><span>Premiums per year</span><b>{formatINR(yearly)}</b></div>
        <div><span>Total cover</span><b>{formatINR(cover)}</b></div>
      </div>

      <div className="pl-toolbar">
        <button className="pl-btn" onClick={() => (show ? close() : setShow(true))}>{show ? "Cancel" : "+ Add policy"}</button>
        <div className="pl-tabs" style={{ margin: 0 }}>
          {["Active", "Expired", "Cancelled", "All"].map((f) => (
            <button key={f} className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>{f}</button>
          ))}
        </div>
      </div>

      {show && (
        <form className="pl-form" onSubmit={save}>
          <h3>{editId ? "Edit policy" : "New policy"}</h3>
          <div className="pl-grid">
            <label>Policy name *<input name="name" value={form.name} onChange={set} placeholder="e.g. Star Health Family Floater" required /></label>
            <label>Type<select name="policy_type" value={form.policy_type} onChange={set}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
            <label>Insurer<input name="insurer" value={form.insurer} onChange={set} /></label>
            <label>Who is covered<input name="holder" value={form.holder} onChange={set} placeholder="e.g. Self, family" /></label>
            <label>Cover amount (₹)<input type="number" min="1" name="cover_amount" value={form.cover_amount} onChange={set} /></label>
            <label>Premium (₹) *<input type="number" min="1" step="0.01" name="premium_amount" value={form.premium_amount} onChange={set} required /></label>
            <label>Premium paid<select name="frequency" value={form.frequency} onChange={set}>{FREQ.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label>A premium due date * <small>later ones follow the frequency</small><input type="date" name="first_due_date" value={form.first_due_date} onChange={set} required /></label>
            <label>Policy ends on<input type="date" name="end_date" value={form.end_date} onChange={set} /></label>
          </div>
          {error && <div className="pl-error">{error}</div>}
          <button className="pl-btn green" style={{ alignSelf: "flex-start" }}>{editId ? "Save changes" : "Add policy"}</button>
        </form>
      )}

      {shown.length === 0 && <p className="pl-empty">Nothing here.</p>}
      <div className="pl-list">
        {shown.map((p) => {
          const due = p.payment_schedule[0];
          return (
            <div className="pl-card" key={p.id}>
              <h3>{p.name}</h3>
              <small>{p.policy_type}{p.insurer && ` · ${p.insurer}`}{p.holder && ` · ${p.holder}`}</small>
              <div><span className="pl-big">{formatINR(p.premium_amount)}</span> <small>{p.frequency}</small></div>
              {p.cover_amount && <small>Cover: <b>{formatINR(p.cover_amount)}</b></small>}
              <span className={`pl-badge ${p.status === "Active" ? "" : "grey"}`}>{p.status}</span>
              {p.end_date && p.status === "Active" && (
                <span className={`pl-badge ${p.days_to_end <= 30 ? "warn" : "grey"}`}>
                  Ends {fmt(p.end_date)} ({p.days_to_end} days)
                </span>
              )}
              {due && (
                <div>
                  <small>{monthName(due.month)} premium due {fmt(due.due_date)}: <b>{formatINR(due.amount)}</b></small>
                  <div className="pl-actions">
                    {due.paid ? (
                      <>
                        <span className="pl-badge">Paid</span>
                        <button className="pl-btn light" onClick={() => act(p, "undo-payment", { month: due.month })}>Undo</button>
                      </>
                    ) : (
                      <button className="pl-btn green" onClick={() => act(p, "mark-paid", { month: due.month })}>Mark paid</button>
                    )}
                  </div>
                </div>
              )}
              {p.payments.length > 0 && (
                <div className="pl-history">
                  <button className="pl-link" onClick={() => setOpen(open === p.id ? null : p.id)}>{open === p.id ? "Hide" : "Show"} payment history ({p.payments.length})</button>
                  {open === p.id && <ul>{p.payments.map((x) => <li key={x.id}><span>{fmt(x.due_date)}</span><b>{formatINR(x.amount)}</b></li>)}</ul>}
                </div>
              )}
              <div className="pl-actions">
                <button className="pl-btn light" onClick={() => edit(p)}>Edit</button>
                {p.status === "Cancelled"
                  ? <button className="pl-btn light" onClick={() => act(p, "reactivate")}>Reactivate</button>
                  : p.status === "Active" && <button className="pl-btn light" onClick={() => act(p, "cancel")}>Cancel policy</button>}
                <button className="pl-btn light danger" onClick={() => remove(p)}>Delete</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Insurance;
