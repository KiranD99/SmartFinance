import React, { useState, useEffect } from "react";
import "./NetSavingsCard.css";
import { formatINR } from "../../utils/currency";

const NetSavingsCard = ({ monthlyIncome, monthlyExpense, previousIncome = 0, previousExpense = 0 }) => {
  const [netSavings, setNetSavings] = useState(0);
  const [growth, setGrowth] = useState(null);

  useEffect(() => {
    const currentSavings = monthlyIncome - monthlyExpense;
    setNetSavings(currentSavings);

    // Calculate growth compared to previous month
    const prevSavings = previousIncome - previousExpense;
    if (prevSavings !== 0) {
      const percentGrowth = ((currentSavings - prevSavings) / Math.abs(prevSavings)) * 100;
      setGrowth(percentGrowth.toFixed(2));
    } else {
      setGrowth(null);
    }
  }, [monthlyIncome, monthlyExpense, previousIncome, previousExpense]);

  return (
    <div className="savings-card">
      <h3>Net Savings</h3>
      <p className={`savings-amount ${netSavings >= 0 ? "positive" : "negative"}`}>
        {formatINR(netSavings)}
      </p>

      {growth !== null && (
        <p className={`savings-growth ${growth >= 0 ? "positive" : "negative"}`}>
          {growth >= 0 ? "▲" : "▼"} {Math.abs(growth)}% compared to last month
        </p>
      )}
    </div>
  );
};

export default NetSavingsCard;
