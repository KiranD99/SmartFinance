import React, { useState, useEffect } from "react";
import TotalBalanceCard from "../components/TotalBalanceCard/TotalBalanceCard";
import MonthlyIncomeCard from "../components/MonthlyIncomeCard/MonthlyIncomeCard";
import MonthlyExpenseCard from "../components/MonthlyExpenseCard/MonthlyExpenseCard";
import NetSavingsCard from "../components/NetSavingsCard/NetSavingsCard";
import YearlyFinanceChart from "../components/Charts/YearlyFinanceChart"; // import chart
import "./Dashboard.css";

const Dashboard = () => {
  const [accounts, setAccounts] = useState([]);
  const [monthlyIncome, setMonthlyIncome] = useState(
    () => JSON.parse(localStorage.getItem("monthlyIncome")) || 0
  );
  const [monthlyExpense, setMonthlyExpense] = useState(
    () => JSON.parse(localStorage.getItem("monthlyExpense")) || 0
  );

  useEffect(() => {
    // Replace with API call later
    setAccounts([
      { bankName: "Bank A", balance: 5000 },
      { bankName: "Bank B", balance: 3000 },
    ]);
  }, []);

  // Save to localStorage for persistence
  useEffect(() => {
    localStorage.setItem("monthlyIncome", JSON.stringify(monthlyIncome));
  }, [monthlyIncome]);

  useEffect(() => {
    localStorage.setItem("monthlyExpense", JSON.stringify(monthlyExpense));
  }, [monthlyExpense]);

  return (
    <div className="dashboard-container">
      <div className="cards-row">
        <TotalBalanceCard accounts={accounts} />
        <MonthlyIncomeCard
          monthlyIncome={monthlyIncome}
          setMonthlyIncome={setMonthlyIncome}
        />
        <MonthlyExpenseCard
          monthlyExpense={monthlyExpense}
          setMonthlyExpense={setMonthlyExpense}
        />
        <NetSavingsCard
          monthlyIncome={monthlyIncome}
          monthlyExpense={monthlyExpense}
        />
      </div>

      <div className="charts-row" style={{ marginTop: "30px" }}>
        <YearlyFinanceChart />
      </div>
    </div>
  );
};

export default Dashboard;
