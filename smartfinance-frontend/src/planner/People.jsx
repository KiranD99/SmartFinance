import { useState, useEffect } from "react";
import api from "../api/api";
import { formatINR } from "../utils/currency";
import { errMsg } from "../utils/apiError";
import "./Planner.css";

const today = () => new Date().toISOString().slice(0, 10);
const fmt = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

const People = () => {
  const [people, setPeople] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [p, setP] = useState({ name: "", relation: "", is_dependent: false, monthly_support: "" });
  const [e, setE] = useState({ description: "", amount: "", date: today(), paid_by: "", participants: [] });
  const [error, setError] = useState("");
  const [settle, setSettle] = useState({});

  const load = async () => {
    try {
      const [a, b] = await Promise.all([api.get("planner/people/"), api.get("planner/shared-expenses/")]);
      setPeople(a.data);
      setExpenses(b.data);
    } catch (err) {
      console.error(err);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const run = async (fn) => {
    setError("");
    try {
      await fn();
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const toggle = (id) =>
    setE({ ...e, participants: e.participants.includes(id) ? e.participants.filter((x) => x !== id) : [...e.participants, id] });

  const dependents = people.filter((x) => x.is_dependent);
  const supportTotal = dependents.reduce((t, x) => t + Number(x.monthly_support), 0);

  return (
    <div className="pl-page">
      <h1>Family &amp; Shared Expenses</h1>
      <p className="pl-sub">Keep the people you support, and split bills equally with friends or family. You are always included in a split.</p>
      {error && <div className="pl-error">{error}</div>}

      <div className="pl-summary">
        <div><span>People</span><b>{people.length}</b></div>
        <div><span>Dependents</span><b>{dependents.length}</b></div>
        <div><span>Monthly support for dependents</span><b>{formatINR(supportTotal)}</b></div>
      </div>

      <form className="pl-form" onSubmit={(ev) => { ev.preventDefault(); run(async () => { await api.post("planner/people/", { ...p, monthly_support: Number(p.monthly_support || 0) }); setP({ name: "", relation: "", is_dependent: false, monthly_support: "" }); }); }}>
        <h3>Add a person</h3>
        <div className="pl-grid">
          <label>Name *<input value={p.name} onChange={(x) => setP({ ...p, name: x.target.value })} required /></label>
          <label>Relation<input value={p.relation} onChange={(x) => setP({ ...p, relation: x.target.value })} placeholder="e.g. Mother, friend, flatmate" /></label>
          <label className="row"><input type="checkbox" checked={p.is_dependent} onChange={(x) => setP({ ...p, is_dependent: x.target.checked })} /> Depends on me financially</label>
          {p.is_dependent && <label>Monthly support (₹)<input type="number" min="0" value={p.monthly_support} onChange={(x) => setP({ ...p, monthly_support: x.target.value })} /></label>}
        </div>
        <button className="pl-btn green" style={{ alignSelf: "flex-start" }}>Add person</button>
      </form>

      <div className="pl-list" style={{ marginBottom: 20 }}>
        {people.map((x) => (
          <div className="pl-card" key={x.id}>
            <h3>{x.name}</h3>
            <small>{x.relation}{x.is_dependent && ` · dependent · ${formatINR(x.monthly_support)}/month`}</small>
            {Number(x.balance) === 0 ? <span className="pl-badge grey">All settled</span>
              : Number(x.balance) > 0 ? <span className="pl-badge">Owes you {formatINR(x.balance)}</span>
              : <span className="pl-badge bad">You owe {formatINR(-x.balance)}</span>}
            {Number(x.balance) !== 0 && (
              <div className="pl-inline">
                <input type="number" min="1" placeholder="Amount settled (₹)" value={settle[x.id] ?? ""} onChange={(ev) => setSettle({ ...settle, [x.id]: ev.target.value })} />
                <button className="pl-btn light" onClick={() => run(async () => {
                  const amt = Number(settle[x.id]);
                  if (!amt || amt <= 0) throw { response: { data: { error: "Enter the amount settled." } } };
                  await api.post("planner/settlements/", { person: x.id, amount: Number(x.balance) > 0 ? amt : -amt });
                  setSettle({ ...settle, [x.id]: "" });
                })}>{Number(x.balance) > 0 ? "They paid me" : "I paid them"}</button>
              </div>
            )}
            <div className="pl-actions"><button className="pl-btn light danger" onClick={() => window.confirm(`Delete ${x.name}? Their shared expenses stay but lose them.`) && run(() => api.delete(`planner/people/${x.id}/`))}>Delete</button></div>
          </div>
        ))}
      </div>

      {people.length > 0 && (
        <form className="pl-form" onSubmit={(ev) => { ev.preventDefault(); run(async () => { await api.post("planner/shared-expenses/", { description: e.description, amount: Number(e.amount), date: e.date, paid_by: e.paid_by || null, participants: e.participants }); setE({ description: "", amount: "", date: today(), paid_by: "", participants: [] }); }); }}>
          <h3>Split an expense</h3>
          <div className="pl-grid">
            <label>What for *<input value={e.description} onChange={(x) => setE({ ...e, description: x.target.value })} required /></label>
            <label>Total amount (₹) *<input type="number" min="1" step="0.01" value={e.amount} onChange={(x) => setE({ ...e, amount: x.target.value })} required /></label>
            <label>Date<input type="date" value={e.date} onChange={(x) => setE({ ...e, date: x.target.value })} /></label>
            <label>Who paid<select value={e.paid_by} onChange={(x) => setE({ ...e, paid_by: x.target.value })}><option value="">I paid</option>{people.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          </div>
          <div>Shared with: {people.map((x) => (
            <label key={x.id} className="row" style={{ display: "inline-flex", marginRight: 12 }}><input type="checkbox" checked={e.participants.includes(x.id)} onChange={() => toggle(x.id)} /> {x.name}</label>
          ))}</div>
          <button className="pl-btn green" style={{ alignSelf: "flex-start" }}>Add split</button>
          <small className="pl-note">Split equally between you and the people ticked. To track your own share as an expense, add it in Transactions.</small>
        </form>
      )}

      {expenses.length > 0 && (
        <table className="pl-table">
          <thead><tr><th>Date</th><th>What</th><th>Total</th><th>Paid by</th><th>Shared with</th><th>Each</th><th /></tr></thead>
          <tbody>{expenses.map((x) => (
            <tr key={x.id}><td>{fmt(x.date)}</td><td>{x.description}</td><td>{formatINR(x.amount)}</td><td>{x.paid_by_name}</td><td>{x.participant_names.join(", ")}</td><td>{formatINR(x.share_each)}</td>
              <td><button className="pl-link" onClick={() => run(() => api.delete(`planner/shared-expenses/${x.id}/`))}>delete</button></td></tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
};

export default People;
