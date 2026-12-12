import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { useEffect, useState } from "react";
import api from "../../api/api";
import "./IncomeExpenseSavingsLineChart.css";
import { formatINR } from "../../utils/currency";

// Custom tooltip (separate per line)
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;

  const { dataKey, value } = payload[0];

  let labelText = "";
  if (dataKey === "income") labelText = "Income";
  if (dataKey === "expense") labelText = "Expense";
  if (dataKey === "net_savings")
    labelText = "Net Savings (Budget + Personal)";

  return (
    <div className="line-tooltip">
      <div className="tooltip-month">{label}</div>
      <div className={`tooltip-value ${dataKey}`}>
        {labelText}: {formatINR(value)}
      </div>
    </div>
  );
};

const IncomeExpenseSavingsLineChart = () => {
  const [data, setData] = useState([]);

  useEffect(() => {
    api
      .get("analysis/transactions/income-expense-savings-line/")
      .then((res) => setData(res.data))
      .catch((err) => console.error(err));
  }, []);

  return (
    <div className="line-chart-wrapper">
      <h3>Income vs Expense vs Net Savings</h3>

      <ResponsiveContainer width="100%" height={380}>
        <LineChart data={data}>
          <XAxis dataKey="month" />
          <YAxis tickFormatter={formatINR} width={90} />
          <Legend />

          {/* 🔥 IMPORTANT: separate hover */}
          <Tooltip shared={false} content={<CustomTooltip />} />

          {/* Expense */}
          <Line
            type="monotone"
            dataKey="expense"
            stroke="#EF4444"
            strokeWidth={3}
            dot={{ r: 4 }}
            activeDot={{ r: 6 }}
          />

          {/* Income */}
          <Line
            type="monotone"
            dataKey="income"
            stroke="#38BDF8"
            strokeWidth={3}
            dot={{ r: 4 }}
            activeDot={{ r: 6 }}
          />

          {/* Net Savings */}
          <Line
            type="monotone"
            dataKey="net_savings"
            stroke="#FACC15"
            strokeWidth={3}
            dot={{ r: 5 }}
            activeDot={{ r: 7 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

export default IncomeExpenseSavingsLineChart;
