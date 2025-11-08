import { useState, useEffect } from "react";
import "./MonthlyIncomeCard.css";

const MonthlyIncomeCard = () => {
  const [income, setIncome] = useState("");
  const [latestIncome, setLatestIncome] = useState(null);
  const [growth, setGrowth] = useState(null);

  // Fetch incomes from localStorage
  const fetchIncome = () => {
    const data = JSON.parse(localStorage.getItem("monthlyIncomes")) || [];
    if (data.length === 0) {
      setLatestIncome(null);
      setGrowth(null);
      return;
    }

    // Sort months ascending
    data.sort((a, b) => a.month.localeCompare(b.month));
    const latest = data[data.length - 1].amount;
    setLatestIncome(latest);

    if (data.length > 1) {
      const prev = data[data.length - 2].amount;
      setGrowth(prev !== 0 ? (((latest - prev) / prev) * 100).toFixed(2) : null);
    } else {
      setGrowth(null);
    }
  };

  useEffect(() => {
    fetchIncome();
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!income) return alert("Enter monthly income");

    const now = new Date();
    const monthKey = `${now.getFullYear()}-${(now.getMonth() + 1)
      .toString()
      .padStart(2, "0")}`; // e.g. "2025-11"

    const data = JSON.parse(localStorage.getItem("monthlyIncomes")) || [];

    const existingIndex = data.findIndex((item) => item.month === monthKey);
    if (existingIndex !== -1) {
      // Update existing month
      data[existingIndex].amount = parseFloat(income);
    } else {
      // Add new month
      data.push({ month: monthKey, amount: parseFloat(income) });
    }

    localStorage.setItem("monthlyIncomes", JSON.stringify(data));
    setIncome("");
    fetchIncome();
  };

  return (
    <div className="monthly-income-card">
      <h3>Monthly Income</h3>
      <form onSubmit={handleSubmit}>
        <input
          type="number"
          placeholder="Enter this month's income"
          value={income}
          onChange={(e) => setIncome(e.target.value)}
        />
        <button type="submit">Save</button>
      </form>

      {latestIncome !== null && (
        <p className="income-amount">${latestIncome.toLocaleString()}</p>
      )}

      {growth !== null && (
        <p className={`income-growth ${growth >= 0 ? "positive" : "negative"}`}>
          {growth >= 0 ? "▲" : "▼"} {Math.abs(growth)}% compared to last month
        </p>
      )}
    </div>
  );
};

export default MonthlyIncomeCard;
