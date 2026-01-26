import { useEffect, useState } from "react";
import api from "../api/api";
import GoalCard from "../components/GoalCard";
import "./Goals.css";

const CATEGORIES = [
  "Emergency",
  "Transportation",
  "Travel",
  "Home",
  "Education",
  "Investment",
  "Other",
];

const Goals = () => {
  const [goals, setGoals] = useState([]);

  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [saved, setSaved] = useState("");
  const [deadline, setDeadline] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);

  const fetchGoals = async () => {
    const res = await api.get("goals/");
    setGoals(res.data);
  };
  const handleEditGoal = (goal) => {
  alert(`Edit clicked for: ${goal.name}`);
    };

const handleToggleHalt = async (goal) => {
  try {
    await api.patch(`goals/${goal.id}/`, {
      is_halted: !goal.is_halted,
    });

    fetchGoals();
  } catch (err) {
    console.error(err);
  }
};



  const handleAdd = async (e) => {
    e.preventDefault();

    await api.post("goals/", {
      name,
      target_amount: Number(target),
      saved_amount: Number(saved),
      deadline,
      category,
    });

    setName("");
    setTarget("");
    setSaved("");
    setDeadline("");

    fetchGoals();
  };

  useEffect(() => {
    fetchGoals();
  }, []);

  return (
    <div className="goals-page">
      <h2>Goals</h2>

      {/* FORM */}
      <form className="goal-form" onSubmit={handleAdd}>
        <input
          placeholder="Goal Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <input
          type="number"
          placeholder="Target Amount"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          required
        />

        <input
          type="number"
          placeholder="Saved Amount"
          value={saved}
          onChange={(e) => setSaved(e.target.value)}
          required
        />

        <input
          type="date"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          required
        />

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <button type="submit">Add Goal</button>
      </form>

      {/* GOALS GRID */}
      <div className="goals-grid">
        {goals.map((goal) => (
          <GoalCard
                key={goal.id}
                goal={goal}
                onEdit={handleEditGoal}
                onToggleHalt={handleToggleHalt}
                />


        ))}
      </div>
    </div>
  );
};

export default Goals;
