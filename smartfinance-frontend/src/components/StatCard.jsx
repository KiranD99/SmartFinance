import "./StatCard.css";

const StatCard = ({
    title,
    value, 
    delta,
    deltaLabel = "from last month",
    isPositive = true,
    icon, 
}) => {
    return (
        <div className="stat-card">
            <div className="stat-card-header">
                <h4>{title}</h4>
                {icon && <span className="stat-icon">{icon}</span>}
            </div>

            <div className="stat-value">
                ₹{Number(value).toLocaleString()}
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