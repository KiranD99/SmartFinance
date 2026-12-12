import { useState } from "react";
import "./GoalCard.css";
import { FaEdit, FaPause, FaPlay, FaTrash } from "react-icons/fa";
import { formatINR } from "../utils/currency";

const fmtDate = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const GoalCard = ({ goal, onEdit, onToggleHalt, onDelete, onAddSavings }) => {
  const {
    name, category, notes, target_amount, saved_amount, remaining_amount, deadline,
    progress_percent, days_left, status, is_halted, contributions,
  } = goal;

  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const achieved = status === "Achieved";

  const submit = async (sign) => {
    const value = Number(amount);
    if (!value || value <= 0) {
      setMsg("Enter an amount");
      return;
    }
    const err = await onAddSavings(goal, sign * value, note);
    if (err) setMsg(err);
    else {
      setAmount("");
      setNote("");
      setMsg("");
    }
  };

  return (
    <div className={`goal-card ${status.toLowerCase()}`}>
      <div className="goal-header">
        <h3>{name}</h3>
        <div className="goal-header-actions">
          <span className={`status ${status.toLowerCase()}`}>{status}</span>
          <FaEdit className="goal-icon edit-icon" title="Edit goal" onClick={() => onEdit(goal)} />
          {!achieved &&
            (is_halted ? (
              <FaPlay className="goal-icon resume-icon" title="Resume goal" onClick={() => onToggleHalt(goal)} />
            ) : (
              <FaPause className="goal-icon halt-icon" title="Pause goal" onClick={() => onToggleHalt(goal)} />
            ))}
          <FaTrash className="goal-icon delete-icon" title="Delete goal" onClick={() => onDelete(goal)} />
        </div>
      </div>

      <p className="category">{category || "Uncategorised"}</p>
      {notes && <p className="goal-notes">{notes}</p>}

      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${Math.min(progress_percent, 100)}%` }} />
      </div>
      <div className="progress-info">
        <span>{progress_percent}%</span>
        <span>{formatINR(saved_amount)} / {formatINR(target_amount)}</span>
      </div>

      <div className="goal-figures">
        <div>
          <small>Saved up until now</small>
          <b>{formatINR(saved_amount)}</b>
        </div>
        <div>
          <small>Still needed</small>
          <b>{achieved ? "Done 🎉" : formatINR(remaining_amount)}</b>
        </div>
      </div>

      <div className="goal-footer">
        <span>{deadline ? `Target date: ${fmtDate(deadline)}` : "No target date"}</span>
        {deadline && !achieved && (
          <span>
            {days_left >= 0 ? `${days_left} days left` : `${Math.abs(days_left)} days overdue`}
          </span>
        )}
      </div>

      {!achieved && (
        <div className="goal-save">
          <div className="goal-save-row">
            <input
              type="number" min="0" step="0.01" placeholder="Amount (₹)"
              value={amount} onChange={(e) => setAmount(e.target.value)}
            />
            <input
              type="text" maxLength={100} placeholder="Note (optional)"
              value={note} onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <div className="goal-save-row">
            <button className="add" onClick={() => submit(1)}>+ Add savings</button>
            <button onClick={() => submit(-1)}>Withdraw</button>
          </div>
          {msg && <small className="goal-msg">{msg}</small>}
        </div>
      )}

      {contributions.length > 0 && (
        <div className="goal-history">
          <button className="link" onClick={() => setShowHistory(!showHistory)}>
            {showHistory ? "Hide" : "Show"} history ({contributions.length})
          </button>
          {showHistory && (
            <ul>
              {contributions.map((c) => (
                <li key={c.id}>
                  <span>{fmtDate(c.date)}{c.note && ` · ${c.note}`}</span>
                  <b className={Number(c.amount) < 0 ? "neg" : "pos"}>
                    {Number(c.amount) < 0 ? "-" : "+"}{formatINR(Math.abs(c.amount))}
                  </b>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default GoalCard;
