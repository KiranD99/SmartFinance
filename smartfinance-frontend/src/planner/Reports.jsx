import { useState, useEffect } from "react";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Legend } from "recharts";
import api from "../api/api";
import { formatINR } from "../utils/currency";
import "./Planner.css";

const short = (v) => (Math.abs(v) >= 1e7 ? `${(v / 1e7).toFixed(1)}Cr` : Math.abs(v) >= 1e5 ? `${(v / 1e5).toFixed(1)}L` : v);

const Reports = () => {
  const [year, setYear] = useState(new Date().getFullYear());
  const [rep, setRep] = useState(null);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    api.get(`analysis/reports/yearly/?year=${year}`).then((r) => setRep(r.data)).catch(console.error);
  }, [year]);
  useEffect(() => {
    api.get("analysis/dashboard/net-worth/")
      .then(() => api.get("planner/net-worth-history/"))
      .then((r) => setHistory(r.data.map((d) => ({ date: d.date, net_worth: Number(d.net_worth) }))))
      .catch(console.error);
  }, []);

  // download through axios so it uses the same base URL
  const download = async (path, filename, label) => {
    setBusy(label);
    try {
      const res = await api.get(path, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert("Could not download the file.");
      console.error(err);
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="pl-page">
      <h1>Reports</h1>
      <p className="pl-sub">Your year at a glance, your net worth over time, and your data to keep.</p>

      <div className="pl-toolbar">
        <label>Year <input className="pl-input" type="number" min="2000" max="2100" value={year} onChange={(e) => e.target.value.length === 4 && setYear(Number(e.target.value))} style={{ width: 90 }} /></label>
      </div>

      {rep && (
        <>
          <div className="pl-summary">
            <div><span>Income</span><b className="pl-pos">{formatINR(rep.total_income)}</b></div>
            <div><span>Expenses</span><b className="pl-neg">{formatINR(rep.total_expense)}</b></div>
            <div><span>Saved</span><b className={rep.total_savings < 0 ? "pl-neg" : "pl-pos"}>{formatINR(rep.total_savings)}</b></div>
            <div><span>Savings rate</span><b>{rep.savings_rate === null ? "-" : `${rep.savings_rate}%`}</b><small>share of income you kept</small></div>
            <div><span>Average monthly spend</span><b>{formatINR(rep.avg_monthly_expense)}</b><small>over months with activity</small></div>
          </div>

          <div className="pl-card wide" style={{ height: 320, marginBottom: 16 }}>
            <h3>Income vs expenses by month</h3>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rep.months}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" /><YAxis tickFormatter={short} width={50} />
                <Tooltip formatter={(v) => formatINR(v)} /><Legend />
                <Bar dataKey="income" name="Income" fill="#16a34a" />
                <Bar dataKey="expense" name="Expenses" fill="#dc2626" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="pl-card wide" style={{ marginBottom: 16 }}>
            <h3>Where your money went</h3>
            {rep.categories.length === 0 && <span className="pl-empty">No expenses in {rep.year}.</span>}
            {rep.categories.map((c) => (
              <div key={c.category}>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span>{c.category}</span><span>{formatINR(c.amount)} · {c.percent}%</span></div>
                <div className="pl-bar"><i style={{ width: `${c.percent}%` }} /></div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="pl-card wide" style={{ height: 300, marginBottom: 16 }}>
        <h3>Net worth over time</h3>
        {history.length < 2 ? (
          <span className="pl-empty">A point is saved each day you open the dashboard or this page. Come back after a few days to see the line.</span>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={history}>
              <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis tickFormatter={short} width={55} />
              <Tooltip formatter={(v) => formatINR(v)} />
              <Line type="monotone" dataKey="net_worth" name="Net worth" stroke="#7c3aed" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="pl-card wide">
        <h3>Export &amp; backup</h3>
        <small>Your data lives in a file on this computer. Download a backup now and then.</small>
        <div className="pl-actions">
          <button className="pl-btn light" disabled={!!busy} onClick={() => download("analysis/export/transactions.csv", "transactions.csv", "csv")}>{busy === "csv" ? "..." : "Download transactions (CSV)"}</button>
          <button className="pl-btn light" disabled={!!busy} onClick={() => download("analysis/export/backup.json", `smartfinance-backup-${new Date().toISOString().slice(0, 10)}.json`, "json")}>{busy === "json" ? "..." : "Download full backup (JSON)"}</button>
        </div>
        <small className="pl-note">The backup contains all your financial data and is not encrypted - keep it somewhere private.</small>
      </div>
    </div>
  );
};

export default Reports;
