import {useEffect, useState} from 'react';
import StatCard from "../components/StatCard";
import api from "../api/api";
import "./Dashboard.css";
import ExpenseDonutChart from "../analysis/components/ExpenseDonutChart";
import IncomeExpenseBarChart from "../analysis/components/IncomeExpenseBarChart";
import IncomeExpenseSavingsLineChart from "../analysis/components/IncomeExpenseSavingsLineChart";



const Dashboard = () => {
  const [stats, setStats] = useState(null);

  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7)); // YYYY-MM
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
  }, [month]);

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
      setEditingIncome(false);
    } catch (err) {
      setIncomeError(err.response?.data?.error || "Could not save income");
    }
  };

  if (!stats) return null;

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
          title="Monthly Income"
          value={stats.income}
          onClick={openIncomeEditor}
          delta={stats.incomeChange}
          isPositive={stats.incomeChange >= 0}
        />

        <StatCard
          title="Monthly Expenses"
          value={stats.expenses}
          delta={stats.expenseChange}
          isPositive={stats.expenseChange <= 0}
        />

        <StatCard
          title="Net Savings"
          value={stats.netSavings}
          delta={stats.savingsChange}
          isPositive={stats.savingsChange >= 0}
        />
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

      {/* ANALYTICS */}
      <div className="dashboard-analytics">
        <h3>Expense Breakdown</h3>
        <ExpenseDonutChart />
      </div>

      <div className="dashboard-bar-chart">
        <IncomeExpenseBarChart />
      </div>

      <IncomeExpenseSavingsLineChart />
    </div>
  );
};

export default Dashboard;