import React from "react";
import "./AccountCard.css";

const AccountCard = ({ bankName, balance }) => {
  return (
    <div className="account-card">
      <h3>{bankName}</h3>
      <p>Balance: ${balance.toLocaleString()}</p>
    </div>
  );
};

export default AccountCard;
