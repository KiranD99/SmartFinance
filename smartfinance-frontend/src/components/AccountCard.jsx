import { useState } from "react";
import api from "../api/api";
import "./AccountCard.css";
import { formatINR } from "../utils/currency";
import { ACCOUNT_TYPES, TYPE_LABEL } from "../data/accountTypes";

const fmtUpdated = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : "not updated yet";

const AccountCard = ({ account, totalBalance, onDelete, onUpdate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({});
  const [error, setError] = useState("");

  const share = totalBalance > 0 ? Math.max(0, (Number(account.balance) / totalBalance) * 100) : 0;

  const startEdit = () => {
    setForm({
      bank_name: account.bank_name,
      account_type: account.account_type,
      last4: account.last4,
      balance: account.balance,
    });
    setError("");
    setIsEditing(true);
  };

  const handleSave = async () => {
    try {
      const res = await api.patch(`accounts/${account.id}/`, {
        ...form,
        balance: Number(form.balance),
      });
      onUpdate(res.data);
      setIsEditing(false);
    } catch (err) {
      const data = err.response?.data;
      setError(data ? Object.values(data).flat().join(" ") : "Could not save.");
    }
  };

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  return (
    <div className="account-card">
      {!isEditing ? (
        <>
          <div className="account-head">
            <h3>{account.bank_name}</h3>
            <span className="account-type">{TYPE_LABEL[account.account_type] || account.account_type}</span>
          </div>
          {account.last4 && <small className="account-number">A/c •••• {account.last4}</small>}

          <p className="account-balance">{formatINR(account.balance)}</p>

          <div className="account-share-bar">
            <div style={{ width: `${share}%` }} />
          </div>
          <small className="account-meta">
            {share.toFixed(0)}% of total · updated {fmtUpdated(account.updated_at)}
          </small>
        </>
      ) : (
        <div className="account-edit">
          <input name="bank_name" placeholder="Bank name" value={form.bank_name} onChange={change} />
          <select name="account_type" value={form.account_type} onChange={change}>
            {ACCOUNT_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t] || t}</option>)}
          </select>
          <input name="last4" maxLength={4} placeholder="Last 4 digits (optional)" value={form.last4} onChange={change} />
          <input type="number" step="0.01" name="balance" placeholder="Balance (₹)" value={form.balance} onChange={change} />
          {error && <small className="account-error">{error}</small>}
        </div>
      )}

      <div className="actions">
        {!isEditing ? (
          <button onClick={startEdit}>Update</button>
        ) : (
          <>
            <button onClick={handleSave}>Save</button>
            <button onClick={() => setIsEditing(false)}>Cancel</button>
          </>
        )}
        <button className="delete-btn" onClick={() => onDelete(account)}>Delete</button>
      </div>
    </div>
  );
};

export default AccountCard;
