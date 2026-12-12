import { useState, useEffect } from "react";
import api from "../api/api";
import { formatINR } from "../utils/currency";
import { errMsg } from "../utils/apiError";
import "./Planner.css";

const EMPTY = { name: "", bank: "", last4: "", credit_limit: "", outstanding: "0", statement_day: "", due_day: "", notes: "" };
const dateText = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "-");

const CreditCards = () => {
  const [cards, setCards] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [pay, setPay] = useState({});

  const load = async () => {
    try {
      setCards((await api.get("planner/credit-cards/")).data);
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
      name: form.name, bank: form.bank, last4: form.last4,
      credit_limit: Number(form.credit_limit), outstanding: Number(form.outstanding || 0),
      statement_day: form.statement_day === "" ? null : Number(form.statement_day),
      due_day: form.due_day === "" ? null : Number(form.due_day), notes: form.notes,
    };
    try {
      if (editId) await api.patch(`planner/credit-cards/${editId}/`, body);
      else await api.post("planner/credit-cards/", body);
      close();
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const edit = (c) => {
    setEditId(c.id);
    setForm({ name: c.name, bank: c.bank, last4: c.last4, credit_limit: c.credit_limit, outstanding: c.outstanding,
      statement_day: c.statement_day ?? "", due_day: c.due_day ?? "", notes: c.notes });
    setShow(true);
  };

  const recordPay = async (c) => {
    try {
      await api.post(`planner/credit-cards/${c.id}/record-payment/`, { amount: pay[c.id] });
      setPay({ ...pay, [c.id]: "" });
      load();
    } catch (err) {
      alert(errMsg(err));
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete ${c.name}?`)) return;
    await api.delete(`planner/credit-cards/${c.id}/`);
    load();
  };

  const totalOut = cards.reduce((t, c) => t + Number(c.outstanding), 0);
  const totalLimit = cards.reduce((t, c) => t + Number(c.credit_limit), 0);

  return (
    <div className="pl-page">
      <h1>Credit Cards</h1>
      <p className="pl-sub">Track what you owe on each card, its limit and the due date. Only the last 4 digits are stored.</p>

      <div className="pl-summary">
        <div><span>Total outstanding</span><b>{formatINR(totalOut)}</b></div>
        <div><span>Total limit</span><b>{formatINR(totalLimit)}</b></div>
        <div><span>Overall utilisation</span><b>{totalLimit ? ((totalOut / totalLimit) * 100).toFixed(1) : 0}%</b><small>below 30% is good for your credit score</small></div>
      </div>

      <div className="pl-toolbar">
        <button className="pl-btn" onClick={() => (show ? close() : setShow(true))}>{show ? "Cancel" : "+ Add card"}</button>
      </div>

      {show && (
        <form className="pl-form" onSubmit={save}>
          <h3>{editId ? "Edit card" : "New card"}</h3>
          <div className="pl-grid">
            <label>Card name *<input name="name" value={form.name} onChange={set} placeholder="e.g. HDFC Regalia" required /></label>
            <label>Bank<input name="bank" value={form.bank} onChange={set} /></label>
            <label>Last 4 digits<input name="last4" maxLength={4} inputMode="numeric" value={form.last4} onChange={set} /></label>
            <label>Credit limit (₹) *<input type="number" min="1" name="credit_limit" value={form.credit_limit} onChange={set} required /></label>
            <label>Outstanding now (₹)<input type="number" min="0" name="outstanding" value={form.outstanding} onChange={set} /></label>
            <label>Statement day <small>(1-28)</small><input type="number" min="1" max="28" name="statement_day" value={form.statement_day} onChange={set} /></label>
            <label>Payment due day <small>(1-28)</small><input type="number" min="1" max="28" name="due_day" value={form.due_day} onChange={set} /></label>
            <label>Notes<input name="notes" value={form.notes} onChange={set} /></label>
          </div>
          {error && <div className="pl-error">{error}</div>}
          <button className="pl-btn green" style={{ alignSelf: "flex-start" }}>{editId ? "Save changes" : "Add card"}</button>
        </form>
      )}

      {cards.length === 0 && <p className="pl-empty">No cards yet.</p>}
      <div className="pl-list">
        {cards.map((c) => (
          <div className="pl-card" key={c.id}>
            <h3>{c.name}</h3>
            <small>{c.bank}{c.last4 && ` · •••• ${c.last4}`}</small>
            <div><span className="pl-big">{formatINR(c.outstanding)}</span> <small>owed of {formatINR(c.credit_limit)}</small></div>
            <div className={`pl-bar ${c.utilization_state}`}><i style={{ width: `${Math.min(c.utilization_percent, 100)}%` }} /></div>
            <small>{c.utilization_percent}% used · {formatINR(c.available)} available</small>
            {c.utilization_state === "high" && <span className="pl-badge bad">High utilisation - try to pay it down</span>}
            {c.next_due_date && (
              <span className={`pl-badge ${c.days_to_due <= 5 ? "warn" : ""}`}>
                Payment due {dateText(c.next_due_date)} ({c.days_to_due === 0 ? "today" : `in ${c.days_to_due} day(s)`})
              </span>
            )}
            {c.next_statement_date && <small>Next statement: {dateText(c.next_statement_date)}</small>}
            <div className="pl-inline">
              <input type="number" min="1" placeholder="Paid amount (₹)" value={pay[c.id] ?? ""} onChange={(e) => setPay({ ...pay, [c.id]: e.target.value })} />
              <button className="pl-btn light" onClick={() => recordPay(c)}>Record payment</button>
            </div>
            <small className="pl-note">Card spends are not added as transactions automatically - add them in Transactions, then update the outstanding amount by editing the card.</small>
            <div className="pl-actions">
              <button className="pl-btn light" onClick={() => edit(c)}>Edit</button>
              <button className="pl-btn light danger" onClick={() => remove(c)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default CreditCards;
