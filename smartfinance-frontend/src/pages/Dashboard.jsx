import {useEffect, useState} from 'react';
import StatCard from "../components/StatCard";
import api from "../api";
import "./Dashboard.css";
import ExpenseDonutChart from "../analysis/components/ExpenseDonutChart";
import IncomeExpenseBarChart from "../analysis/components/IncomeExpenseBarChart";
import IncomeExpenseSavingsLineChart from "../analysis/components/IncomeExpenseSavingsLineChart";



const Dashboard = () => {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    const fetchDashboardSummary = async () => {
      try {
        const res = await api.get("analysis/dashboard/summary/");

        setStats({
          totalBalance: res.data.total_balance,
          balanceChange: 0, // 🔜 compute later
          income: 0,        // 🔜 backend next
          incomeChange: 0,
          expenses: 0,
          expenseChange: 0,
          netSavings: 0,
          savingsChange: 0,
        });
      } catch (err) {
        console.error("Dashboard summary error:", err);
      }
    };

    fetchDashboardSummary();
  }, []);

  if (!stats) return null;

  return (
    <div className="dashboard-page">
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