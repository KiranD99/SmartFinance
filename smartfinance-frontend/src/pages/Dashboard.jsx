import {useEffect, useState} from 'react';
import StatCard from "../components/StatCard";
import PaymentsDueCard from "../components/PaymentsDue/PaymentsDueCard";
import ExpenseCard from "../components/ExpenseCard/ExpenseCard";
import DashboardCharts from "../dashboard/DashboardCharts";
import NetWorthCard from "../components/NetWorth/NetWorthCard";
import api from "../api/api";
import "./Dashboard.css";



const Dashboard = () => {
  const [stats, setStats] = useState(null);

  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7)); // YYYY-MM
  const [refreshKey, setRefreshKey] = useState(0);
  const [editingIncome, setEditingIncome] = useState(false);
  const [incomeInput, setIncomeInput] = useState("");
  const [incomeError, setIncomeError] = useState("");

  const applySummary = (d) =>
    setStats({
      totalBalance: d.total_balance,
      balanceChange: 0, // 🔜 compute later
      income: d.monthly_income,
      incomeChange: 0,
      expenses: d.monthly_expenses,
      expenseChange: 0,
      personalExpenses: d.personal_expenses ?? d.monthly_expenses,
      fixedPayments: d.fixed_payments ?? 0,
      fixedPaid: d.fixed_paid ?? 0,
      expenseLimit: d.expense_limit ?? null,
      limitInherited: !!d.limit_inherited,
      netSavings: d.net_savings,
      savingsChange: 0,
    });

  useEffect(() => {
    const fetchDashboardSummary = async () => {
      try {
        const res = await api.get("analysis/dashboard/summary/", { params: { month } });
        applySummary(res.data);
      } catch (err) {
        console.error("Dashboard summary error:", err);
      }
    };

    fetchDashboardSummary();
  }, [month, refreshKey]);

  const openIncomeEditor = () => {
    setIncomeInput(stats.income ? String(stats.income) : "");
    setIncomeError("");
    setEditingIncome(true);
  };

  const saveIncome = async () => {
    const amount = Number(incomeInput);
    if (incomeInput === "" || Number.isNaN(amount) || amount < 0) {
      setIncomeError("Enter a valid amount in ₹");
      return;
    }
    try {
      const res = await api.put("analysis/dashboard/monthly-income/", { amount, month });
      applySummary(res.data);
      setRefreshKey((k) => k + 1); // redraw the graphs with the new income
      setEditingIncome(false);
    } catch (err) {
      setIncomeError(err.response?.data?.error || "Could not save income");
    }
  };

  if (!stats) return null;

  // "This Month's" for the current month, otherwise the picked month's name
  const isCurrentMonth = month === new Date().toISOString().slice(0, 7);
  const monthLabel = isCurrentMonth
    ? "This Month's"
    : `${new Date(`${month}-01`).toLocaleString("en-IN", { month: "short", year: "numeric" })}`;

  return (
    <div className="dashboard-page">
      <div className="dashboard-month">
        <label>
          Month:{" "}
          <input
            type="month"
            value={month}
            max={new Date().toISOString().slice(0, 7)}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
          />
        </label>
      </div>

      <div className="dashboard-cards">
        <StatCard
          title="Total Balance"
          value={stats.totalBalance}
          delta={stats.balanceChange}
          isPositive={stats.balanceChange >= 0}
        />

        <StatCard
          title={`${monthLabel} Income`}
          value={stats.income}
          onClick={openIncomeEditor}
          delta={stats.incomeChange}
          isPositive={stats.incomeChange >= 0}
        />

        <ExpenseCard
          title={`${monthLabel} Expenses`}
          spent={stats.expenses}
          limit={stats.expenseLimit}
          inherited={stats.limitInherited}
          personal={stats.personalExpenses}
          fixed={stats.fixedPayments}
          fixedPaid={stats.fixedPaid}
          month={month}
          onSaved={applySummary}
        />

        <PaymentsDueCard onChanged={() => setRefreshKey((k) => k + 1)} />

        <StatCard
          title="Net Savings"
          value={stats.netSavings}
          delta={stats.savingsChange}
          isPositive={stats.savingsChange >= 0}
        />

        <NetWorthCard refreshKey={refreshKey} />
      </div>

      {editingIncome && (
        <div className="income-modal-backdrop" onClick={() => setEditingIncome(false)}>
          <div className="income-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Income received</h3>
            <p>
              {new Date(`${month}-01`).toLocaleString("en-IN", { month: "long", year: "numeric" })}
              {" "}— saving replaces the current value.
            </p>
            <input
              type="number"
              min="0"
              step="0.01"
              autoFocus
              placeholder="Amount (₹)"
              value={incomeInput}
              onChange={(e) => setIncomeInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && saveIncome()}
            />
            {incomeError && <div className="income-modal-error">{incomeError}</div>}
            <div className="income-modal-actions">
              <button className="cancel" onClick={() => setEditingIncome(false)}>Cancel</button>
              <button className="save" onClick={saveIncome}>Save</button>
            </div>
          </div>
        </div>
      )}

      {/* GRAPHS: two per row, click one to expand it */}
      <DashboardCharts month={month} refreshKey={refreshKey} />
    </div>
  );
};

export default Dashboard;