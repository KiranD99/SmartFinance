import { useState, useEffect } from "react";
import api from "../api/api";
import { formatINR } from "../utils/currency";
import { errMsg } from "../utils/apiError";
import "./Planner.css";

const TYPES = [["Salary", "Salary"], ["Freelance", "Freelance"], ["Business", "Business"], ["Rent", "Rent received"], ["Interest", "Interest / dividends"], ["Other", "Other"]];
const EMPTY = { name: "", source_type: "Salary", amount: "", frequency: "monthly", pay_day: "", active: true };
const fmt = (d) => new Date(d).toLocaleDateString("en-IN", { month: "short", year: "numeric" });

const Income = () => {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);

  const load = async () => {
    try {
      const [a, b] = await Promise.all([api.get("planner/income-sources/"), api.get("planner/income-sources/summary/")]);
      setItems(a.data);
      setSummary(b.data);
    } catch (err) {
      console.error(err);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const close = () => { setShow(false); setEditId(null); setForm(EMPTY); setError(""); };

  const save = async (e) => {
    e.preventDefault();
    const body = { ...form, amount: Number(form.amount), pay_day: form.pay_day === "" ? null : Number(form.pay_day) };
    try {
      if (editId) await api.patch(`planner/income-sources/${editId}/`, body);
      else await api.post("planner/income-sources/", body);
      close();
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const edit = (s) => {
    setEditId(s.id);
    setForm({ name: s.name, source_type: s.source_type, amount: s.amount, frequency: s.frequency, pay_day: s.pay_day ?? "", active: s.active });
    setShow(true);
  };

  const act = async (s, what) => {
    try {
      await api.post(`planner/income-sources/${s.id}/${what}/`, {});
      load();
    } catch (err) {
      alert(errMsg(err));
    }
  };

  const remove = async (s) => {
    if (!window.confirm(`Delete ${s.name}? Income already added to Transactions stays.`)) return;
    await api.delete(`planner/income-sources/${s.id}/`);
    load();
  };

  return (
    <div className="pl-page">
      <h1>Income Sources</h1>
      <p className="pl-sub">Where your money comes from. "Mark received" adds the income to Transactions for you.</p>

      {summary && (
        <div className="pl-summary">
          <div><span>Expected every month</span><b>{formatINR(summary.expected_monthly)}</b><small>yearly sources counted as 1/12</small></div>
          <div><span>Received this month</span><b>{formatINR(summary.received_this_month)}</b></div>
        </div>
      )}

      <div className="pl-toolbar"><button className="pl-btn" onClick={() => (show ? close() : setShow(true))}>{show ? "Cancel" : "+ Add income source"}</button></div>

      {show && (
        <form className="pl-form" onSubmit={save}>
          <h3>{editId ? "Edit source" : "New income source"}</h3>
          <div className="pl-grid">
            <label>Name *<input name="name" value={form.name} onChange={set} placeholder="e.g. Salary - Acme" required /></label>
            <label>Type<select name="source_type" value={form.source_type} onChange={set}>{TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label>Amount (₹) *<input type="number" min="1" step="0.01" name="amount" value={form.amount} onChange={set} required /></label>
            <label>How often<select name="frequency" value={form.frequency} onChange={set}><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label>
            <label>Usually arrives on day <small>(1-28)</small><input type="number" min="1" max="28" name="pay_day" value={form.pay_day} onChange={set} /></label>
            <label className="row"><input type="checkbox" name="active" checked={form.active} onChange={set} /> Still active</label>
          </div>
          {error && <div className="pl-error">{error}</div>}
          <button className="pl-btn green" style={{ alignSelf: "flex-start" }}>{editId ? "Save changes" : "Add source"}</button>
        </form>
      )}

      {items.length === 0 && <p className="pl-empty">No income sources yet.</p>}
      <div className="pl-list">
        {items.map((s) => (
          <div className="pl-card" key={s.id} style={{ opacity: s.active ? 1 : 0.6 }}>
            <h3>{s.name}</h3>
            <small>{TYPES.find(([k]) => k === s.source_type)?.[1]} · {s.frequency}{s.pay_day && ` · day ${s.pay_day}`}</small>
            <div className="pl-big pl-pos">{formatINR(s.amount)}</div>
            {!s.active && <span className="pl-badge grey">Inactive</span>}
            {s.active && (
              <div className="pl-actions">
                {s.received_this_month ? (
                  <>
                    <span className="pl-badge">Received this month</span>
                    <button className="pl-btn light" onClick={() => act(s, "undo-receipt")}>Undo</button>
                  </>
                ) : <button className="pl-btn green" onClick={() => act(s, "receive")}>Mark received</button>}
              </div>
            )}
            {s.receipts.length > 0 && (
              <div className="pl-history">
                <button className="pl-link" onClick={() => setOpen(open === s.id ? null : s.id)}>{open === s.id ? "Hide" : "Show"} history ({s.receipts.length})</button>
                {open === s.id && <ul>{s.receipts.map((r) => <li key={r.id}><span>{fmt(r.month)}</span><b>{formatINR(r.amount)}</b></li>)}</ul>}
              </div>
            )}
            <div className="pl-actions">
              <button className="pl-btn light" onClick={() => edit(s)}>Edit</button>
              <button className="pl-btn light danger" onClick={() => remove(s)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Income;
