import { useState, useEffect } from "react";
import api from "../api/api";
import { formatINR } from "../utils/currency";
import "./Rentals.css";

const CATEGORIES = [
  ["Furniture", "Furniture"],
  ["Vehicle", "Vehicle (car / bike)"],
  ["Electronics", "Electronics"],
  ["Appliances", "Appliances"],
  ["Equipment", "Equipment / tools"],
  ["Property", "Property / space"],
  ["Clothing", "Clothing / costume"],
  ["Other", "Other"],
];
const UNITS = [
  ["hourly", "Per hour"],
  ["daily", "Per day"],
  ["monthly", "Per month"],
  ["yearly", "Per year"],
];
const UNIT_WORD = { hourly: "hour", daily: "day", monthly: "month", yearly: "year" };
const EMPTY = {
  name: "", category: "Furniture", provider: "", rate_amount: "", rate_unit: "monthly",
  start: "", end: "", deposit: "", notes: "",
};

const pad = (n) => String(n).padStart(2, "0");
// ISO string -> value for <input type="date"> or "datetime-local" (browser-local time)
const toInput = (iso, withTime) => {
  if (!iso) return "";
  const d = new Date(iso);
  const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return withTime ? `${day}T${pad(d.getHours())}:${pad(d.getMinutes())}` : day;
};
// input value -> ISO. Date-only: start = start of day, end = end of that day (inclusive).
const toIso = (value, isEnd, withTime) => {
  if (!value) return null;
  if (withTime) return new Date(value).toISOString();
  return new Date(`${value}T${isEnd ? "23:59:59" : "00:00:00"}`).toISOString();
};
const changeUnitValue = (value, toTime) => {
  if (!value) return value;
  return toTime ? (value.length === 10 ? `${value}T09:00` : value) : value.slice(0, 10);
};
const fmt = (iso, withTime) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
const durationText = (hours) => {
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"}`;
  const days = Math.round(hours / 24);
  return days < 90 ? `${days} days` : `${Math.round(days / 30.4)} months`;
};

