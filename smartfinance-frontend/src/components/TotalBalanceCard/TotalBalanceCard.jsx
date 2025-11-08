import { useState, useEffect } from "react";
import api from "../../api/api"; // your axios instance
import "./TotalBalanceCard.css";

const TotalBalanceCard = () => {
  const [totalBalance, setTotalBalance] = useState(0);

  // Fetch all accounts and calculate total balance
  const fetchTotalBalance = async () => {
    try {
      const res = await api.get("accounts/"); // GET all accounts
      const accounts = res.data;
      const total = accounts.reduce(
        (sum, account) => sum + parseFloat(account.balance),
        0
      );
      setTotalBalance(total);
    } catch (err) {
      console.error("Error fetching accounts:", err);
    }
  };

  useEffect(() => {
    fetchTotalBalance();
  }, []);

  return (
    <div className="total-balance-card">
      <h3>Total Balance</h3>
      <p>${totalBalance.toLocaleString()}</p>
    </div>
  );
};

export default TotalBalanceCard;
