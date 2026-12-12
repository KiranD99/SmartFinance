import { useState, useEffect } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Legend } from "recharts";
import api from "../api/api";
import { formatINR } from "../utils/currency";
import { errMsg } from "../utils/apiError";
import "./Planner.css";

const FIELDS = [
  ["current_age", "Your age now", 1],
  ["retirement_age", "Retire at age", 1],
  ["life_expectancy", "Plan until age", 1],
  ["monthly_expense_now", "Monthly expenses today (₹)", 1],
  ["inflation_percent", "Inflation (% per year)", 0.1],
  ["return_percent", "Expected return on savings (% per year)", 0.1],
  ["current_savings", "Retirement savings so far (₹)", 1],
  ["monthly_saving", "You save for it each month (₹)", 1],
];
const crore = (n) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(2)} Cr` : formatINR(n));

const Retirement = () => {
  const [form, setForm] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.get("planner/retirement/").then((r) => { setForm(r.data.plan); setResult(r.data.result); }).catch(console.error);
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setError("");
    setSaved(false);
    try {
      const body = Object.fromEntries(FIELDS.map(([k]) => [k, Number(form[k])]));
      const r = await api.put("planner/retirement/", body);
      setForm(r.data.plan);
      setResult(r.data.result);
      setSaved(true);
    } catch (err) {
      setError(errMsg(err));
    }
  };

  if (!form) return <div className="pl-page">Loading...</div>;

  return (
    <div className="pl-page">
      <h1>Retirement Planner</h1>
      <p className="pl-sub">A rough projection using the assumptions below - change them and see the result. Real returns vary, so treat this as a guide, not a promise.</p>

      <form className="pl-form" onSubmit={save}>
        <div className="pl-grid">
          {FIELDS.map(([k, label, step]) => (
            <label key={k}>{label}
              <input type="number" min="0" step={step} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} required />
            </label>
          ))}
        </div>
        {error && <div className="pl-error">{error}</div>}
        <button className="pl-btn green" style={{ alignSelf: "flex-start" }}>Calculate &amp; save</button>
        {saved && <small className="pl-note">Saved.</small>}
      </form>

      {result && (
        <>
          <div className="pl-summary">
            <div><span>Years until you retire</span><b>{result.years_to_retire}</b></div>
            <div><span>Monthly expense then (with inflation)</span><b>{formatINR(result.monthly_expense_at_retirement)}</b></div>
            <div><span>Corpus you will need</span><b>{crore(result.corpus_needed)}</b></div>
            <div><span>Projected at your current saving</span><b>{crore(result.projected_corpus)}</b></div>
          </div>
          <div className={`pl-card wide`} style={{ borderTopColor: result.on_track ? "#16a34a" : "#dc2626", marginBottom: 16 }}>
            {result.on_track ? (
              <b className="pl-pos">You're on track - your savings are projected to cover your retirement.</b>
            ) : (
              <>
                <b className="pl-neg">Shortfall: {crore(result.shortfall)}</b>
                <span>Save about <b>{formatINR(result.extra_monthly_saving_needed)}</b> more per month (total <b>{formatINR(result.total_monthly_saving_needed)}</b>) to close it.</span>
              </>
            )}
          </div>
          <div className="pl-card wide" style={{ height: 320 }}>
            <h3>Savings growth vs. what you need</h3>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={result.series}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="age" label={{ value: "Age", position: "insideBottom", offset: -2 }} />
                <YAxis tickFormatter={(v) => (v >= 1e7 ? `${(v / 1e7).toFixed(1)}Cr` : `${(v / 1e5).toFixed(0)}L`)} width={60} />
                <Tooltip formatter={(v) => formatINR(v)} labelFormatter={(a) => `Age ${a}`} />
                <Legend />
                <Line type="monotone" dataKey="corpus" name="Your savings" stroke="#2563eb" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="needed" name="Needed at retirement" stroke="#dc2626" dot={false} strokeDasharray="5 5" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  );
};

export default Retirement;
