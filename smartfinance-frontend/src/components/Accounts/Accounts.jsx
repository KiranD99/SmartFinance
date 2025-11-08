import { useState, useEffect } from "react";
import api from "../../api/api"; // make sure this points to your api.js
import AccountCard from "./AccountCard";
import "./Accounts.css";

const Accounts = () => {
  const [accounts, setAccounts] = useState([]);
  const [bankName, setBankName] = useState("");
  const [balance, setBalance] = useState("");

  // Fetch all accounts from backend
  const fetchAccounts = async () => {
    try {
      const res = await api.get("accounts/");
      setAccounts(res.data);
    } catch (err) {
      console.error("Error fetching accounts:", err);
    }
  };

  // Run once on component mount
  useEffect(() => {
    fetchAccounts();
  }, []);

  // Add a new account
  const handleAddAccount = async (e) => {
    e.preventDefault();
    if (!bankName || !balance) return;

    try {
      await api.post("accounts/", {
        bank_name: bankName,
        balance: parseFloat(balance),
      });

      // Clear input fields
      setBankName("");
      setBalance("");

      // Refresh accounts list
      fetchAccounts();
    } catch (err) {
      console.error("Error adding account:", err);
    }
  };

  return (
    <div className="accounts-container">
      <h2>Accounts</h2>

      <form className="accounts-form" onSubmit={handleAddAccount}>
        <input
          type="text"
          placeholder="Bank Name"
          value={bankName}
          onChange={(e) => setBankName(e.target.value)}
        />
        <input
          type="number"
          placeholder="Balance"
          value={balance}
          onChange={(e) => setBalance(e.target.value)}
        />
        <button type="submit">Add Account</button>
      </form>

      <div className="accounts-list">
        {accounts.length > 0 ? (
          accounts.map((acc) => (
            <AccountCard
              key={acc.id}
              bankName={acc.bank_name}
              balance={acc.balance}
            />
          ))
        ) : (
          <p>No accounts yet.</p>
        )}
      </div>
    </div>
  );
};

export default Accounts;
