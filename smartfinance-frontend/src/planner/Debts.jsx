import { useState, useEffect } from "react";
import api from "../api/api";
import { formatINR } from "../utils/currency";
import { errMsg } from "../utils/apiError";
import "./Planner.css";

const today = () => new Date().toISOString().slice(0, 10);
const EMPTY = () => ({ person: "", direction: "lent", amount: "", date: today(), due_date: "", note: "" });
const fmt = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const Debts = () => {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [form, setForm] = useState(EMPTY());
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("lent");
  const [pay, setPay] = useState({});
  const [showSettled, setShowSettled] = useState(false);

  const load = async () => {
    try {
      const [a, b] = await Promise.all([api.get("planner/debts/"), api.get("planner/debts/summary/")]);
      setItems(a.data);
      setSummary(b.data);
    } catch (err) {
      console.error(err);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.post("planner/debts/", { ...form, amount: Number(form.amount), due_date: form.due_date || null });
      setForm(EMPTY());
      setShow(false);
      setError("");
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const act = async (d, what, body = {}) => {
    try {
      await api.post(`planner/debts/${d.id}/${what}/`, body);
      setPay({ ...pay, [d.id]: "" });
      load();
    } catch (err) {
      alert(errMsg(err));
    }
  };

  const remove = async (d) => {
    if (!window.confirm(`Delete the record with ${d.person}?`)) return;
    await api.delete(`planner/debts/${d.id}/`);
    load();
  };

  const list = items.filter((d) => d.direction === tab && (showSettled || d.status !== "Settled"));

  return (
    <div className="pl-page">
      <h1>Lent &amp; Borrowed</h1>
      <p className="pl-sub">Money friends or family owe you, and money you owe them. These count in your net worth.</p>

      {summary && (
        <div className="pl-summary">
          <div><span>You will get back</span><b className="pl-pos">{formatINR(summary.to_receive)}</b></div>
          <div><span>You need to pay back</span><b className="pl-neg">{formatINR(summary.to_pay)}</b></div>
        </div>
      )}

      <div className="pl-toolbar">
        <button className="pl-btn" onClick={() => setShow(!show)}>{show ? "Cancel" : "+ Add record"}</button>
        <div className="pl-tabs" style={{ margin: 0 }}>
          <button className={tab === "lent" ? "on" : ""} onClick={() => setTab("lent")}>I lent</button>
          <button className={tab === "borrowed" ? "on" : ""} onClick={() => setTab("borrowed")}>I borrowed</button>
        </div>
        <label className="pl-note"><input type="checkbox" checked={showSettled} onChange={(e) => setShowSettled(e.target.checked)} /> show settled</label>
      </div>

      {show && (
        <form className="pl-form" onSubmit={save}>
          <h3>New record</h3>
          <div className="pl-grid">
            <label>Person *<input name="person" value={form.person} onChange={set} required /></label>
            <label>What happened<select name="direction" value={form.direction} onChange={set}><option value="lent">I lent them money</option><option value="borrowed">I borrowed from them</option></select></label>
            <label>Amount (₹) *<input type="number" min="1" step="0.01" name="amount" value={form.amount} onChange={set} required /></label>
            <label>Date<input type="date" name="date" value={form.date} onChange={set} /></label>
            <label>Expected back by<input type="date" name="due_date" value={form.due_date} onChange={set} /></label>
            <label>Note<input name="note" value={form.note} onChange={set} /></label>
          </div>
          {error && <div className="pl-error">{error}</div>}
          <button className="pl-btn green" style={{ alignSelf: "flex-start" }}>Add</button>
          <small className="pl-note">This does not change a bank balance or add a transaction - update your accounts yourself if the money moved through one.</small>
        </form>
      )}

      {list.length === 0 && <p className="pl-empty">Nothing here.</p>}
      <div className="pl-list">
        {list.map((d) => (
          <div className="pl-card" key={d.id}>
            <h3>{d.person}</h3>
            <small>{fmt(d.date)}{d.note && ` · ${d.note}`}</small>
            <div><span className="pl-big">{formatINR(d.remaining)}</span> <small>left of {formatINR(d.amount)}</small></div>
            <span className={`pl-badge ${d.status === "Overdue" ? "bad" : d.status === "Settled" ? "grey" : ""}`}>
              {d.status}{d.due_date && d.status !== "Settled" && ` · due ${fmt(d.due_date)}`}
            </span>
            {d.status !== "Settled" && (
              <>
                <div className="pl-inline">
                  <input type="number" min="1" placeholder={d.direction === "lent" ? "Received (₹)" : "Paid back (₹)"} value={pay[d.id] ?? ""} onChange={(e) => setPay({ ...pay, [d.id]: e.target.value })} />
                  <button className="pl-btn light" onClick={() => act(d, "add-payment", { amount: pay[d.id] })}>Add</button>
                </div>
                <div className="pl-actions"><button className="pl-btn green" onClick={() => act(d, "settle")}>Mark fully settled</button></div>
              </>
            )}
            {d.payments.length > 0 && (
              <div className="pl-history"><ul>{d.payments.map((p) => <li key={p.id}><span>{fmt(p.date)}</span><b>{formatINR(p.amount)}</b></li>)}</ul></div>
            )}
            <div className="pl-actions"><button className="pl-btn light danger" onClick={() => remove(d)}>Delete</button></div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Debts;
