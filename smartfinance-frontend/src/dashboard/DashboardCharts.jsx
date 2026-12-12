import { useEffect, useState } from "react";
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  LineChart, Line, AreaChart, Area, Legend, ReferenceLine,
} from "recharts";
import api from "../api/api";
import { formatINR } from "../utils/currency";
import ChartCard from "./ChartCard";
import "./DashboardCharts.css";

const COLORS = ["#6366F1", "#22C55E", "#FACC15", "#EF4444", "#06B6D4", "#A855F7", "#F97316", "#10B981"];
const AXIS = { fill: "#aab3c5", fontSize: 11 };
const TIP = {
  contentStyle: { background: "#111827", border: "1px solid rgba(255,255,255,.12)", borderRadius: 10, color: "#f3f4f6", fontSize: 13 },
  labelStyle: { color: "#e5e7eb", fontWeight: 600 },
  itemStyle: { color: "#e5e7eb" },
};

// 1,20,000 -> 1.2L ; 2,50,00,000 -> 2.5Cr (keeps the axis narrow)
const compact = (v) => {
  const n = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (n >= 1e7) return `${sign}${(n / 1e7).toFixed(1)}Cr`;
  if (n >= 1e5) return `${sign}${(n / 1e5).toFixed(1)}L`;
  if (n >= 1e3) return `${sign}${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}k`;
  return `${v}`;
};
const money = (v) => (v === null || v === undefined ? "-" : formatINR(v));
const shortDate = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

const Empty = ({ children }) => <div className="chart-empty">{children}</div>;

