import { useState, useEffect } from "react";
import api from "../../api/api";
import "./MonthlyExpenseCard.css";

const MonthlyExpenseCard = () => {
  const [expense, setExpense] = useState("");
  const [latestExpense, setLatestExpense] = useState(null);
  const [change, setChange] = useState(null);

  const fetchExpense = async () => {
    try {
      const res = await api.get("monthly-expense/?ordering=-month");
      const data = res.data;

      if (data.length === 0) {
        setLatestExpense(null);
        setChange(null);
        return;
      }

      const latest = parseFloat(data[0].amount);
      setLatestExpense(latest);

      if (data.length > 1) {
        const prev = parseFloat(data[1].amount);
        if (prev !== 0) {
          const percent = ((latest - prev) / prev) * 100;
          setChange(percent.toFixed(2));
        } else {
          setChange(null);
        }
      } else {
        setChange(null);
      }
    } catch (err) {
      console.error("Error fetching expense:", err);
    }
  };

  useEffect(() => {
    fetchExpense();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!expense) return alert("Enter this month's expense");

    const currentMonth = new Date();
    const firstDay = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1)
      .toISOString()
      .split("T")[0];

    try {
      const res = await api.get(`monthly-expense/?month=${firstDay}`);
      if (res.data.length > 0) {
        const id = res.data[0].id;
        await api.put(`monthly-expense/${id}/`, {
          month: firstDay,
          amount: parseFloat(expense),
        });
      } else {
        await api.post("monthly-expense/", {
          month: firstDay,
          amount: parseFloat(expense),
        });
      }

      setExpense("");
      fetchExpense();
    } catch (err) {
      console.error("Error saving expense:", err);
    }
  };

  return (
    <div className="monthly-expense-card">
      <h3>Monthly Expense</h3>
      <form onSubmit={handleSubmit}>
        <input
          type="number"
          placeholder="Enter this month's expense"
          value={expense}
          onChange={(e) => setExpense(e.target.value)}
        />
        <button type="submit">Save</button>
      </form>

      {latestExpense !== null && (
        <p className="expense-amount">${latestExpense.toLocaleString()}</p>
      )}

      {change !== null && (
        <p className={`expense-change ${change >= 0 ? "positive" : "negative"}`}>
          {change >= 0 ? "▲" : "▼"} {Math.abs(change)}% compared to last month
        </p>
      )}
    </div>
  );
};

export default MonthlyExpenseCard;
