import { useState, useEffect } from "react";
import api from "../api/api";
import { formatINR } from "../utils/currency";
import {
  ASSET_CATEGORIES, SIZE_UNITS, categoryLabel, unitLabel, isTracked, HAS_SIZE,
  HAS_INSURANCE, HAS_WARRANTY, NAME_AND_PRICE_ONLY,
} from "../data/assetOptions";
import "./Assets.css";

const EMPTY = {
  name: "", category: "Property", purchase_date: "", purchase_price: "", current_value: "",
  size_value: "", size_unit: "sqft", location: "", ownership_percent: 100, loan: "",
  insurance_expiry: "", warranty_expiry: "", notes: "",
};

const fmtDate = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const expiryText = (label, e) => {
  if (!e || e.state === null) return null;
  const text =
    e.state === "expired" ? `${label} expired ${Math.abs(e.days)} day(s) ago`
    : e.days === 0 ? `${label} expires today`
    : `${label} expires in ${e.days} day(s)`;
  return <span key={label} className={`asset-expiry ${e.state}`}>{text}</span>;
};

const Assets = () => {
  const [assets, setAssets] = useState([]);
  const [loans, setLoans] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");
  const [openHistory, setOpenHistory] = useState(null);
  const [newValue, setNewValue] = useState({}); // per-asset quick value update

  const fetchAll = async () => {
    try {
      const [a, l] = await Promise.all([api.get("assets/"), api.get("loans/")]);
      setAssets(a.data);
      setLoans(l.data);
    } catch (err) {
      console.error("Error fetching assets:", err);
    }
  };
  useEffect(() => {
    fetchAll();
  }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const closeForm = () => {
    setShowForm(false);
    setEditId(null);
    setForm(EMPTY);
    setError("");
  };

  const tracked = isTracked(form.category);
  const hasSize = HAS_SIZE.includes(form.category);
  const hasInsurance = HAS_INSURANCE.includes(form.category);
  const hasWarranty = HAS_WARRANTY.includes(form.category);
  const simple = NAME_AND_PRICE_ONLY.includes(form.category); // e.g. furniture: name + price only

  const save = async (e) => {
    e.preventDefault();
    const payload = tracked ? {
      name: form.name.trim(),
      category: form.category,
      purchase_date: form.purchase_date || null,
      purchase_price: form.purchase_price === "" ? null : Number(form.purchase_price),
      current_value: Number(form.current_value),
      size_value: !hasSize || form.size_value === "" ? null : Number(form.size_value),
      size_unit: !hasSize || form.size_value === "" ? "" : form.size_unit,
      location: form.location,
      ownership_percent: Number(form.ownership_percent || 100),
      loan: form.loan === "" ? null : Number(form.loan),
      insurance_expiry: form.insurance_expiry || null,
      warranty_expiry: form.warranty_expiry || null,
      notes: form.notes,
    } : {
      // value doesn't change over time: purchase price is the value
      name: form.name.trim(),
      category: form.category,
      purchase_date: simple ? null : form.purchase_date || null,
      purchase_price: form.purchase_price === "" ? null : Number(form.purchase_price),
      loan: simple || form.loan === "" ? null : Number(form.loan),
      insurance_expiry: hasInsurance ? form.insurance_expiry || null : null,
      warranty_expiry: hasWarranty ? form.warranty_expiry || null : null,
      notes: simple ? "" : form.notes,
    };
    try {
      if (editId) await api.patch(`assets/${editId}/`, payload);
      else await api.post("assets/", payload);
      closeForm();
      fetchAll();
    } catch (err) {
      const data = err.response?.data;
      setError(data ? Object.values(data).flat().join(" ") : "Could not save the asset.");
    }
  };

  const startEdit = (a) => {
    setEditId(a.id);
    setForm({
      name: a.name, category: a.category, purchase_date: a.purchase_date || "",
      purchase_price: a.purchase_price ?? "", current_value: a.current_value,
      size_value: a.size_value ?? "", size_unit: a.size_unit || "sqft", location: a.location,
      ownership_percent: a.ownership_percent, loan: a.loan ?? "",
      insurance_expiry: a.insurance_expiry || "", warranty_expiry: a.warranty_expiry || "",
      notes: a.notes,
    });
    setError("");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const updateValue = async (a) => {
    const v = Number(newValue[a.id]);
    if (newValue[a.id] === undefined || newValue[a.id] === "" || Number.isNaN(v) || v < 0) {
      alert("Enter the new worth in ₹");
      return;
    }
    try {
      await api.patch(`assets/${a.id}/`, { current_value: v });
      setNewValue({ ...newValue, [a.id]: "" });
      fetchAll();
    } catch (err) {
      alert(Object.values(err.response?.data || {}).flat().join(" ") || "Could not update the value.");
    }
  };

  const remove = async (a) => {
    if (!window.confirm(`Delete "${a.name}"?`)) return;
    try {
      await api.delete(`assets/${a.id}/`);
      fetchAll();
    } catch (err) {
      console.error(err);
    }
  };

  const total = (key) => assets.reduce((t, a) => t + Number(a[key] || 0), 0);
  const totalYourValue = total("your_value");
  // gain/loss only for items whose worth is tracked (land, property, jewellery)
  const trackedPriced = assets.filter((a) => a.gain !== null);
  const gain = trackedPriced.reduce(
    (t, a) => t + (Number(a.gain) * Number(a.ownership_percent)) / 100, 0);
  const shown = filter === "All" ? assets : assets.filter((a) => a.category === filter);
  const usedCategories = ASSET_CATEGORIES.filter(([k]) => assets.some((a) => a.category === k));

  return (
    <div className="assets-page">
      <h1>Assets</h1>
      <p>Everything you own - land, house, vehicles, furniture and more - and what it is worth.</p>

      <div className="asset-summary">
        <div><span>Total worth (your share)</span><b>{formatINR(totalYourValue)}</b></div>
        <div><span>Items</span><b>{assets.length}</b></div>
        <div>
          <span>Gain / loss since purchase</span>
          <b className={gain >= 0 ? "pos" : "neg"}>{gain >= 0 ? "+" : "-"}{formatINR(Math.abs(gain))}</b>
          <small>land, property &amp; jewellery</small>
        </div>
      </div>
      <small className="asset-disclaimer">Land, property and jewellery use your own current estimate - update it now and then. Everything else is counted at its purchase price.</small>

      <div className="asset-toolbar">
        <button className="add-asset-btn" onClick={() => (showForm ? closeForm() : setShowForm(true))}>
          {showForm ? "Cancel" : "+ Add Asset"}
        </button>
        <div className="asset-filters">
          <button className={filter === "All" ? "on" : ""} onClick={() => setFilter("All")}>All</button>
          {usedCategories.map(([k, label]) => (
            <button key={k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>{label}</button>
          ))}
        </div>
      </div>

      {showForm && (
        <form className="asset-form" onSubmit={save}>
          <h3>{editId ? "Edit asset" : "New asset"}</h3>
          <div className="asset-form-grid">
            <label>Name *
              <input name="name" placeholder={simple ? "e.g. Sofa, Dining table" : "e.g. Plot in Whitefield, Swift Dzire"} value={form.name} onChange={handleChange} required />
            </label>
            <label>Category
              <select name="category" value={form.category} onChange={handleChange}>
                {ASSET_CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </label>
            {tracked ? (
              <>
                <label>Current worth (₹) * <small>(your estimate)</small>
                  <input type="number" min="0" step="0.01" name="current_value" value={form.current_value} onChange={handleChange} required />
                </label>
                <label>Purchase price (₹)
                  <input type="number" min="0" step="0.01" name="purchase_price" value={form.purchase_price} onChange={handleChange} />
                </label>
              </>
            ) : (
              <label>{simple ? "How much did you buy it for (₹) *" : "Price paid (₹) *"}
                <input type="number" min="0" step="0.01" name="purchase_price" value={form.purchase_price} onChange={handleChange} required />
              </label>
            )}
            {!simple && (
              <label>Purchase date
                <input type="date" name="purchase_date" value={form.purchase_date} onChange={handleChange} />
              </label>
            )}
            {tracked && (
              <label>Your ownership share (%) <small>(100 if fully yours)</small>
                <input type="number" min="1" max="100" step="0.01" name="ownership_percent" value={form.ownership_percent} onChange={handleChange} />
              </label>
            )}
            {hasSize && (
              <label>Size
                <div className="asset-size">
                  <input type="number" min="0" step="0.01" name="size_value" value={form.size_value} onChange={handleChange} />
                  <select name="size_unit" value={form.size_unit} onChange={handleChange}>
                    {SIZE_UNITS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </div>
              </label>
            )}
            {tracked && (
              <label>Location / description
                <input name="location" maxLength={150} placeholder="e.g. Plot 12, Whitefield" value={form.location} onChange={handleChange} />
              </label>
            )}
            {!simple && (
              <label>Loan against it <small>(optional)</small>
                <select name="loan" value={form.loan} onChange={handleChange}>
                  <option value="">None</option>
                  {loans.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </label>
            )}
            {hasInsurance && (
              <label>Insurance expiry
                <input type="date" name="insurance_expiry" value={form.insurance_expiry} onChange={handleChange} />
              </label>
            )}
            {hasWarranty && (
              <label>Warranty expiry
                <input type="date" name="warranty_expiry" value={form.warranty_expiry} onChange={handleChange} />
              </label>
            )}
            {!simple && (
              <label>Notes
                <input name="notes" maxLength={255} placeholder="optional" value={form.notes} onChange={handleChange} />
              </label>
            )}
          </div>
          <small className="asset-privacy">
            Don't enter registration, survey or policy numbers here - this app has no login yet.
          </small>
          {error && <div className="asset-error">{error}</div>}
          <button type="submit" className="save-asset-btn">{editId ? "Save changes" : "Add asset"}</button>
        </form>
      )}

      {shown.length === 0 && <p>{assets.length === 0 ? "No assets yet." : "No assets in this category."}</p>}

      <div className="asset-list">
        {shown.map((a) => (
          <div className="asset-card" key={a.id}>
            <div className="asset-head">
              <div>
                <h3>{a.name}</h3>
                <small>{categoryLabel(a.category)}{a.location && ` · ${a.location}`}{!a.value_tracked && a.purchase_date && ` · bought ${fmtDate(a.purchase_date)}`}</small>
              </div>
              {a.size_value && a.value_tracked && <span className="asset-size-badge">{Number(a.size_value)} {unitLabel(a.size_unit)}</span>}
            </div>

            <p className="asset-value">{formatINR(a.current_value)}</p>
            {!a.value_tracked && <small className="asset-fixed">counted at purchase price</small>}
            {Number(a.ownership_percent) < 100 && (
              <small>Your {Number(a.ownership_percent)}% share: <b>{formatINR(a.your_value)}</b></small>
            )}

            <dl className="asset-stats">
              {a.purchase_price && a.value_tracked && (
                <div><dt>Bought for</dt><dd>{formatINR(a.purchase_price)}<br /><small>{a.purchase_date && fmtDate(a.purchase_date)}</small></dd></div>
              )}
              {a.gain !== null && (
                <div>
                  <dt>{Number(a.gain) >= 0 ? "Gain" : "Loss"}</dt>
                  <dd className={Number(a.gain) >= 0 ? "pos" : "neg"}>
                    {formatINR(Math.abs(a.gain))}<br /><small>{a.gain_percent > 0 ? "+" : ""}{a.gain_percent}%</small>
                  </dd>
                </div>
              )}
              {a.loan_name && (
                <div><dt>Loan</dt><dd>{a.loan_name}<br /><small>{formatINR(a.loan_outstanding)} outstanding</small></dd></div>
              )}
            </dl>

            <div className="asset-expiries">
              {expiryText("Insurance", a.insurance)}
              {expiryText("Warranty", a.warranty)}
            </div>
            {a.notes && <small className="asset-notes">{a.notes}</small>}

            {a.value_tracked && (
            <div className="asset-update">
              <input
                type="number" min="0" step="0.01" placeholder="New worth (₹)"
                value={newValue[a.id] ?? ""}
                onChange={(e) => setNewValue({ ...newValue, [a.id]: e.target.value })}
              />
              <button onClick={() => updateValue(a)}>Update worth</button>
            </div>
            )}

            {a.value_tracked && a.history.length > 1 && (
              <div className="asset-history">
                <button className="link" onClick={() => setOpenHistory(openHistory === a.id ? null : a.id)}>
                  {openHistory === a.id ? "Hide" : "Show"} value history ({a.history.length})
                </button>
                {openHistory === a.id && (
                  <ul>
                    {a.history.map((h) => (
                      <li key={h.id}><span>{fmtDate(h.date)}</span><b>{formatINR(h.value)}</b></li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="asset-actions">
              <button onClick={() => startEdit(a)}>Edit</button>
              <button className="danger" onClick={() => remove(a)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Assets;
