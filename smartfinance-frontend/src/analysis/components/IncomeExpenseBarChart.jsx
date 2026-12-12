import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useEffect, useState } from "react";
import api from "../../api/api";
import IncomeExpenseTooltip from "./IncomeExpenseTooltip";
import "./IncomeExpenseBarChart.css";
import { formatINR } from "../../utils/currency";

const IncomeExpenseBarChart = () => {
  const [data, setData] = useState([]);

  useEffect(() => {
    api
      .get("analysis/transactions/income-expense-bar/")
      .then((res) => setData(res.data))
      .catch((err) => console.error(err));
  }, []);

  return (
    <div className="bar-chart-wrapper">
      <h3>Income vs Expense (Monthly)</h3>

      <ResponsiveContainer width="100%" height={350}>
        <BarChart data={data}>
          <XAxis dataKey="month" />
          <YAxis tickFormatter={formatINR} width={90} />

          {/* 🔥 KEY FIX */}
          <Tooltip
            shared={false}
            content={<IncomeExpenseTooltip />}
          />

          <Bar dataKey="income" fill="#22C55E" />
          <Bar dataKey="expense" fill="#EF4444" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default IncomeExpenseBarChart;
