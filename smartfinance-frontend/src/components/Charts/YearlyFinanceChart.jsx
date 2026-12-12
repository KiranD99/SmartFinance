import React, { useEffect, useState } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { formatINR } from "../../utils/currency";

const YearlyFinanceChart = () => {
  const [chartData, setChartData] = useState([]);

  useEffect(() => {
    const incomes = JSON.parse(localStorage.getItem("monthlyIncomes")) || [];
    const expenses = JSON.parse(localStorage.getItem("monthlyExpenses")) || [];

    // Merge months
    const months = Array.from(new Set([...incomes.map(i => i.month), ...expenses.map(e => e.month)])).sort();
    const data = months.map(month => {
      const income = incomes.find(i => i.month === month)?.amount || 0;
      const expense = expenses.find(e => e.month === month)?.amount || 0;
      return { month, income, expense, net: income - expense };
    });

    setChartData(data);
  }, []);

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={chartData} margin={{ top: 20, right: 30, bottom: 20, left: 0 }}>
        <XAxis dataKey="month" />
        <YAxis tickFormatter={formatINR} width={90} />
        <Tooltip />
        <Legend />
        <Line type="monotone" dataKey="income" stroke="#2196f3" />
        <Line type="monotone" dataKey="expense" stroke="#ef5350" />
        <Line type="monotone" dataKey="net" stroke="#66bb6a" />
      </LineChart>
    </ResponsiveContainer>
  );
};

export default YearlyFinanceChart;
