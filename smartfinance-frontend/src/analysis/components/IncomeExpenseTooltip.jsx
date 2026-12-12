import { formatINR } from "../../utils/currency";
const IncomeExpenseTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;

  const { dataKey, value, payload: row } = payload[0];

  return (
    <div
      style={{
        background: "#fff",
        padding: "12px",
        borderRadius: "8px",
        boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
        fontSize: "13px",
      }}
    >
      <strong>{label}</strong>

      {dataKey === "income" && (
        <div style={{ color: "#22C55E", marginTop: 6 }}>
          Income: {formatINR(value)}
        </div>
      )}

      {dataKey === "expense" && (
        <div style={{ color: "#EF4444", marginTop: 6 }}>
          Expense: {formatINR(value)}
          <br />
          Used:{" "}
          {row.income > 0
            ? ((row.expense / row.income) * 100).toFixed(2)
            : 0}
          % of income
        </div>
      )}
    </div>
  );
};

export default IncomeExpenseTooltip;
