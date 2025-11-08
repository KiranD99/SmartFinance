import { useState, useEffect } from "react";
import api from "../../api/api"; // Make sure this points to your axios instance
import "./Subscriptions.css";

const Subscriptions = () => {
  const [subscriptions, setSubscriptions] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [newSub, setNewSub] = useState({
    name: "",
    amount: "",
    renewal_date: "",
  });
  const [editId, setEditId] = useState(null);

  // Fetch all subscriptions from backend
  const fetchSubscriptions = async () => {
    try {
      const res = await api.get("subscriptions/");
      setSubscriptions(res.data);
    } catch (err) {
      console.error("Error fetching subscriptions:", err);
    }
  };

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  // Handle form input change
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewSub({ ...newSub, [name]: value });
  };

  // Add new subscription
  const addSubscription = async () => {
    if (!newSub.name || !newSub.amount || !newSub.renewal_date) {
      alert("Please fill all fields");
      return;
    }

    try {
      await api.post("subscriptions/", {
        ...newSub,
        amount: parseFloat(newSub.amount),
      });
      setNewSub({ name: "", amount: "", renewal_date: "" });
      setShowForm(false);
      fetchSubscriptions();
    } catch (err) {
      console.error("Error adding subscription:", err);
    }
  };

  // Start editing subscription
  const startEdit = (sub) => {
    setEditId(sub.id);
    setNewSub({
      name: sub.name,
      amount: sub.amount,
      renewal_date: sub.renewal_date,
    });
    setShowForm(true);
  };

  // Save edited subscription
  const saveEdit = async () => {
    if (!newSub.name || !newSub.amount || !newSub.renewal_date) {
      alert("Please fill all fields");
      return;
    }

    try {
      await api.put(`subscriptions/${editId}/`, {
        ...newSub,
        amount: parseFloat(newSub.amount),
      });
      setEditId(null);
      setNewSub({ name: "", amount: "", renewal_date: "" });
      setShowForm(false);
      fetchSubscriptions();
    } catch (err) {
      console.error("Error editing subscription:", err);
    }
  };

  // Delete subscription
  const deleteSubscription = async (id) => {
    if (!window.confirm("Are you sure you want to delete this subscription?")) return;

    try {
      await api.delete(`subscriptions/${id}/`);
      fetchSubscriptions();
    } catch (err) {
      console.error("Error deleting subscription:", err);
    }
  };

  return (
    <div className="subscriptions-page">
      <h1>Subscriptions</h1>
      <p>Manage your active subscriptions here.</p>

      <button className="add-sub-btn" onClick={() => setShowForm(!showForm)}>
        {showForm ? "Cancel" : editId ? "Cancel Edit" : "+ Add Subscription"}
      </button>

      {showForm && (
        <div className="sub-form">
          <input
            type="text"
            name="name"
            placeholder="Subscription Name"
            value={newSub.name}
            onChange={handleInputChange}
            disabled={!!editId} // prevent changing name while editing
          />
          <input
            type="number"
            name="amount"
            placeholder="Amount"
            value={newSub.amount}
            onChange={handleInputChange}
          />
          <input
            type="date"
            name="renewal_date"
            value={newSub.renewal_date}
            onChange={handleInputChange}
          />
          <button onClick={editId ? saveEdit : addSubscription}>
            {editId ? "Save Changes" : "Save Subscription"}
          </button>
        </div>
      )}

      <div className="sub-list">
        {subscriptions.map((sub) => (
          <div className="sub-card" key={sub.id}>
            <h3>{sub.name}</h3>
            <p>Amount: ${sub.amount}</p>
            <p>Renewal Date: {sub.renewal_date}</p>
            <div className="sub-actions">
              <button onClick={() => startEdit(sub)}>✏️ Edit</button>
              <button onClick={() => deleteSubscription(sub.id)}>🗑️ Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Subscriptions;
