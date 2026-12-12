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

  const perMonth = subs.reduce((t, s) => t + Number(s.monthly_cost), 0);
  const perYear = subs.reduce((t, s) => t + Number(s.yearly_cost), 0);

  return (
    <div className="subscriptions-page">
      <h1>Subscriptions</h1>

      <div className="sub-summary">
        <div><span>Active subscriptions</span><b>{subs.length}</b></div>
        <div><span>Cost per month</span><b>{formatINR(perMonth)}</b></div>
        <div><span>Cost per year</span><b>{formatINR(perYear)}</b></div>
      </div>

      <button className="add-sub-btn" onClick={() => (showForm ? closeForm() : setShowForm(true))}>
        {showForm ? "Cancel" : "+ Add Subscription"}
      </button>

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

      {subs.length === 0 && <p>No subscriptions yet.</p>}

      <div className="sub-list">
        {subs.map((sub) => (
          <div className="sub-card" key={sub.id}>
            <div className="sub-head">
              <h3>{sub.name}</h3>
              <span className={`sub-cycle ${sub.billing_cycle}`}>
                {sub.billing_cycle === "monthly" ? "Monthly" : "Yearly"}
              </span>
            </div>
            <small>{[sub.plan_name, sub.category].filter(Boolean).join(" · ")}</small>
            <p className="sub-price">
              {formatINR(sub.amount)}
              <span>/{sub.billing_cycle === "monthly" ? "month" : "year"}</span>
            </p>
            {sub.billing_cycle === "yearly" && (
              <small>≈ {formatINR(sub.monthly_cost)} per month</small>
            )}
            <p className={`sub-renew ${sub.days_to_renewal <= 7 ? "soon" : ""}`}>
              Renews {fmtDate(sub.next_renewal)} ({renewText(sub.days_to_renewal)})
            </p>
            <div className="sub-actions">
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
