import { useState, useEffect } from "react";
import api from "../../api/api"; // ensure this points to your axios instance
import "./Loans.css";

const Loans = () => {
  const [loans, setLoans] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [newLoan, setNewLoan] = useState({
    name: "",
    amount: "",
    due_date: "",
    interest: "",
  });
  const [editId, setEditId] = useState(null);

  // Fetch all loans from backend
  const fetchLoans = async () => {
    try {
      const res = await api.get("loans/");
      setLoans(res.data);
    } catch (err) {
      console.error("Error fetching loans:", err);
    }
  };

  useEffect(() => {
    fetchLoans();
  }, []);

  // Handle input change
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewLoan({ ...newLoan, [name]: value });
  };

  // Add new loan
  const addLoan = async () => {
    if (!newLoan.name || !newLoan.amount || !newLoan.due_date) {
      alert("Please fill all required fields.");
      return;
    }

    try {
      await api.post("loans/", {
        ...newLoan,
        amount: parseFloat(newLoan.amount),
        interest: newLoan.interest || null,
      });
      setNewLoan({ name: "", amount: "", due_date: "", interest: "" });
      setShowForm(false);
      fetchLoans();
    } catch (err) {
      console.error("Error adding loan:", err);
    }
  };

  // Start editing loan
  const startEdit = (loan) => {
    setEditId(loan.id);
    setNewLoan({
      name: loan.name,
      amount: loan.amount,
      due_date: loan.due_date,
      interest: loan.interest || "",
    });
    setShowForm(true);
  };

  // Save edited loan
  const saveEdit = async () => {
    if (!newLoan.name || !newLoan.amount || !newLoan.due_date) {
      alert("Please fill all required fields.");
      return;
    }

    try {
      await api.put(`loans/${editId}/`, {
        ...newLoan,
        amount: parseFloat(newLoan.amount),
        interest: newLoan.interest || null,
      });
      setEditId(null);
      setNewLoan({ name: "", amount: "", due_date: "", interest: "" });
      setShowForm(false);
      fetchLoans();
    } catch (err) {
      console.error("Error editing loan:", err);
    }
  };

  // Delete loan
  const deleteLoan = async (id) => {
    if (!window.confirm("Are you sure you want to delete this loan?")) return;

    try {
      await api.delete(`loans/${id}/`);
      fetchLoans();
    } catch (err) {
      console.error("Error deleting loan:", err);
    }
  };

  return (
    <div className="loans-page">
      <h1>Loans</h1>
      <p>Track and manage your ongoing loans here.</p>

      <button className="add-loan-btn" onClick={() => setShowForm(!showForm)}>
        {showForm ? "Cancel" : editId ? "Cancel Edit" : "+ Add Loan"}
      </button>

      {showForm && (
        <div className="loan-form">
          <input
            type="text"
            name="name"
            placeholder="Loan Name"
            value={newLoan.name}
            onChange={handleInputChange}
            disabled={!!editId} // disable name when editing
          />
          <input
            type="number"
            name="amount"
            placeholder="Amount"
            value={newLoan.amount}
            onChange={handleInputChange}
          />
          <input
            type="date"
            name="due_date"
            value={newLoan.due_date}
            onChange={handleInputChange}
          />
          <input
            type="text"
            name="interest"
            placeholder="Interest Rate (optional)"
            value={newLoan.interest}
            onChange={handleInputChange}
          />
          <button onClick={editId ? saveEdit : addLoan}>
            {editId ? "Save Changes" : "Save Loan"}
          </button>
        </div>
      )}

      <div className="loan-list">
        {loans.map((loan) => (
          <div className="loan-card" key={loan.id}>
            <h3>{loan.name}</h3>
            <p>Amount: ${loan.amount}</p>
            <p>Due Date: {loan.due_date}</p>
            {loan.interest && <p>Interest: {loan.interest}</p>}
            <div className="loan-actions">
              <button onClick={() => startEdit(loan)}>✏️ Edit</button>
              <button onClick={() => deleteLoan(loan.id)}>🗑️ Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Loans;
