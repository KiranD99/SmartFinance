import { useEffect, useState } from "react";
import api from "../api/api";
import AccountCard from "../components/AccountCard";
import StatCard from "../components/StatCard";
import "./Accounts.css";

const Accounts = () => {
  const [bankName, setBankName] = useState("");
  const [bankBalance, setBankBalance] = useState("");
  const [accounts, setAccounts] = useState([]);

  // Fetch all accounts
  const fetchAccounts = async () => {
    try {
      const res = await api.get("accounts/");
      setAccounts(res.data);
    } catch (err) {
      console.error("Fetch error:", err);
    }
  };

  // Add account
  const handleAdd = async (e) => {
    e.preventDefault();

    try {
      await api.post("accounts/", {
        bank_name: bankName.trim(),
        balance: Number(bankBalance),
      });

      setBankName("");
      setBankBalance("");
      fetchAccounts();
    } catch (err) {
      console.error("Create error:", err.response?.data);
    }
  };

  // Delete account
  const handleDelete = async (id) => {
    try {
      await api.delete(`accounts/${id}/`);
      fetchAccounts();
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  // Update account after edit
  const handleUpdate = (updatedAccount) => {
    setAccounts((prevAccounts) =>
      prevAccounts.map((acc) =>
        acc.id === updatedAccount.id ? updatedAccount : acc
      )
    );
  };

  // Total balance (derived state)
  const totalBalance = accounts.reduce(
    (sum, acc) => sum + Number(acc.balance),
    0
  );

  useEffect(() => {
    fetchAccounts();
  }, []);

  return (
    <div className="accounts-page">
      <h2>Accounts</h2>

      {/* ADD ACCOUNT */}
      <form className="account-form" onSubmit={handleAdd}>
        <input
          type="text"
          placeholder="Bank Name"
          value={bankName}
          onChange={(e) => setBankName(e.target.value)}
          required
        />

        <input
          type="number"
          placeholder="Bank Balance"
          value={bankBalance}
          onChange={(e) => setBankBalance(e.target.value)}
          required
        />

        <button type="submit">Add</button>
      </form>

      {/* ACCOUNT STAT CARD */}
      <div className="account-stats">
        <StatCard
          title="Total Account Balance"
          value={totalBalance}
          delta={null}
          icon="🏦"
        />
      </div>

      {/* ACCOUNTS GRID */}
      <div className="accounts-grid">
        {accounts.map((account) => (
          <AccountCard
            key={account.id}
            account={account}
            onDelete={handleDelete}
            onUpdate={handleUpdate}
          />
        ))}
      </div>
    </div>
  );
};

export default Accounts;
