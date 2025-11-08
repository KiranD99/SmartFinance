import React from "react";
import { FaWallet } from "react-icons/fa";
import "./DashboardCards.css";

const DashboardCards = ({ accounts }) => {
  const totalBalance = accounts.reduce((acc, account) => acc + parseFloat(account.balance), 0);

  const cards = [
    {
      title: "Total Balance",
      value: `$${totalBalance.toLocaleString()}`,
      icon: <FaWallet className="card-icon" />,
      bgColor: "#10b981",
    },
  ];

  return (
    <div className="dashboard-cards">
      {cards.map((card) => (
        <div
          className="card"
          key={card.title}
          style={{ backgroundColor: card.bgColor }}
        >
          <div className="card-icon-wrapper">{card.icon}</div>
          <div className="card-info">
            <h3>{card.value}</h3>
            <p>{card.title}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default DashboardCards;
