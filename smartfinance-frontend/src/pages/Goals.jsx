import { useEffect, useState } from "react";
import api from "../api/api";
import GoalCard from "../components/GoalCard";
import { formatINR } from "../utils/currency";
import "./Goals.css";

const CATEGORIES = [
  "Electronics", "Shopping", "Transportation", "Home", "Travel",
  "Education", "Emergency", "Investment", "Other",
];
const EMPTY = { name: "", target: "", saved: "", deadline: "", category: "Electronics", notes: "" };

const Goals = () => {
  const [goals, setGoals] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");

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

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const closeForm = () => {
    setShowForm(false);
    setEditId(null);
    setForm(EMPTY);
    setError("");
  };

  const save = async (e) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      target_amount: Number(form.target),
      deadline: form.deadline || null,
      category: form.category,
      notes: form.notes,
    };
    // when editing, "saved" is managed through Add savings / Withdraw so history stays accurate
    if (!editId) payload.saved_amount = Number(form.saved || 0);
    try {
      if (editId) await api.patch(`goals/${editId}/`, payload);
      else await api.post("goals/", payload);
      closeForm();
      fetchGoals();
    } catch (err) {
      const data = err.response?.data;
      setError(data ? Object.values(data).flat().join(" ") : "Could not save the goal.");
    }
  };

  const handleEdit = (goal) => {
    setEditId(goal.id);
    setForm({
      name: goal.name,
      target: goal.target_amount,
      saved: goal.saved_amount,
      deadline: goal.deadline || "",
      category: goal.category || "Other",
      notes: goal.notes || "",
    });
    setError("");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleHalt = async (goal) => {
    try {
      await api.patch(`goals/${goal.id}/`, { is_halted: !goal.is_halted });
      fetchGoals();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (goal) => {
    if (!window.confirm(`Delete the goal "${goal.name}"?`)) return;
    try {
      await api.delete(`goals/${goal.id}/`);
      fetchGoals();
    } catch (err) {
      console.error(err);
    }
  };

  // returns an error message string, or nothing on success
  const handleAddSavings = async (goal, amount, note) => {
    try {
      await api.post(`goals/${goal.id}/add-savings/`, { amount, note });
      fetchGoals();
    } catch (err) {
      return err.response?.data?.error || "Could not update savings.";
    }
  };

  const open = goals.filter((g) => g.status !== "Achieved");
  const totalTarget = open.reduce((t, g) => t + Number(g.target_amount), 0);
  const totalSaved = open.reduce((t, g) => t + Number(g.saved_amount), 0);
  const shown = filter === "All" ? goals : goals.filter((g) => g.status === filter);

  return (
    <div className="goals-page">
      <h2>Goals</h2>
      <p>Things you plan to buy - what they cost and how much you've saved so far.</p>

      <div className="goal-summary">
        <div><span>Goals in progress</span><b>{open.length}</b></div>
        <div><span>Saved up until now</span><b>{formatINR(totalSaved)}</b></div>
        <div><span>Total amount needed</span><b>{formatINR(totalTarget)}</b></div>
        <div><span>Still needed</span><b>{formatINR(Math.max(totalTarget - totalSaved, 0))}</b></div>
      </div>

      <div className="goal-toolbar">
        <button className="goal-add-btn" onClick={() => (showForm ? closeForm() : setShowForm(true))}>
          {showForm ? "Cancel" : "+ Add Goal"}
        </button>
        <div className="goal-filters">
          {["All", "Active", "Achieved", "Overdue", "Halted"].map((f) => (
            <button key={f} className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>{f}</button>
          ))}
        </div>
      </div>

      {showForm && (
        <form className="goal-form" onSubmit={save}>
          <h3>{editId ? "Edit goal" : "New goal"}</h3>
          <div className="goal-form-grid">
            <label>What do you want to buy? *
              <input name="name" placeholder="e.g. Laptop, Bike, Trip to Goa" value={form.name} onChange={handleChange} required />
            </label>
            <label>Category
              <select name="category" value={form.category} onChange={handleChange}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label>Amount needed (₹) *
              <input type="number" min="1" step="0.01" name="target" value={form.target} onChange={handleChange} required />
            </label>
            {!editId && (
              <label>Saved so far (₹)
                <input type="number" min="0" step="0.01" name="saved" value={form.saved} onChange={handleChange} />
              </label>
            )}
            <label>Target date <small>(optional)</small>
              <input type="date" name="deadline" value={form.deadline} onChange={handleChange} />
            </label>
            <label>Notes <small>(optional)</small>
              <input name="notes" maxLength={255} placeholder="model, shop, link…" value={form.notes} onChange={handleChange} />
            </label>
          </div>
          {editId && <small>To change the saved amount, use "Add savings" / "Withdraw" on the card so it's kept in the history.</small>}
          {error && <div className="goal-error">{error}</div>}
          <button type="submit" className="goal-save-btn">{editId ? "Save changes" : "Add goal"}</button>
        </form>
      )}

      {shown.length === 0 && <p>{goals.length === 0 ? "No goals yet." : `No ${filter.toLowerCase()} goals.`}</p>}

      <div className="goals-grid">
        {shown.map((goal) => (
          <GoalCard
            key={goal.id}
            goal={goal}
            onEdit={handleEdit}
            onToggleHalt={handleToggleHalt}
            onDelete={handleDelete}
            onAddSavings={handleAddSavings}
          />
        ))}
      </div>
    </div>
  );
};

export default Goals;
