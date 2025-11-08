import { useState, useEffect } from "react";
import api from "../../api/api"; // Make sure this points to your api.js
import "./Transactions.css";

const Transactions = () => {
  const [transactions, setTransactions] = useState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [newTransaction, setNewTransaction] = useState({
    date: "",
    description: "",
    category: "",
    amount: "",
    type: "Expense",
  });

  // Fetch transactions from backend
  const fetchTransactions = async () => {
    try {
      const res = await api.get("transactions/");
      setTransactions(res.data);
    } catch (err) {
      console.error("Error fetching transactions:", err);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setNewTransaction({ ...newTransaction, [name]: value });
  };

  // Add a new transaction
  const addTransaction = async () => {
    if (!newTransaction.date || !newTransaction.description || !newTransaction.category || !newTransaction.amount) {
      alert("Please fill all fields!");
      return;
    }

    try {
      await api.post("transactions/", {
        ...newTransaction,
        amount: parseFloat(newTransaction.amount),
      });
      setNewTransaction({ date: "", description: "", category: "", amount: "", type: "Expense" });
      fetchTransactions();
    } catch (err) {
      console.error("Error adding transaction:", err);
    }
  };

  // Toggle edit mode
  const toggleEdit = () => setIsEditing(!isEditing);

  // Handle inline edit (frontend only)
  const handleTableEdit = (index, field, value) => {
    const updated = [...transactions];
    updated[index][field] = value;
    setTransactions(updated);
  };

  // Delete transaction
  const deleteTransaction = async (id) => {
    if (!window.confirm("Are you sure you want to delete this transaction?")) return;
    try {
      await api.delete(`transactions/${id}/`);
      fetchTransactions();
    } catch (err) {
      console.error("Error deleting transaction:", err);
    }
  };

  return (
    <div className="transactions-page">
      <h1>Transactions</h1>

      {/* Add Transaction Form */}
      <div className="add-transaction-form">
        <input type="date" name="date" value={newTransaction.date} onChange={handleChange} />
        <input type="text" name="description" placeholder="Description" value={newTransaction.description} onChange={handleChange} />
        <input type="text" name="category" placeholder="Category" value={newTransaction.category} onChange={handleChange} />
        <input type="number" name="amount" placeholder="Amount" value={newTransaction.amount} onChange={handleChange} />
        <select name="type" value={newTransaction.type} onChange={handleChange}>
          <option value="Expense">Expense</option>
          <option value="Income">Income</option>
        </select>
        <button onClick={addTransaction}>Add Transaction</button>
      </div>

      {/* Edit toggle */}
      <button className="edit-toggle-btn" onClick={toggleEdit}>
        {isEditing ? "Save Changes" : "✏️ Edit Transactions"}
      </button>

      {/* Transactions Table */}
      <table className="transactions-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Description</th>
            <th>Category</th>
            <th>Amount ($)</th>
            <th>Type</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {transactions.length === 0 ? (
            <tr><td colSpan="6">No transactions yet.</td></tr>
          ) : (
            transactions.map((t) => (
              <tr key={t.id}>
                <td>{isEditing ? <input type="date" value={t.date} onChange={(e) => handleTableEdit(t.id, "date", e.target.value)} /> : t.date}</td>
                <td>{isEditing ? <input type="text" value={t.description} onChange={(e) => handleTableEdit(t.id, "description", e.target.value)} /> : t.description}</td>
                <td>{isEditing ? <input type="text" value={t.category} onChange={(e) => handleTableEdit(t.id, "category", e.target.value)} /> : t.category}</td>
                <td>{isEditing ? <input type="number" value={t.amount} onChange={(e) => handleTableEdit(t.id, "amount", e.target.value)} /> : `$${t.amount}`}</td>
                <td>{isEditing ? <select value={t.type} onChange={(e) => handleTableEdit(t.id, "type", e.target.value)}><option value="Expense">Expense</option><option value="Income">Income</option></select> : t.type}</td>
                <td><button className="delete-btn" onClick={() => deleteTransaction(t.id)}>🗑️</button></td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export default Transactions;
