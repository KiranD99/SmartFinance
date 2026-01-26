import { useState } from "react";
import api from "../api/api";
import "./AccountCard.css";

const AccountCard = ({ account, onDelete, onUpdate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [balance, setBalance] = useState(account.balance);

  const handleSave = async () => {
    try {
      const res = await api.patch(`accounts/${account.id}/`, {
        balance: Number(balance),
      });

      onUpdate(res.data); // update parent state
      setIsEditing(false);
    } catch (err) {
      console.error("Update failed:", err);
    }
  };

  return (
    <div className="account-card">
      <h3>{account.bank_name}</h3>

      {!isEditing ? (
        <p>₹ {Number(account.balance).toLocaleString()}</p>
      ) : (
        <input
          type="number"
          value={balance}
          onChange={(e) => setBalance(e.target.value)}
        />
      )}

      <div className="actions">
        {!isEditing ? (
          <button onClick={() => setIsEditing(true)}>Edit</button>
        ) : (
          <>
            <button onClick={handleSave}>Save</button>
            <button onClick={() => setIsEditing(false)}>Cancel</button>
          </>
        )}

        <button
          className="delete-btn"
          onClick={() => onDelete(account.id)}
        >
          Delete
        </button>
      </div>
    </div>
  );
};

export default AccountCard;
