import { useEffect, useState } from "react";
import api from "../api/api";
import AccountCard from "../components/AccountCard";
import { ACCOUNT_TYPES, TYPE_LABEL } from "../data/accountTypes";
import { formatINR } from "../utils/currency";
import "./Accounts.css";

const EMPTY = { bank_name: "", account_type: "Savings", last4: "", balance: "" };

const Accounts = () => {
  const [accounts, setAccounts] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  const fetchAccounts = async () => {
    try {
      const res = await api.get("accounts/");
      setAccounts(res.data);
    } catch (err) {
      console.error("Fetch error:", err);
    }
  };
  useEffect(() => {
    fetchAccounts();
  }, []);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await api.post("accounts/", { ...form, bank_name: form.bank_name.trim(), balance: Number(form.balance) });
      setForm(EMPTY);
      setError("");
      setShowForm(false);
      fetchAccounts();
    } catch (err) {
      const data = err.response?.data;
      setError(data ? Object.values(data).flat().join(" ") : "Could not add the account.");
    }
  };

  const handleDelete = async (account) => {
    if (!window.confirm(`Delete ${account.bank_name}? Its balance will no longer count in your total.`)) return;
    try {
      await api.delete(`accounts/${account.id}/`);
      fetchAccounts();
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  // keep the list sorted by balance after an edit
  const handleUpdate = (updated) =>
    setAccounts((prev) =>
      prev.map((a) => (a.id === updated.id ? updated : a)).sort((a, b) => Number(b.balance) - Number(a.balance))
    );

  const totalBalance = accounts.reduce((sum, a) => sum + Number(a.balance), 0);
  const largest = accounts[0];

  return (
    <div className="accounts-page">
      <h2>Accounts</h2>
      <p>The balance in each of your bank accounts. Update a balance whenever it changes.</p>

      <div className="account-summary">
        <div><span>Total balance</span><b>{formatINR(totalBalance)}</b></div>
        <div><span>Accounts</span><b>{accounts.length}</b></div>
        {largest && (
          <div><span>Highest balance</span><b>{formatINR(largest.balance)}</b><small>{largest.bank_name}</small></div>
        )}
      </div>

      <button className="account-add-btn" onClick={() => setShowForm(!showForm)}>
        {showForm ? "Cancel" : "+ Add Account"}
      </button>

      {showForm && (
        <form className="account-form" onSubmit={handleAdd}>
          <label>Bank name *
            <input name="bank_name" placeholder="e.g. State Bank of India" value={form.bank_name} onChange={change} required />
          </label>
          <label>Account type
            <select name="account_type" value={form.account_type} onChange={change}>
              {ACCOUNT_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t] || t}</option>)}
            </select>
          </label>
          <label>Last 4 digits <small>(optional - never enter the full number)</small>
            <input name="last4" maxLength={4} placeholder="1234" value={form.last4} onChange={change} />
          </label>
          <label>Current balance (₹) *
            <input type="number" step="0.01" name="balance" value={form.balance} onChange={change} required />
          </label>
          {error && <div className="account-form-error">{error}</div>}
          <button type="submit">Add account</button>
        </form>
      )}

      {accounts.length === 0 && <p>No accounts yet.</p>}

      <div className="accounts-grid">
        {accounts.map((account) => (
          <AccountCard
            key={account.id}
            account={account}
            totalBalance={totalBalance}
            onDelete={handleDelete}
            onUpdate={handleUpdate}
          />
        ))}
      </div>
    </div>
  );
};

export default Accounts;
