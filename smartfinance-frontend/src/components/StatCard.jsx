import "./StatCard.css";
import { formatINR } from "../utils/currency";

const StatCard = ({
    title,
    value, 
    delta,
    deltaLabel = "from last month",
    isPositive = true,
    icon, 
    onClick,
}) => {
    return (
        <div
            className={`stat-card${onClick ? " clickable" : ""}`}
            onClick={onClick}
            onKeyDown={onClick ? (e) => (e.key === "Enter" || e.key === " ") && onClick() : undefined}
            role={onClick ? "button" : undefined}
            tabIndex={onClick ? 0 : undefined}
        >
            <div className="stat-card-header">
                <h4>{title}{onClick && <span className="stat-edit-hint"> ✎ edit</span>}</h4>
                {icon && <span className="stat-icon">{icon}</span>}
            </div>

            <div className="stat-value">
                {formatINR(value)}
            </div>
            {delta!== null &&(
                <div className={`stat-delta ${isPositive ? "positive" : "negative"}`}>
                    {isPositive ? "▲" : "▼"} {Math.abs(delta)} {deltaLabel}
                </div>
            )}
        </div>
        )
}

export default StatCard;