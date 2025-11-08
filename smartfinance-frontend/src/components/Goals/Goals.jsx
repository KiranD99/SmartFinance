import { useState, useEffect } from "react";
import api from "../../api/api"; // make sure this points to your api.js
import "./Goals.css";

const Goals = () => {
  const [goals, setGoals] = useState([]);
  const [newGoal, setNewGoal] = useState({
    name: "",
    target_amount: "",
    saved_amount: "",
    deadline: "",
  });
  const [editId, setEditId] = useState(null);
  const [showForm, setShowForm] = useState(false);

  // Fetch all goals from backend
  const fetchGoals = async () => {
    try {
      const res = await api.get("goals/");
      setGoals(res.data);
    } catch (err) {
      console.error("Error fetching goals:", err);
    }
  };

  useEffect(() => {
    fetchGoals();
  }, []);

  // Handle form input change
  const handleChange = (e) => {
    const { name, value } = e.target;
    setNewGoal({ ...newGoal, [name]: value });
  };

  // Add a new goal
  const addGoal = async () => {
    if (!newGoal.name || !newGoal.target_amount || !newGoal.saved_amount || !newGoal.deadline) {
      alert("Please fill all fields!");
      return;
    }

    try {
      await api.post("goals/", {
        ...newGoal,
        target_amount: parseFloat(newGoal.target_amount),
        saved_amount: parseFloat(newGoal.saved_amount),
      });
      setNewGoal({ name: "", target_amount: "", saved_amount: "", deadline: "" });
      setShowForm(false);
      fetchGoals();
    } catch (err) {
      console.error("Error adding goal:", err);
    }
  };

  // Start editing a goal
  const startEdit = (goal) => {
    setEditId(goal.id);
    setNewGoal({
      name: goal.name,
      target_amount: goal.target_amount,
      saved_amount: goal.saved_amount,
      deadline: goal.deadline,
    });
    setShowForm(true);
  };

  // Save edited goal
  const saveEdit = async () => {
    if (!newGoal.name || !newGoal.target_amount || !newGoal.saved_amount || !newGoal.deadline) {
      alert("Please fill all fields!");
      return;
    }

    try {
      await api.put(`goals/${editId}/`, {
        ...newGoal,
        target_amount: parseFloat(newGoal.target_amount),
        saved_amount: parseFloat(newGoal.saved_amount),
      });
      setEditId(null);
      setNewGoal({ name: "", target_amount: "", saved_amount: "", deadline: "" });
      setShowForm(false);
      fetchGoals();
    } catch (err) {
      console.error("Error editing goal:", err);
    }
  };

  // Delete a goal
  const deleteGoal = async (id) => {
    if (!window.confirm("Are you sure you want to delete this goal?")) return;

    try {
      await api.delete(`goals/${id}/`);
      fetchGoals();
    } catch (err) {
      console.error("Error deleting goal:", err);
    }
  };

  return (
    <div className="goals-page">
      <h1>Goals</h1>
      <p>Track and manage your financial goals here.</p>

      <button className="add-goal-btn" onClick={() => setShowForm(!showForm)}>
        {showForm ? "Cancel" : editId ? "Cancel Edit" : "➕ Add Another Goal"}
      </button>

      {showForm && (
        <div className="goal-form">
          <input
            type="text"
            name="name"
            placeholder="Goal Name"
            value={newGoal.name}
            onChange={handleChange}
            disabled={!!editId} // cannot change name while editing
          />
          <input
            type="number"
            name="target_amount"
            placeholder="Target Amount"
            value={newGoal.target_amount}
            onChange={handleChange}
          />
          <input
            type="number"
            name="saved_amount"
            placeholder="Amount Saved"
            value={newGoal.saved_amount}
            onChange={handleChange}
          />
          <input
            type="date"
            name="deadline"
            value={newGoal.deadline}
            onChange={handleChange}
          />
          <button onClick={editId ? saveEdit : addGoal}>
            {editId ? "Save Changes" : "Add Goal"}
          </button>
        </div>
      )}

      <div className="goals-cards">
        {goals.map((goal) => {
          const progress = ((goal.saved_amount / goal.target_amount) * 100).toFixed(1);
          return (
            <div key={goal.id} className="goal-card">
              <h3>{goal.name}</h3>
              <p>
                Target: ${goal.target_amount.toLocaleString()} | Saved: $
                {goal.saved_amount.toLocaleString()}
              </p>
              <p>Deadline: {goal.deadline}</p>

              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
              <p className="progress-text">{progress}% completed</p>

              <div className="goal-actions">
                <button className="edit-btn" onClick={() => startEdit(goal)}>
                  ✏️ Edit
                </button>
                <button className="delete-btn" onClick={() => deleteGoal(goal.id)}>
                  🗑️ Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Goals;
