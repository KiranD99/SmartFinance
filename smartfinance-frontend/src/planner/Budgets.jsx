import { useState, useEffect, useCallback } from "react";
import api from "../api/api";
import { formatINR } from "../utils/currency";
import { errMsg } from "../utils/apiError";
import "./Planner.css";

const EXPENSE_CATEGORIES = [
  "Food", "Transportation", "Bills & Utilities", "Shopping", "Entertainment", "Health",
  "Education", "Rent", "Travel", "Subscriptions", "Insurance", "Tax", "Other",
];

const Budgets = () => {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [data, setData] = useState(null);
  const [category, setCategory] = useState("");
  const [limit, setLimit] = useState("");
  const [error, setError] = useState("");
  const [edit, setEdit] = useState({});

  const load = useCallback(async () => {
    try {
      const res = await api.get(`planner/budgets/status/?month=${month}`);
      setData(res.data);
    } catch (err) {
      console.error(err);
    }
  }, [month]);
  useEffect(() => {
    load();
  }, [load]);

  const free = EXPENSE_CATEGORIES.filter((c) => !data?.budgets.some((b) => b.category === c));

  const add = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("planner/budgets/", { category: category || free[0], monthly_limit: Number(limit) });
      setLimit("");
      setCategory("");
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const saveLimit = async (b) => {
    const v = Number(edit[b.id]);
    if (!v || v <= 0) return alert("Enter a limit above 0.");
    try {
      await api.patch(`planner/budgets/${b.id}/`, { monthly_limit: v });
      setEdit({ ...edit, [b.id]: undefined });
      load();
    } catch (err) {
      alert(errMsg(err));
    }
  };

  const remove = async (b) => {
    if (!window.confirm(`Remove the ${b.category} budget?`)) return;
    await api.delete(`planner/budgets/${b.id}/`);
    load();
  };

  return (
    <div className="pl-page">
      <h1>Budgets</h1>
      <p className="pl-sub">Set a monthly limit for each spending category and watch it fill up.</p>

      <div className="pl-toolbar">
        <label>Month <input className="pl-input" type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
      </div>

      {data && (
        <div className="pl-summary">
          <div><span>Total budget</span><b>{formatINR(data.total_limit)}</b></div>
          <div><span>Spent (budgeted categories)</span><b>{formatINR(data.total_spent)}</b></div>
          <div><span>Left</span><b className={data.total_remaining < 0 ? "pl-neg" : "pl-pos"}>{formatINR(data.total_remaining)}</b></div>
          <div><span>Spent without a budget</span><b>{formatINR(data.unbudgeted_spent)}</b><small>categories you haven't set a limit for</small></div>
        </div>
      )}

      {free.length > 0 && (
        <form className="pl-form" onSubmit={add}>
          <h3>New budget</h3>
          <div className="pl-grid">
            <label>Category
              <select value={category || free[0]} onChange={(e) => setCategory(e.target.value)}>
                {free.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label>Monthly limit (₹)
              <input type="number" min="1" step="0.01" value={limit} onChange={(e) => setLimit(e.target.value)} required />
            </label>
          </div>
          {error && <div className="pl-error">{error}</div>}
          <button className="pl-btn green" style={{ alignSelf: "flex-start" }}>Add budget</button>
        </form>
      )}

      {data && data.budgets.length === 0 && <p className="pl-empty">No budgets yet.</p>}
      <div className="pl-list">
        {data?.budgets.map((b) => (
          <div className="pl-card" key={b.id}>
            <h3>{b.category}</h3>
            <div className={`pl-bar ${b.state}`}><i style={{ width: `${Math.min(b.percent, 100)}%` }} /></div>
            <div>
              <span className="pl-big">{formatINR(b.spent)}</span> <small>of {formatINR(b.limit)} ({b.percent}%)</small>
            </div>
            {b.state === "over" && <span className="pl-badge bad">Over by {formatINR(-b.remaining)}</span>}
            {b.state === "near" && <span className="pl-badge warn">Close to the limit - {formatINR(b.remaining)} left</span>}
            {b.state === "ok" && <span className="pl-badge">{formatINR(b.remaining)} left</span>}
            <div className="pl-inline">
              <input type="number" min="1" placeholder="New limit" value={edit[b.id] ?? ""} onChange={(e) => setEdit({ ...edit, [b.id]: e.target.value })} />
              <button className="pl-btn light" onClick={() => saveLimit(b)}>Change</button>
            </div>
            <div className="pl-actions"><button className="pl-btn light danger" onClick={() => remove(b)}>Remove</button></div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Budgets;
