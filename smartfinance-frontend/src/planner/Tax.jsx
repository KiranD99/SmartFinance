import { useState, useEffect, useCallback } from "react";
import api from "../api/api";
import { formatINR } from "../utils/currency";
import { errMsg } from "../utils/apiError";
import "./Planner.css";

const SECTIONS = [["80C", "80C (PPF, ELSS, EPF, life insurance...)"], ["80D", "80D (health insurance)"], ["80CCD1B", "80CCD(1B) (NPS extra)"], ["Other", "Other deduction"]];
const KINDS = [["TDS", "TDS (deducted)"], ["Advance", "Advance tax"], ["Self", "Self-assessment tax"], ["Other", "Other"]];
const fmt = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

// Indian financial year runs April-March, e.g. 2026-27
const currentFY = () => {
  const t = new Date();
  const y = t.getMonth() >= 3 ? t.getFullYear() : t.getFullYear() - 1;
  return `${y}-${String(y + 1).slice(2)}`;
};

const Tax = () => {
  const [fy, setFy] = useState(currentFY());
  const [summary, setSummary] = useState(null);
  const [entries, setEntries] = useState([]);
  const [payments, setPayments] = useState([]);
  const [checklist, setChecklist] = useState([]);
  const [entry, setEntry] = useState({ section: "80C", description: "", amount: "" });
  const [pay, setPay] = useState({ kind: "TDS", amount: "", note: "" });
  const [newItem, setNewItem] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const q = `?fy=${fy}`;
      const [s, e, p, c] = await Promise.all([
        api.get(`planner/tax-summary/${q}`), api.get(`planner/tax-entries/${q}`),
        api.get(`planner/tax-payments/${q}`), api.get(`planner/tax-checklist/${q}`),
      ]);
      setSummary(s.data); setEntries(e.data); setPayments(p.data); setChecklist(c.data);
    } catch (err) {
      console.error(err);
    }
  }, [fy]);
  useEffect(() => {
    load();
  }, [load]);

  const fyOptions = () => {
    const y = Number(currentFY().slice(0, 4));
    return [y + 1, y, y - 1, y - 2].map((v) => `${v}-${String(v + 1).slice(2)}`);
  };

  const run = async (fn) => {
    setError("");
    try {
      await fn();
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <div className="pl-page">
      <h1>Tax</h1>
      <p className="pl-sub">Track tax-saving investments, tax already paid, and a filing checklist. These are notes for your own tracking, not tax advice - limits are the common ones and can change.</p>

      <div className="pl-toolbar">
        <label>Financial year <select className="pl-input" value={fy} onChange={(e) => setFy(e.target.value)}>{fyOptions().map((f) => <option key={f}>{f}</option>)}</select></label>
      </div>
      {error && <div className="pl-error">{error}</div>}

      {summary && (
        <div className="pl-list" style={{ marginBottom: 18 }}>
          {summary.sections.map((s) => (
            <div className="pl-card" key={s.section}>
              <h3>Section {s.section}</h3>
              <div><span className="pl-big">{formatINR(s.used)}</span> <small>of {formatINR(s.limit)}</small></div>
              <div className={`pl-bar ${s.over_limit ? "over" : s.used / s.limit > 0.8 ? "near" : ""}`}><i style={{ width: `${Math.min((s.used / s.limit) * 100, 100)}%` }} /></div>
              {s.over_limit ? <span className="pl-badge warn">Above the limit - extra isn't deductible</span> : <span className="pl-badge">{formatINR(s.remaining)} room left</span>}
            </div>
          ))}
          <div className="pl-card">
            <h3>Tax paid</h3>
            <span className="pl-big">{formatINR(summary.tax_paid_total)}</span>
            <small>Other deductions: {formatINR(summary.other_deductions)}</small>
          </div>
        </div>
      )}

      <div className="pl-list" style={{ alignItems: "flex-start" }}>
        <div className="pl-card wide" style={{ maxWidth: 440 }}>
          <h3>Deductions</h3>
          <form className="pl-form" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post("planner/tax-entries/", { financial_year: fy, section: entry.section, description: entry.description, amount: Number(entry.amount) }); setEntry({ ...entry, description: "", amount: "" }); }); }}>
            <select className="pl-input" value={entry.section} onChange={(e) => setEntry({ ...entry, section: e.target.value })}>{SECTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <input className="pl-input" placeholder="What (e.g. PPF, ELSS)" value={entry.description} onChange={(e) => setEntry({ ...entry, description: e.target.value })} required />
            <input className="pl-input" type="number" min="1" placeholder="Amount (₹)" value={entry.amount} onChange={(e) => setEntry({ ...entry, amount: e.target.value })} required />
            <button className="pl-btn green">Add</button>
          </form>
          <div className="pl-history"><ul>{entries.map((x) => (
            <li key={x.id}><span>{x.section} · {x.description}</span><span><b>{formatINR(x.amount)}</b> <button className="pl-link" onClick={() => run(() => api.delete(`planner/tax-entries/${x.id}/`))}>remove</button></span></li>
          ))}</ul></div>
        </div>

        <div className="pl-card wide" style={{ maxWidth: 440 }}>
          <h3>Tax paid</h3>
          <form className="pl-form" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post("planner/tax-payments/", { financial_year: fy, kind: pay.kind, amount: Number(pay.amount), note: pay.note }); setPay({ ...pay, amount: "", note: "" }); }); }}>
            <select className="pl-input" value={pay.kind} onChange={(e) => setPay({ ...pay, kind: e.target.value })}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <input className="pl-input" type="number" min="1" placeholder="Amount (₹)" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} required />
            <input className="pl-input" placeholder="Note (optional)" value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} />
            <button className="pl-btn green">Add</button>
          </form>
          <div className="pl-history"><ul>{payments.map((x) => (
            <li key={x.id}><span>{KINDS.find(([k]) => k === x.kind)?.[1]} · {fmt(x.date)}</span><span><b>{formatINR(x.amount)}</b> <button className="pl-link" onClick={() => run(() => api.delete(`planner/tax-payments/${x.id}/`))}>remove</button></span></li>
          ))}</ul></div>
        </div>

        <div className="pl-card wide" style={{ maxWidth: 440 }}>
          <h3>Filing checklist</h3>
          {checklist.length === 0 && <button className="pl-btn light" onClick={() => run(() => api.post("planner/tax-checklist/seed/", { financial_year: fy }))}>Start with the standard checklist</button>}
          <div className="pl-history"><ul>{checklist.map((c) => (
            <li key={c.id}>
              <label style={{ display: "flex", gap: 6 }}>
                <input type="checkbox" checked={c.done} onChange={() => run(() => api.patch(`planner/tax-checklist/${c.id}/`, { done: !c.done }))} />
                <span style={{ textDecoration: c.done ? "line-through" : "none" }}>{c.label}</span>
              </label>
              <button className="pl-link" onClick={() => run(() => api.delete(`planner/tax-checklist/${c.id}/`))}>remove</button>
            </li>
          ))}</ul></div>
          <div className="pl-inline">
            <input placeholder="Add your own item" value={newItem} onChange={(e) => setNewItem(e.target.value)} />
            <button className="pl-btn light" onClick={() => newItem.trim() && run(async () => { await api.post("planner/tax-checklist/", { financial_year: fy, label: newItem.trim() }); setNewItem(""); })}>Add</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Tax;
