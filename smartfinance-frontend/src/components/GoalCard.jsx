import "./GoalCard.css";
import { FaEdit, FaPause, FaPlay } from "react-icons/fa";

const GoalCard = ({ goal, onEdit, onToggleHalt }) => {
  const {
    name,
    category,
    target_amount,
    saved_amount,
    deadline,
    progress_percent,
    days_left,
    status,
    is_halted,
  } = goal;

  return (
    <div className="goal-card">
      {/* Header */}
      <div className="goal-header">
        <h3>{name}</h3>

        <div className="goal-header-actions">
          <span className={`status ${status}`}>{status}</span>

          {/* Edit icon */}
          <FaEdit
            className="goal-icon edit-icon"
            title="Edit Goal"
            onClick={() => onEdit?.(goal)}
          />

          {/* Halt / Resume icon */}
          {is_halted ? (
            <FaPlay
              className="goal-icon resume-icon"
              title="Resume Goal"
              onClick={() => onToggleHalt?.(goal)}
            />
          ) : (
            <FaPause
              className="goal-icon halt-icon"
              title="Halt Goal"
              onClick={() => onToggleHalt?.(goal)}
            />
          )}
        </div>
      </div>

      {/* Category */}
      <p className="category">{category}</p>

      {/* Progress bar */}
      <div className="progress-bar">
        <div
          className="progress-fill"
          style={{ width: `${Math.min(progress_percent, 100)}%` }}
        />
      </div>

      {/* Progress info */}
      <div className="progress-info">
        <span>{progress_percent}%</span>
        <span>
          ₹ {Number(saved_amount).toLocaleString()} / ₹{" "}
          {Number(target_amount).toLocaleString()}
        </span>
      </div>

      {/* Footer */}
      <div className="goal-footer">
        <span>Deadline: {deadline}</span>
        <span>
          {days_left >= 0
            ? `${days_left} days left`
            : `${Math.abs(days_left)} days overdue`}
        </span>
      </div>
    </div>
  );
};

export default GoalCard;
