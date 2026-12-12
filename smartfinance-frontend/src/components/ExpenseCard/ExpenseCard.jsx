import { useState } from "react";
import api from "../../api/api";
import { formatINR } from "../../utils/currency";
import "../StatCard.css";
import "./ExpenseCard.css";

// Orange once what's left is 15% of the limit or less; red once the limit is exceeded.
const NEAR = 0.15;

const ExpenseCard = ({ title, spent, limit, inherited, personal, fixed, fixedPaid, month, onSaved }) => {
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");

  const hasLimit = limit !== null && limit !== undefined;
  const diff = hasLimit ? limit - spent : 0; // negative = over the limit
  const state = !hasLimit ? "none" : diff < 0 ? "over" : diff <= limit * NEAR ? "near" : "ok";

  const open = () => {
    setInput(hasLimit ? String(limit) : "");
    setError("");
    setEditing(true);
  };

  const save = async () => {
    const amount = input === "" ? 0 : Number(input); // empty = remove the limit
    if (Number.isNaN(amount) || amount < 0) {
      setError("Enter a valid amount in ₹");
      return;
    }
    try {
      const res = await api.put("analysis/dashboard/expense-limit/", { amount, month });
      onSaved(res.data);
      setEditing(false);
    } catch (err) {
      setError(err.response?.data?.error || "Could not save the limit");
    }
  };

  return (
    <>
      <div className={`stat-card clickable expense-card ${state}`} onClick={open} role="button" tabIndex={0}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && open()}>
        <div className="stat-card-header">
          <h4>{title}<span className="stat-edit-hint"> ✎ set limit</span></h4>
        </div>

        <div className="expense-rows">
          <div>
            <span className="expense-label">Spent</span>
            <span className="stat-value expense-spent">{formatINR(spent)}</span>
          </div>
          <div>
            <span className="expense-label">Limit</span>
            <span className="expense-limit">{hasLimit ? formatINR(limit) : "Not set"}</span>
          </div>
        </div>

        <div className="expense-split">
          <div><span>You spent</span><b>{formatINR(personal)}</b></div>
          <div><span>Fixed payments</span><b>{formatINR(fixed)}</b></div>
          {fixed > 0 && (
            <div className="expense-split-sub">
              <span>paid {formatINR(fixedPaid)}</span>
              <span>still to pay {formatINR(Math.max(fixed - fixedPaid, 0))}</span>
            </div>
          )}
        </div>

        {hasLimit ? (
          <div className="expense-diff">
            {diff < 0 ? `${formatINR(-diff)} over the limit` : `${formatINR(diff)} left`}
            {state === "near" && " - almost at your limit"}
          </div>
        ) : (
          <div className="expense-diff muted">Click to set how much you can spend this month</div>
        )}
        {inherited && hasLimit && <div className="expense-note">carried over from an earlier month</div>}
      </div>

      {editing && (
        <div className="income-modal-backdrop" onClick={() => setEditing(false)}>
          <div className="income-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Spending limit</h3>
            <p>
              {new Date(`${month}-01`).toLocaleString("en-IN", { month: "long", year: "numeric" })}
              {" "}- the most you plan to spend this month. Leave empty to remove it. Months you don't change keep this limit.
            </p>
            <input
              type="number"
              min="0"
              step="0.01"
              autoFocus
              placeholder="Limit (₹)"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && save()}
            />
            {error && <div className="income-modal-error">{error}</div>}
            <div className="income-modal-actions">
              <button className="cancel" onClick={() => setEditing(false)}>Cancel</button>
              <button className="save" onClick={save}>Save</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ExpenseCard;
