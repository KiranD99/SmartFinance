import { useEffect, useState, useCallback } from "react";
import api from "../../api/api";
import { formatINR } from "../../utils/currency";
import "./PaymentsDueCard.css";

const monthName = (ym) =>
  new Date(`${ym}-01`).toLocaleString("en-IN", { month: "short", year: "numeric" });
const fmtDay = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

const PaymentsDueCard = ({ onChanged }) => {
  const [data, setData] = useState(null);
  const [which, setWhich] = useState("this_month");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await api.get("analysis/dashboard/payments-due/");
      setData(res.data);
    } catch (err) {
      console.error("Payments due error:", err);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) return null;
  const m = data[which];
  const pct = m.total > 0 ? Math.min((m.paid / m.total) * 100, 100) : 0;

  const act = async (item, undo) => {
    setBusy(true);
    setError("");
    try {
      const base = { loan: `loans/${item.id}`, rental: `rentals/${item.id}`, insurance: `planner/insurance/${item.id}`, subscription: `subscriptions/${item.id}` }[item.kind];
      if (item.kind === "loan") {
        await api.post(`${base}/${undo ? "undo-payment" : "mark-paid"}/`);
      } else {
        await api.post(`${base}/${undo ? "undo-payment" : "mark-paid"}/`, { month: m.month });
      }
      await load();
      onChanged?.(); // expenses changed too
    } catch (err) {
      setError(err.response?.data?.error || "Could not update the payment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="stat-card due-card" onClick={() => setOpen(true)} role="button" tabIndex={0}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOpen(true)}>
        <div className="stat-card-header">
          <h4>Must Pay <span className="stat-edit-hint"> ⓘ details</span></h4>
          <div className="due-switch" onClick={(e) => e.stopPropagation()}>
            <button className={which === "this_month" ? "on" : ""} onClick={() => setWhich("this_month")}>This month</button>
            <button className={which === "next_month" ? "on" : ""} onClick={() => setWhich("next_month")}>Next month</button>
          </div>
        </div>

        <div className="stat-value">{formatINR(m.remaining)}</div>
        <div className="due-sub">
          {m.items.length === 0
            ? `Nothing due in ${monthName(m.month)}`
            : m.remaining === 0
              ? `All paid for ${monthName(m.month)} ✓`
              : `still to pay · ${formatINR(m.paid)} of ${formatINR(m.total)} paid`}
        </div>
        <div className="due-bar"><div style={{ width: `${pct}%` }} /></div>
      </div>

      {open && (
        <div className="income-modal-backdrop" onClick={() => setOpen(false)}>
          <div className="income-modal due-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Payments due - {monthName(m.month)}</h3>
            <p>
              Loan/EMI instalments, rent, insurance premiums and subscriptions. Paying one reduces this amount and adds
              an entry to Transactions. Your Expenses card already counts every item here, paid or not.
            </p>

            {m.items.length === 0 && <p>Nothing due this month.</p>}
            <ul className="due-list">
              {m.items.map((item) => (
                <li key={`${item.kind}-${item.id}`} className={item.paid ? "paid" : ""}>
                  <div>
                    <b>{item.name}</b>
                    <small>{item.label} · due {fmtDay(item.due_date)}{item.hint && ` · ${item.hint}`}</small>
                  </div>
                  <div className="due-right">
                    <span>{item.paid ? "✓ " : ""}{formatINR(item.amount)}</span>
                    {item.can_pay && <button className="save" disabled={busy} onClick={() => act(item, false)}>Mark paid</button>}
                    {item.can_undo && <button className="cancel" disabled={busy} onClick={() => act(item, true)}>Undo</button>}
                  </div>
                </li>
              ))}
            </ul>

            {which === "this_month" && m.overdue.count > 0 && (
              <small className="due-overdue">
                Plus {m.overdue.count} earlier EMI(s) not marked paid ({formatINR(m.overdue.amount)}) - not included above.
                Mark them paid on the Loans &amp; EMIs page, or fix the loan's start date if they're already settled.
              </small>
            )}
            {error && <div className="income-modal-error">{error}</div>}
            <div className="income-modal-actions">
              <button className="cancel" onClick={() => setOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default PaymentsDueCard;
