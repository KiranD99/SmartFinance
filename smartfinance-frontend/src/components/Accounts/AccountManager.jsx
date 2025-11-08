import { useState, useEffect } from "react";
import api from "../../api";


const AccountManager = () => {
  const [accounts, setAccounts] = useState([]);
  const [form, setForm] = useState({ name: "", balance: "" });

  // Fetch all accounts
  const fetchAccounts = async () => {
    const res = await api.get("accounts/");
    setAccounts(res.data);
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  // Handle input change
  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // Handle form submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    await api.post("accounts/", form);
    setForm({ name: "", balance: "" });
    fetchAccounts(); // Refresh list
  };

  return (
    <div className="account-manager">
      <h2>Accounts</h2>

      <form onSubmit={handleSubmit}>
        <input
          type="text"
          name="name"
          placeholder="Account Name"
          value={form.name}
          onChange={handleChange}
        />
        <input
          type="number"
          name="balance"
          placeholder="Balance"
          value={form.balance}
          onChange={handleChange}
        />
        <button type="submit">Add Account</button>
      </form>

      <ul>
        {accounts.map((acc) => (
          <li key={acc.id}>
            {acc.name}: ${acc.balance}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default AccountManager;
