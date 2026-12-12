import { useState, useEffect } from "react";
import api from "../../api/api";
import "./Subscriptions.css";
import { formatINR } from "../../utils/currency";
import { CATALOG, findPlatform } from "../../data/subscriptionCatalog";

const EMPTY = {
  name: "",
  plan_name: "",
  category: "",
  billing_cycle: "monthly",
  amount: "",
  renewal_date: "",
};
const CUSTOM = "__custom__";

const fmtDate = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const renewText = (days) => (days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`);

const Subscriptions = () => {
  const [subs, setSubs] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [planKey, setPlanKey] = useState(""); // selected suggested plan index, or CUSTOM
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");
  const [openHistory, setOpenHistory] = useState(null);

  const platform = findPlatform(form.name);
  const plans = platform?.plans || [];

  const fetchSubs = async () => {
    try {
      const res = await api.get("subscriptions/");
      setSubs(res.data);
    } catch (err) {
      console.error("Error fetching subscriptions:", err);
    }
  };

  useEffect(() => {
    fetchSubs();
  }, []);

  const closeForm = () => {
    setShowForm(false);
    setEditId(null);
    setForm(EMPTY);
    setPlanKey("");
    setError("");
  };

  const onPlatformChange = (value) => {
    const p = findPlatform(value);
    setForm({ ...form, name: value, category: p?.category || "", plan_name: "", amount: "" });
    setPlanKey(p && p.plans.length === 0 ? CUSTOM : "");
  };

  const onPlanChange = (key) => {
    setPlanKey(key);
    if (key === CUSTOM || key === "") {
      setForm({ ...form, plan_name: "", amount: "" });
      return;
    }
    const plan = plans[Number(key)];
    setForm({ ...form, plan_name: plan.name, amount: plan.price, billing_cycle: plan.cycle });
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const save = async () => {
    if (!form.name.trim() || !form.amount || !form.renewal_date) {
      setError("Platform, amount and renewal date are required.");
      return;
    }
    const payload = { ...form, name: form.name.trim(), amount: Number(form.amount) };
    try {
      if (editId) await api.put(`subscriptions/${editId}/`, payload);
      else await api.post("subscriptions/", payload);
      closeForm();
      fetchSubs();
    } catch (err) {
      const data = err.response?.data;
      setError(data ? Object.values(data).flat().join(" ") : "Could not save the subscription.");
    }
  };

  const startEdit = (sub) => {
    setEditId(sub.id);
    setForm({
      name: sub.name,
      plan_name: sub.plan_name,
      category: sub.category,
      billing_cycle: sub.billing_cycle,
      amount: sub.amount,
      renewal_date: sub.renewal_date,
    });
    setPlanKey(CUSTOM);
    setError("");
    setShowForm(true);
  };

  const remove = async (sub) => {
    if (!window.confirm(`Delete ${sub.name}?`)) return;
    try {
      await api.delete(`subscriptions/${sub.id}/`);
      fetchSubs();
    } catch (err) {
      console.error("Error deleting subscription:", err);
    }
  };

  const payRenewal = async (sub, month, undo) => {
    try {
      await api.post(`subscriptions/${sub.id}/${undo ? "undo-payment" : "mark-paid"}/`, { month });
      fetchSubs();
    } catch (err) {
      alert(err.response?.data?.error || "Could not update the payment.");
    }
  };

  const cancelSub = async (sub) => {
    if (!window.confirm(`Cancel ${sub.name}? It stops renewing and leaves your totals. Payments already recorded are kept.`)) return;
    try {
      await api.post(`subscriptions/${sub.id}/cancel/`);
      fetchSubs();
    } catch (err) {
      alert(err.response?.data?.error || "Could not cancel.");
    }
  };

  const pauseSub = async (sub) => {
    if (!window.confirm(`Pause ${sub.name}? It stops renewing and leaves your totals until you resume it. Payments already recorded are kept.`)) return;
    try {
      await api.post(`subscriptions/${sub.id}/pause/`);
      fetchSubs();
    } catch (err) {
      alert(err.response?.data?.error || "Could not pause.");
    }
  };

  const resumeSub = async (sub) => {
    const today = new Date();
    const def = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const date = window.prompt(`Resume ${sub.name}. When does billing restart? (YYYY-MM-DD)`, def);
    if (date === null) return;
    try {
      await api.post(`subscriptions/${sub.id}/resume/`, { renewal_date: date.trim() });
      fetchSubs();
    } catch (err) {
      alert(err.response?.data?.error || "Could not resume.");
    }
  };

  const reactivate = async (sub) => {
    try {
      await api.post(`subscriptions/${sub.id}/reactivate/`);
      fetchSubs();
    } catch (err) {
      alert(err.response?.data?.error || "Could not reactivate.");
    }
  };

  const active = subs.filter((s) => s.status === "Active");
  const sumAmount = (list) => list.reduce((t, s) => t + Number(s.amount), 0);
  const monthlyPlans = sumAmount(active.filter((s) => s.billing_cycle === "monthly"));
  const yearlyPlans = sumAmount(active.filter((s) => s.billing_cycle === "yearly"));
  const perYear = active.reduce((t, s) => t + Number(s.yearly_cost), 0);
  // Actually still to pay this calendar month (yearly plans only appear in the month they renew)
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const toPayThisMonth = active.reduce(
    (t, s) =>
      t + s.payment_schedule.filter((p) => p.month === thisMonth && !p.paid).reduce((a, p) => a + Number(p.amount), 0),
    0
  );
  const shown = filter === "All" ? subs : subs.filter((s) => s.status === filter);

  return (
    <div className="subscriptions-page">
      <h1>Subscriptions</h1>

      <div className="sub-summary">
        <div><span>Active subscriptions</span><b>{active.length}</b></div>
        <div><span>Monthly plans</span><b>{formatINR(monthlyPlans)}</b><small>per month</small></div>
        <div><span>Yearly plans</span><b>{formatINR(yearlyPlans)}</b><small>per year - not counted monthly</small></div>
        <div><span>Total per year</span><b>{formatINR(perYear)}</b></div>
        <div><span>Still to pay this month</span><b>{formatINR(toPayThisMonth)}</b></div>
      </div>

      <div className="sub-toolbar">
        <button className="add-sub-btn" onClick={() => (showForm ? closeForm() : setShowForm(true))}>
          {showForm ? "Cancel" : "+ Add Subscription"}
        </button>
        <div className="sub-filters">
          {["All", "Active", "Paused", "Cancelled"].map((f) => (
            <button key={f} className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>{f}</button>
          ))}
        </div>
      </div>

      {showForm && (
        <div className="sub-form">
          <h3>{editId ? "Edit subscription" : "New subscription"}</h3>

          <label>
            Platform <small>(type to search {CATALOG.length}+ platforms, or type any other name)</small>
            <input
              list="platform-options"
              name="name"
              placeholder="e.g. Netflix, or your own platform"
              value={form.name}
              onChange={(e) => onPlatformChange(e.target.value)}
              autoComplete="off"
            />
            <datalist id="platform-options">
              {CATALOG.map((p) => (
                <option key={p.name} value={p.name}>{p.category}</option>
              ))}
            </datalist>
          </label>

          {form.name && !platform && (
            <small className="sub-hint">Not in the list - enter its plan name and amount below.</small>
          )}

          {plans.length > 0 && (
            <label>
              Available plans <small>(approximate prices - confirm with the platform)</small>
              <select value={planKey} onChange={(e) => onPlanChange(e.target.value)}>
                <option value="">Select a plan…</option>
                {plans.map((p, i) => (
                  <option key={i} value={i}>
                    {p.name} - {formatINR(p.price)}/{p.cycle === "monthly" ? "month" : "year"}
                  </option>
                ))}
                <option value={CUSTOM}>Other / enter manually</option>
              </select>
            </label>
          )}

          <div className="sub-form-grid">
            <label>Plan name <small>(optional)</small>
              <input name="plan_name" placeholder="e.g. Premium" value={form.plan_name} onChange={handleChange} />
            </label>
            <label>Billing
              <select name="billing_cycle" value={form.billing_cycle} onChange={handleChange}>
                <option value="monthly">Monthly plan</option>
                <option value="yearly">Yearly plan</option>
              </select>
            </label>
            <label>Amount per {form.billing_cycle === "monthly" ? "month" : "year"} (₹)
              <input type="number" min="0" step="0.01" name="amount" value={form.amount} onChange={handleChange} />
            </label>
            <label>Renewal date <small>(next or a past billing date)</small>
              <input type="date" name="renewal_date" value={form.renewal_date} onChange={handleChange} />
            </label>
          </div>

          {error && <div className="sub-error">{error}</div>}
          <button className="save-sub-btn" onClick={save}>{editId ? "Save changes" : "Save subscription"}</button>
        </div>
      )}

      {shown.length === 0 && <p>{subs.length === 0 ? "No subscriptions yet." : `No ${filter.toLowerCase()} subscriptions.`}</p>}

      <div className="sub-list">
        {shown.map((sub) => (
          <div className={`sub-card ${sub.status.toLowerCase()}`} key={sub.id}>
            <div className="sub-head">
              <h3>{sub.name}</h3>
              <span className={`sub-cycle ${sub.status !== "Active" ? sub.status.toLowerCase() : sub.billing_cycle}`}>
                {sub.status !== "Active" ? sub.status : sub.billing_cycle === "monthly" ? "Monthly" : "Yearly"}
              </span>
            </div>
            <small>{[sub.plan_name, sub.category].filter(Boolean).join(" · ")}</small>
            <p className="sub-price">
              {formatINR(sub.amount)}
              <span>/{sub.billing_cycle === "monthly" ? "month" : "year"}</span>
            </p>
            {sub.status === "Active" ? (
              <p className={`sub-renew ${sub.days_to_renewal <= 7 ? "soon" : ""}`}>
                Renews {fmtDate(sub.next_renewal)} ({renewText(sub.days_to_renewal)})
              </p>
            ) : sub.status === "Paused" ? (
              <p className="sub-renew">Paused since {fmtDate(sub.paused_at)} - not renewing</p>
            ) : (
              <p className="sub-renew">Cancelled on {fmtDate(sub.cancelled_at)}</p>
            )}

            {(() => {
              // One payment at a time: the earliest unpaid renewal; once paid, the next one pops up.
              const next = sub.payment_schedule.find((p) => !p.paid);
              const row = next || sub.payment_schedule[sub.payment_schedule.length - 1];
              if (!row) return null;
              return (
                <div className="sub-pay">
                  <b>{next ? "Renewal to pay" : "Renewal - all paid up"}</b>
                  <div className={`sub-pay-row ${row.paid ? "paid" : ""}`}>
                    <span>
                      {new Date(`${row.month}-01`).toLocaleString("en-IN", { month: "long", year: "numeric" })}
                      {" · "}due {fmtDate(row.due_date)}
                      <br />
                      <strong>{row.paid ? "✓ Paid " : ""}{formatINR(row.amount)}</strong>
                    </span>
                    {row.paid ? (
                      <button onClick={() => payRenewal(sub, row.month, true)}>Undo</button>
                    ) : (
                      <button className="pay" onClick={() => payRenewal(sub, row.month, false)}>Mark paid</button>
                    )}
                  </div>
                </div>
              );
            })()}

            {sub.payments.length > 0 && (
              <div className="sub-history">
                <button className="link" onClick={() => setOpenHistory(openHistory === sub.id ? null : sub.id)}>
                  {openHistory === sub.id ? "Hide" : "Show"} payment history ({sub.payments.length})
                </button>
                {openHistory === sub.id && (
                  <ul>
                    {sub.payments.map((p) => (
                      <li key={p.id}>
                        <span>Due {fmtDate(p.due_date)} · paid {fmtDate(p.paid_on)}</span>
                        <b>{formatINR(p.amount)}</b>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="sub-actions">
              {sub.status === "Active" && <button onClick={() => pauseSub(sub)}>Pause</button>}
              {sub.status === "Paused" && <button className="pay" onClick={() => resumeSub(sub)}>Resume</button>}
              {sub.status !== "Cancelled" ? (
                <button onClick={() => cancelSub(sub)}>Cancel subscription</button>
              ) : (
                <button onClick={() => reactivate(sub)}>Reactivate</button>
              )}
              <button onClick={() => startEdit(sub)}>Edit</button>
              <button className="danger" onClick={() => remove(sub)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Subscriptions;