const Rentals = () => {
  const [rentals, setRentals] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");
  const [openHistory, setOpenHistory] = useState(null);

  const withTime = form.rate_unit === "hourly";

  const fetchRentals = async () => {
    try {
      const res = await api.get("rentals/");
      setRentals(res.data);
    } catch (err) {
      console.error("Error fetching rentals:", err);
    }
  };
  useEffect(() => {
    fetchRentals();
  }, []);

  const closeForm = () => {
    setShowForm(false);
    setEditId(null);
    setForm(EMPTY);
    setError("");
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const changeUnit = (e) => {
    const unit = e.target.value;
    const toTime = unit === "hourly";
    setForm({
      ...form,
      rate_unit: unit,
      start: changeUnitValue(form.start, toTime),
      end: changeUnitValue(form.end, toTime),
    });
  };

  const save = async () => {
    if (!form.name.trim() || !form.rate_amount || !form.start) {
      setError("Item name, rate and start are required.");
      return;
    }
    const payload = {
      name: form.name.trim(),
      category: form.category,
      provider: form.provider,
      rate_amount: Number(form.rate_amount),
      rate_unit: form.rate_unit,
      start_at: toIso(form.start, false, withTime),
      end_at: toIso(form.end, true, withTime),
      deposit: Number(form.deposit || 0),
      notes: form.notes,
    };
    try {
      if (editId) await api.patch(`rentals/${editId}/`, payload);
      else await api.post("rentals/", payload);
      closeForm();
      fetchRentals();
    } catch (err) {
      const data = err.response?.data;
      setError(data ? Object.values(data).flat().join(" ") : "Could not save the rental.");
    }
  };

  const startEdit = (r) => {
    const t = r.rate_unit === "hourly";
    setEditId(r.id);
    setForm({
      name: r.name, category: r.category, provider: r.provider, rate_amount: r.rate_amount,
      rate_unit: r.rate_unit, start: toInput(r.start_at, t), end: toInput(r.end_at, t),
      deposit: Number(r.deposit) || "", notes: r.notes,
    });
    setError("");
    setShowForm(true);
  };

  const markReturned = async (r) => {
    if (!window.confirm(`Mark "${r.name}" as returned now? Its cost is fixed up to this moment.`)) return;
    try {
      await api.post(`rentals/${r.id}/mark-returned/`);
      fetchRentals();
    } catch (err) {
      alert(err.response?.data?.error || "Could not update the rental.");
    }
  };

  const payRent = async (r, month, undo) => {
    try {
      await api.post(`rentals/${r.id}/${undo ? "undo-payment" : "mark-paid"}/`, { month });
      fetchRentals();
    } catch (err) {
      alert(err.response?.data?.error || "Could not update the payment.");
    }
  };

  const toggleDeposit = async (r) => {
    try {
      await api.patch(`rentals/${r.id}/`, { deposit_refunded: !r.deposit_refunded });
      fetchRentals();
    } catch (err) {
      console.error(err);
    }
  };

  const remove = async (r) => {
    if (!window.confirm(`Delete "${r.name}"?`)) return;
    try {
      await api.delete(`rentals/${r.id}/`);
      fetchRentals();
    } catch (err) {
      console.error(err);
    }
  };

  const active = rentals.filter((r) => r.status === "Active");
  const runRate = active.reduce((t, r) => t + Number(r.monthly_equivalent || 0), 0);
  const depositsHeld = rentals
    .filter((r) => !r.deposit_refunded)
    .reduce((t, r) => t + Number(r.deposit), 0);
  const spent = rentals.reduce((t, r) => t + Number(r.cost_to_date), 0);
  const shown = filter === "All" ? rentals : rentals.filter((r) => r.status === filter);

  return (
    <div className="rentals-page">
      <h1>Rentals</h1>
      <p>Furniture, cars and anything else you rent - by the hour, day, month or year.</p>

      <div className="rental-summary">
        <div><span>Active rentals</span><b>{active.length}</b></div>
        <div><span>Ongoing rent per month</span><b>{formatINR(runRate)}</b><small>hourly rentals excluded</small></div>
        <div><span>Deposits held</span><b>{formatINR(depositsHeld)}</b></div>
        <div><span>Total rent (all rentals)</span><b>{formatINR(spent)}</b></div>
      </div>

      <div className="rental-toolbar">
        <button className="add-rental-btn" onClick={() => (showForm ? closeForm() : setShowForm(true))}>
          {showForm ? "Cancel" : "+ Add Rental"}
        </button>
        <div className="rental-filters">
          {["All", "Active", "Upcoming", "Ended"].map((f) => (
            <button key={f} className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>{f}</button>
          ))}
        </div>
      </div>

      {showForm && (
        <div className="rental-form">
          <h3>{editId ? "Edit rental" : "New rental"}</h3>
          <div className="rental-form-grid">
            <label>Item *
              <input name="name" placeholder="e.g. 3-seater sofa, Swift Dzire" value={form.name} onChange={handleChange} />
            </label>
            <label>Category
              <select name="category" value={form.category} onChange={handleChange}>
                {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label>Rented from
              <input name="provider" placeholder="e.g. Furlenco, a friend" value={form.provider} onChange={handleChange} />
            </label>
            <label>Rate unit
              <select name="rate_unit" value={form.rate_unit} onChange={changeUnit}>
                {UNITS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label>Rate per {UNIT_WORD[form.rate_unit]} (₹) *
              <input type="number" min="0" step="0.01" name="rate_amount" value={form.rate_amount} onChange={handleChange} />
            </label>
            <label>Security deposit (₹)
              <input type="number" min="0" step="0.01" name="deposit" value={form.deposit} onChange={handleChange} />
            </label>
            <label>Start *
              <input type={withTime ? "datetime-local" : "date"} name="start" value={form.start} onChange={handleChange} />
            </label>
            <label>End <small>(leave empty if ongoing{withTime ? "" : "; last day is included"})</small>
              <input type={withTime ? "datetime-local" : "date"} name="end" value={form.end} onChange={handleChange} />
            </label>
          </div>
          <label>Notes
            <input name="notes" maxLength={255} placeholder="optional" value={form.notes} onChange={handleChange} />
          </label>
          <small className="rental-hint">
            Billing counts every started {UNIT_WORD[form.rate_unit]}: e.g. {form.rate_unit === "hourly"
              ? "61 minutes bills 2 hours."
              : form.rate_unit === "daily" ? "26 hours bills 2 days."
              : form.rate_unit === "monthly" ? "35 days bills 2 months." : "13 months bills 2 years."}
          </small>
          {error && <div className="rental-error">{error}</div>}
          <button className="save-rental-btn" onClick={save}>{editId ? "Save changes" : "Save rental"}</button>
        </div>
      )}

      {shown.length === 0 && <p>{rentals.length === 0 ? "No rentals yet." : `No ${filter.toLowerCase()} rentals.`}</p>}

      <div className="rental-list">
        {shown.map((r) => {
          const t = r.rate_unit === "hourly";
          return (
            <div className={`rental-card st-${r.status.toLowerCase()}`} key={r.id}>
              <div className="rental-head">
                <div>
                  <h3>{r.name}</h3>
                  <small>{r.category}{r.provider && ` · ${r.provider}`}</small>
                </div>
                <span className="rental-badge">{r.status}</span>
              </div>

              <p className="rental-rate">
                {formatINR(r.rate_amount)}<span>/{UNIT_WORD[r.rate_unit]}</span>
              </p>

              <dl className="rental-stats">
                <div><dt>Start</dt><dd>{fmt(r.start_at, t)}</dd></div>
                <div><dt>End</dt><dd>{r.end_at ? fmt(r.end_at, t) : "Ongoing"}</dd></div>
                {r.status !== "Upcoming" && (
                  <div><dt>Duration</dt><dd>{durationText(r.duration_hours)}</dd></div>
                )}
                <div>
                  <dt>{r.end_at ? "Total cost" : "Cost so far"}</dt>
                  <dd>{formatINR(r.cost_to_date)}<br /><small>{r.periods_billed} {UNIT_WORD[r.rate_unit]}{r.periods_billed === 1 ? "" : "s"} billed</small></dd>
                </div>
                {r.next_billing && (
                  <div><dt>Next charge</dt><dd>{fmt(r.next_billing, false)}</dd></div>
                )}
                {Number(r.deposit) > 0 && (
                  <div><dt>Deposit</dt><dd>{formatINR(r.deposit)}<br /><small>{r.deposit_refunded ? "refunded" : "held"}</small></dd></div>
                )}
              </dl>
              {r.notes && <small className="rental-notes">{r.notes}</small>}

              {(() => {
                // Show one payment at a time: the earliest unpaid; once it's paid, the next one pops up.
                const next = r.rent_schedule.find((p) => !p.paid);
                const shownPay = next || r.rent_schedule[r.rent_schedule.length - 1];
                if (!shownPay) return null;
                return (
                  <div className="rental-rent">
                    <b>{next ? "Rent to pay" : "Rent - all paid up"}</b>
                    <div className={`rental-rent-row ${shownPay.paid ? "paid" : ""}`}>
                      <span>
                        {new Date(`${shownPay.month}-01`).toLocaleString("en-IN", { month: "long", year: "numeric" })}
                        {" · "}due {fmt(shownPay.due_date, false)}
                        <br />
                        <strong>{shownPay.paid ? "✓ Paid " : ""}{formatINR(shownPay.amount)}</strong>
                      </span>
                      {shownPay.paid ? (
                        <button onClick={() => payRent(r, shownPay.month, true)}>Undo</button>
                      ) : (
                        <button className="pay" onClick={() => payRent(r, shownPay.month, false)}>Mark paid</button>
                      )}
                    </div>
                  </div>
                );
              })()}

              {r.payments.length > 0 && (
                <div className="rental-history">
                  <button className="link" onClick={() => setOpenHistory(openHistory === r.id ? null : r.id)}>
                    {openHistory === r.id ? "Hide" : "Show"} payment history ({r.payments.length})
                  </button>
                  {openHistory === r.id && (
                    <ul>
                      {r.payments.map((p) => (
                        <li key={p.id}>
                          <span>Due {fmt(p.due_date, false)} · paid {fmt(p.paid_on, false)}</span>
                          <b>{formatINR(p.amount)}</b>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div className="rental-actions">
                {r.status === "Active" && <button className="pay" onClick={() => markReturned(r)}>Mark returned</button>}
                {Number(r.deposit) > 0 && (
                  <button onClick={() => toggleDeposit(r)}>
                    {r.deposit_refunded ? "Deposit not refunded" : "Deposit refunded"}
                  </button>
                )}
                <button onClick={() => startEdit(r)}>Edit</button>
                <button className="danger" onClick={() => remove(r)}>Delete</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Rentals;
