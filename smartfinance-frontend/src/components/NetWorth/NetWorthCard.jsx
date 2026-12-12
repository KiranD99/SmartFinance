import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/api";
import { formatINR } from "../../utils/currency";
import "./NetWorthCard.css";

const NetWorthCard = ({ refreshKey }) => {
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get("analysis/dashboard/net-worth/");
        setData(res.data);
      } catch (err) {
        console.error("Net worth error:", err);
      }
    };
    load();
  }, [refreshKey]);

  if (!data) return null;
  const rows = [
    ["Assets (your share)", data.assets, "pos", "/assets"],
    ["Bank balances", data.bank_balances, "pos", "/accounts"],
    ["Investments", data.investments, "pos", "/investments"],
    ["Money others owe you", data.receivables, "pos", "/debts"],
    ["Loans & EMIs outstanding", data.loans_outstanding, "neg", "/loans"],
    ["Credit card dues", data.credit_card_dues, "neg", "/credit-cards"],
    ["Money you borrowed", data.borrowed, "neg", "/debts"],
  ];

  return (
    <>
      <div className="stat-card networth-card" onClick={() => setOpen(true)} role="button" tabIndex={0}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOpen(true)}>
        <div className="stat-card-header">
          <h4>Net Worth <span className="stat-edit-hint"> ⓘ details</span></h4>
        </div>
        <div className={`stat-value ${data.net_worth < 0 ? "negative-value" : ""}`}>{formatINR(data.net_worth)}</div>
        <div className="networth-sub">what you own minus what you owe</div>
      </div>

      {open && (
        <div className="income-modal-backdrop" onClick={() => setOpen(false)}>
          <div className="income-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Net worth</h3>
            <p>Based on the values you've entered. Assets are counted by your ownership share.</p>
            <ul className="networth-list">
              {rows.map(([label, value, kind, to]) => (
                <li key={label}>
                  <Link to={to} onClick={() => setOpen(false)}>{label}</Link>
                  <b className={kind}>{kind === "neg" ? "-" : "+"}{formatINR(value)}</b>
                </li>
              ))}
              <li className="total"><span>Net worth</span><b>{formatINR(data.net_worth)}</b></li>
            </ul>
            <div className="income-modal-actions">
              <button className="cancel" onClick={() => setOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default NetWorthCard;
