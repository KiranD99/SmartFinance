import { PieChart, Pie, Tooltip, Cell } from "recharts";
import { useEffect, useState } from "react";
import api from "../../api/api";
import "./ExpenseDonutChart.css";

const COLORS = [
  "#6366F1", // indigo
  "#22C55E", // green
  "#FACC15", // yellow
  "#EF4444", // red
  "#06B6D4", // cyan
  "#A855F7", // purple
  "#F97316", // orange
  "#10B981", // teal
];

const ExpenseDonutChart = () => {
  const [data, setData] = useState([]);

  useEffect(() => {
    api
      .get("analysis/transactions/expense-donut/")
      .then((res) => setData(res.data.data))
      .catch((err) => console.error(err));
  }, []);

  if (!data.length) {
    return <p>No expense data available</p>;
  }

  return (
    <div className="donut-container">
      {/* Donut Chart */}
      <PieChart width={320} height={320}>
        <Pie
          data={data}
          dataKey="percentage"
          nameKey="category"
          cx="50%"
          cy="50%"
          innerRadius={90}
          outerRadius={130}
        >
          {data.map((_, index) => (
            <Cell
              key={index}
              fill={COLORS[index % COLORS.length]}
            />
          ))}
        </Pie>

        <Tooltip formatter={(value) => `${value}%`} />
      </PieChart>

      {/* Custom Legend */}
      <div className="donut-legend">
        {data.map((item, index) => (
          <div key={item.category} className="legend-item">
            <span
              className="legend-color"
              style={{ backgroundColor: COLORS[index % COLORS.length] }}
            />
            <span className="legend-text">{item.category}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ExpenseDonutChart;
