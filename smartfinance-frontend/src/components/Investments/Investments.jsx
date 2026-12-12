import { useState, useEffect } from "react";
import api from "../../api/api";
import "./Investments.css";
import { formatINR } from "../../utils/currency";

const Investments = () => {
  const [investments, setInvestments] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [newInvestment, setNewInvestment] = useState({
    name_of_investment: "",
    amount: "",
    date_of_investment: "",
    return_rate: "",
  });
  const [editId, setEditId] = useState(null);

  // Fetch all investments
  const fetchInvestments = async () => {
    try {
      const res = await api.get("investments/");
      setInvestments(res.data);
    } catch (err) {
      console.error("Error fetching investments:", err);
    }
  };

  useEffect(() => {
    fetchInvestments();
  }, []);

  // Handle form input change
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewInvestment({ ...newInvestment, [name]: value });
  };

  // Add new investment
  const addInvestment = async () => {
    if (!newInvestment.name_of_investment || !newInvestment.amount || !newInvestment.date_of_investment) {
      alert("Please fill all required fields.");
      return;
    }

    try {
      await api.post("investments/", {
        ...newInvestment,
        amount: parseFloat(newInvestment.amount),
        return_rate: newInvestment.return_rate || null,
      });
      setNewInvestment({ name_of_investment: "", amount: "", date_of_investment: "", return_rate: "" });
      setShowForm(false);
      fetchInvestments();
    } catch (err) {
      console.error("Error adding investment:", err);
    }
  };

  // Start editing an investment
  const startEdit = (inv) => {
    setEditId(inv.id);
    setNewInvestment({
      name_of_investment: inv.name_of_investment,
      amount: inv.amount,
      date_of_investment: inv.date_of_investment,
      return_rate: inv.return_rate || "",
    });
    setShowForm(true);
  };

  // Save edited investment
  const saveEdit = async () => {
    if (!newInvestment.name_of_investment || !newInvestment.amount || !newInvestment.date_of_investment) {
      alert("Please fill all required fields.");
      return;
    }

    try {
      await api.put(`investments/${editId}/`, {
        ...newInvestment,
        amount: parseFloat(newInvestment.amount),
        return_rate: newInvestment.return_rate || null,
      });
      setEditId(null);
      setNewInvestment({ name_of_investment: "", amount: "", date_of_investment: "", return_rate: "" });
      setShowForm(false);
      fetchInvestments();
    } catch (err) {
      console.error("Error editing investment:", err);
    }
  };

  // Delete investment
  const deleteInvestment = async (id) => {
    if (!window.confirm("Are you sure you want to delete this investment?")) return;

    try {
      await api.delete(`investments/${id}/`);
      fetchInvestments();
    } catch (err) {
      console.error("Error deleting investment:", err);
    }
  };

  return (
    <div className="investments-page">
      <h1>Investments</h1>
      <p>Track all your investments here.</p>

      <button className="add-investment-btn" onClick={() => setShowForm(!showForm)}>
        {showForm ? "Cancel" : editId ? "Cancel Edit" : "+ Add Investment"}
      </button>

      {showForm && (
        <div className="investment-form">
          <input
            type="text"
            name="name_of_investment"
            placeholder="Investment Name"
            value={newInvestment.name_of_investment}
            onChange={handleInputChange}
            disabled={!!editId} // disable name when editing
          />
          <input
            type="number"
            name="amount"
            placeholder="Amount Invested (₹)"
            value={newInvestment.amount}
            onChange={handleInputChange}
          />
          <input
            type="date"
            name="date_of_investment"
            value={newInvestment.date_of_investment}
            onChange={handleInputChange}
          />
          <input
            type="text"
            name="return_rate"
            placeholder="Return Rate (optional)"
            value={newInvestment.return_rate}
            onChange={handleInputChange}
          />
          <button onClick={editId ? saveEdit : addInvestment}>
            {editId ? "Save Changes" : "Save Investment"}
          </button>
        </div>
      )}

      <div className="investment-list">
        {investments.map((inv) => (
          <div className="investment-card" key={inv.id}>
            <h3>{inv.name_of_investment}</h3>
            <p>Amount: {formatINR(inv.amount)}</p>
            <p>Date: {inv.date_of_investment}</p>
            {inv.return_rate && <p>Return Rate: {inv.return_rate}</p>}
            <div className="investment-actions">
              <button onClick={() => startEdit(inv)}>Edit</button>
              <button onClick={() => deleteInvestment(inv.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Investments;
