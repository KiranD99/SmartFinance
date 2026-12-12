import { useEffect, useState } from "react";
import api from "../api/api";
import "./Transactions.css";
import { formatINR } from "../utils/currency";
import ImportStatement from "../components/ImportStatement/ImportStatement";

const EXPENSE_CATEGORIES = [
  "Food",
  "Transportation",
  "Bills & Utilities",
  "Shopping",
  "Entertainment",
  "Health",
  "Education",
  "Rent",
  "Travel",
  "Subscriptions",
  "Other",
];

const INCOME_CATEGORIES = [
  "Salary",
  "Freelance",
  "Business",
  "Investment",
  "Gift",
  "Other",
];

const Transactions = () => {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("expense");
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [transactions, setTransactions] = useState([]);

  // Fetch transactions
  const fetchTransactions = async () => {
    try {
      const res = await api.get("transactions/");
      setTransactions(res.data);
    } catch (err) {
      console.error("Fetch error:", err);
    }
  };

  // Add transaction
  const handleAdd = async (e) => {
    e.preventDefault();

    try {
      await api.post("transactions/", {
        description: description.trim(),
        category,
        amount: Number(amount),
        type,
        date: txDate,
      });

      setDescription("");
      setAmount("");
      fetchTransactions();
    } catch (err) {
      console.error("Create error:", err.response?.data);
    }
  };

  // Delete transaction
  const handleDelete = async (id) => {
    try {
      await api.delete(`transactions/${id}/`);
      fetchTransactions();
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  // Update category list when type changes
  useEffect(() => {
    setCategory(
      type === "expense"
        ? EXPENSE_CATEGORIES[0]
        : INCOME_CATEGORIES[0]
    );
  }, [type]);

  useEffect(() => {
    fetchTransactions();
  }, []);

  return (
    <div className="transactions-page">
      <h2>Transactions</h2>

      {/* INPUT SECTION */}
      <form className="transaction-form" onSubmit={handleAdd}>
        <input
          type="text"
          placeholder="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
        />

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {(type === "expense"
            ? EXPENSE_CATEGORIES
            : INCOME_CATEGORIES
          ).map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <input
          type="number"
          placeholder="Amount (₹)"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />

        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>

        <input
          type="date"
          value={txDate}
          onChange={(e) => setTxDate(e.target.value)}
          required
        />

        <button type="submit">Add</button>
      </form>

      <ImportStatement onImported={fetchTransactions} />

      {/* LIST SECTION */}
      <table className="transactions-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Description</th>
            <th>Category</th>
            <th>Amount</th>
            <th>Type</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>
          {transactions.map((tx) => (
            <tr key={tx.id}>
              <td>{tx.date}</td>
              <td>{tx.description}</td>
              <td>{tx.category}</td>
              <td>
                {tx.type === "expense" ? "-" : "+"}{formatINR(tx.amount)}
              </td>
              <td>{tx.type}</td>
              <td>
                <button
                  className="delete-btn"
                  onClick={() => handleDelete(tx.id)}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default Transactions;
