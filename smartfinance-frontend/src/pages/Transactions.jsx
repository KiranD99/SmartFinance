import { useEffect, useState } from "react";
import api from "../api/api";
import "./Transactions.css";
import { formatINR } from "../utils/currency";
import { errMsg } from "../utils/apiError";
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
  "Insurance",
  "Tax",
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
  const [tags, setTags] = useState("");
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");
  const [transactions, setTransactions] = useState([]);
  const [filters, setFilters] = useState({ q: "", type: "", category: "", tag: "", date_from: "", date_to: "" });

  // Fetch transactions
  const fetchTransactions = async () => {
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
      const res = await api.get("transactions/", { params });
      setTransactions(res.data);
    } catch (err) {
      console.error("Fetch error:", err);
    }
  };

  // Add or save an edited transaction
  const handleAdd = async (e) => {
    e.preventDefault();
    setError("");
    const body = {
      description: description.trim(),
      category,
      amount: Number(amount),
      type,
      date: txDate,
      tags,
    };

    try {
      if (editId) await api.patch(`transactions/${editId}/`, body);
      else await api.post("transactions/", body);

      cancelEdit();
      fetchTransactions();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const cancelEdit = () => {
    setEditId(null);
    setDescription("");
    setAmount("");
    setTags("");
  };

  const startEdit = (tx) => {
    setEditId(tx.id);
    setType(tx.type.toLowerCase());
    setDescription(tx.description);
    setAmount(tx.amount);
    setTxDate(tx.date);
    setTags(tx.tags || "");
    // the type effect resets the category, so set it after
    setTimeout(() => setCategory(tx.category), 0);
    window.scrollTo({ top: 0, behavior: "smooth" });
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
    const t = setTimeout(fetchTransactions, 250); // wait while typing in the search box
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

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

        <input
          type="text"
          placeholder="Tags (comma separated)"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
        />

        <button type="submit">{editId ? "Save" : "Add"}</button>
        {editId && <button type="button" onClick={cancelEdit}>Cancel</button>}
      </form>
      {error && <div style={{ color: "#dc2626", margin: "6px 0" }}>{error}</div>}

      <ImportStatement onImported={fetchTransactions} />

      {/* SEARCH & FILTERS */}
      <div className="tx-filters" style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        <input placeholder="Search description" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
        <select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
          <option value="">All types</option><option value="expense">Expense</option><option value="income">Income</option>
        </select>
        <select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}>
          <option value="">All categories</option>
          {[...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])].map((c) => <option key={c}>{c}</option>)}
        </select>
        <input placeholder="Tag" value={filters.tag} onChange={(e) => setFilters({ ...filters, tag: e.target.value })} style={{ width: 110 }} />
        <label>From <input type="date" value={filters.date_from} onChange={(e) => setFilters({ ...filters, date_from: e.target.value })} /></label>
        <label>To <input type="date" value={filters.date_to} onChange={(e) => setFilters({ ...filters, date_to: e.target.value })} /></label>
        {Object.values(filters).some(Boolean) && (
          <button onClick={() => setFilters({ q: "", type: "", category: "", tag: "", date_from: "", date_to: "" })}>Clear</button>
        )}
      </div>

      {/* LIST SECTION */}
      <table className="transactions-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Description</th>
            <th>Category</th>
            <th>Amount</th>
            <th>Tags</th>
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
              <td>{tx.tags}</td>
              <td>{tx.type}</td>
              <td>
                <button onClick={() => startEdit(tx)}>Edit</button>{" "}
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