/* ---------- 1. Expense breakdown ---------- */
const Breakdown = ({ breakdown, big }) => {
  const rows = breakdown.data;
  if (!rows.length) return <Empty>No spending in this month yet.</Empty>;
  const shown = big ? rows : rows.slice(0, 4);
  const hidden = rows.length - shown.length;
  return (
    <div className={`donut-wrap ${big ? "big" : ""}`}>
      <div className="donut-chart">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="amount" nameKey="category" innerRadius="58%" outerRadius="92%" paddingAngle={1} stroke="none" startAngle={90} endAngle={-270}>
              {rows.map((r, i) => <Cell key={r.category} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip {...TIP} formatter={(v, n) => [money(v), n]} />
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-center"><small>Total</small><b>{money(breakdown.total)}</b></div>
      </div>
      <ul className="donut-list">
        {shown.map((r, i) => (
          <li key={r.category}>
            <i style={{ background: COLORS[i % COLORS.length] }} />
            <span>{r.category}</span>
            <b>{big ? `${money(r.amount)} · ${r.percentage}%` : `${r.percentage}%`}</b>
          </li>
        ))}
        {hidden > 0 && <li className="more">+{hidden} more - click to see all</li>}
      </ul>
    </div>
  );
};

/* ---------- 2. Income vs expense by month ---------- */
const IncomeExpense = ({ months, selected, big }) => (
  <ResponsiveContainer width="100%" height="100%">
    <BarChart data={months} margin={{ top: 6, right: 6, left: 0, bottom: 0 }} barGap={2}>
      <CartesianGrid vertical={false} stroke="rgba(255,255,255,.07)" />
      <XAxis dataKey="month" tick={AXIS} tickLine={false} axisLine={false} />
      <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={compact} width={big ? 56 : 42} />
      <Tooltip {...TIP} cursor={{ fill: "rgba(255,255,255,.06)" }} formatter={(v, n) => [money(v), n]} />
      {big && <Legend />}
      <Bar dataKey="income" name="Income" fill="#22C55E" radius={[3, 3, 0, 0]}>
        {months.map((m, i) => <Cell key={m.month} fillOpacity={i === selected ? 1 : 0.6} />)}
      </Bar>
      <Bar dataKey="expense" name="Expense" fill="#EF4444" radius={[3, 3, 0, 0]}>
        {months.map((m, i) => <Cell key={m.month} fillOpacity={i === selected ? 1 : 0.6} />)}
      </Bar>
    </BarChart>
  </ResponsiveContainer>
);

/* ---------- 3. Savings trend ---------- */
const Savings = ({ months, big }) => (
  <ResponsiveContainer width="100%" height="100%">
    <LineChart data={months} margin={{ top: 6, right: 10, left: 0, bottom: 0 }}>
      <CartesianGrid vertical={false} stroke="rgba(255,255,255,.07)" />
      <XAxis dataKey="month" tick={AXIS} tickLine={false} axisLine={false} />
      <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={compact} width={big ? 56 : 42} />
      <Tooltip {...TIP} formatter={(v, n) => [money(v), n]} />
      <ReferenceLine y={0} stroke="rgba(255,255,255,.3)" />
      {big && <Legend />}
      {big && <Line type="monotone" dataKey="income" name="Income" stroke="#38BDF8" strokeWidth={2} dot={{ r: 3 }} connectNulls={false} />}
      {big && <Line type="monotone" dataKey="expense" name="Expense" stroke="#EF4444" strokeWidth={2} dot={{ r: 3 }} connectNulls={false} />}
      <Line type="monotone" dataKey="savings" name="Net savings" stroke="#FACC15" strokeWidth={3} dot={big ? { r: 4 } : false} activeDot={{ r: 5 }} connectNulls={false} />
    </LineChart>
  </ResponsiveContainer>
);

/* ---------- 4. Net worth over time ---------- */
const NetWorth = ({ history, big }) => {
  if (history.length < 2) {
    return (
      <Empty>
        {history.length === 1 ? `Net worth today: ${money(history[0].net_worth)}. ` : ""}
        The line builds up as you open the dashboard on different days.
      </Empty>
    );
  }
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={history} margin={{ top: 6, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="nwFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#A78BFA" stopOpacity={0.45} />
            <stop offset="100%" stopColor="#A78BFA" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="rgba(255,255,255,.07)" />
        <XAxis dataKey="date" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={shortDate} minTickGap={big ? 24 : 40} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={compact} width={big ? 60 : 46} domain={["auto", "auto"]} />
        <Tooltip {...TIP} labelFormatter={shortDate} formatter={(v) => [money(v), "Net worth"]} />
        <Area type="monotone" dataKey="net_worth" stroke="#A78BFA" strokeWidth={2.5} fill="url(#nwFill)" />
      </AreaChart>
    </ResponsiveContainer>
  );
};

/* ---------- the row of graphs ---------- */
const DashboardCharts = ({ month, refreshKey }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    api.get("analysis/dashboard/charts/", { params: { month } })
      .then((res) => { if (alive) { setData(res.data); setError(false); } })
      .catch(() => alive && setError(true));
    return () => { alive = false; };
  }, [month, refreshKey]);

  if (error) return <div className="chart-empty">Couldn't load the graphs.</div>;
  if (!data) return <div className="chart-empty">Loading graphs...</div>;

  const selected = Number(month.slice(5, 7)) - 1;
  const monthName = new Date(`${month}-01`).toLocaleString("en-IN", { month: "long", year: "numeric" });
  const { months } = data;
  const yearSaved = months.reduce((t, m) => t + (m.savings ?? 0), 0);

  return (
    <div className="charts-grid">
      <ChartCard
        title="Where the money went"
        subtitle={monthName}
        compact={<Breakdown breakdown={data.breakdown} />}
        expanded={<Breakdown breakdown={data.breakdown} big />}
      />
      <ChartCard
        title="Income vs expense"
        subtitle={`${data.year}, month by month`}
        compact={<IncomeExpense months={months} selected={selected} />}
        expanded={<div className="chart-tall"><IncomeExpense months={months} selected={selected} big /></div>}
      />
      <ChartCard
        title="Net savings"
        subtitle={`${data.year} · saved ${money(yearSaved)} so far`}
        compact={<Savings months={months} />}
        expanded={<div className="chart-tall"><Savings months={months} big /></div>}
      />
      <ChartCard
        title="Net worth"
        subtitle="Last 60 days"
        compact={<NetWorth history={data.net_worth_history} />}
        expanded={<div className="chart-tall"><NetWorth history={data.net_worth_history} big /></div>}
      />
    </div>
  );
};

export default DashboardCharts;
