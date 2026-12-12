import { useState, useEffect } from "react";
import api from "../../api/api";
import { formatINR } from "../../utils/currency";
import { errMsg } from "../../utils/apiError";
import "../../planner/Planner.css";

const TYPES = [["Stocks", "Stocks"], ["Mutual Fund", "Mutual fund"], ["FD", "Fixed deposit"], ["RD", "Recurring deposit"], ["PPF/EPF/NPS", "PPF / EPF / NPS"], ["Gold", "Gold"], ["Crypto", "Crypto"], ["Other", "Other"]];
const EMPTY = { name_of_investment: "", investment_type: "Mutual Fund", amount: "", date_of_investment: "", current_value: "", return_rate: "", units: "", monthly_sip: "", maturity_date: "", notes: "" };
const fmt = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const label = (t) => TYPES.find(([k]) => k === t)?.[1] || t;
const nullable = (v) => (v === "" ? null : Number(v));

const Investments = () => {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");
  const [newValue, setNewValue] = useState({});

  const load = async () => {
    try {
      setItems((await api.get("investments/")).data);
    } catch (err) {
      console.error("Error fetching investments:", err);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const close = () => { setShow(false); setEditId(null); setForm(EMPTY); setError(""); };

  const save = async (e) => {
    e.preventDefault();
    const body = {
      name_of_investment: form.name_of_investment, investment_type: form.investment_type,
      amount: Number(form.amount), date_of_investment: form.date_of_investment,
      current_value: nullable(form.current_value), return_rate: nullable(form.return_rate),
      units: nullable(form.units), monthly_sip: nullable(form.monthly_sip),
      maturity_date: form.maturity_date || null, notes: form.notes,
    };
    try {
      if (editId) await api.patch(`investments/${editId}/`, body);
      else await api.post("investments/", body);
      close();
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const edit = (i) => {
    setEditId(i.id);
    setForm({
      name_of_investment: i.name_of_investment, investment_type: i.investment_type, amount: i.amount,
      date_of_investment: i.date_of_investment, current_value: i.current_value ?? "", return_rate: i.return_rate ?? "",
      units: i.units ?? "", monthly_sip: i.monthly_sip ?? "", maturity_date: i.maturity_date || "", notes: i.notes,
    });
    setShow(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const updateValue = async (i) => {
    const v = Number(newValue[i.id]);
    if (newValue[i.id] === undefined || newValue[i.id] === "" || v < 0) return alert("Enter the current value in ₹");
    try {
      await api.patch(`investments/${i.id}/`, { current_value: v });
      setNewValue({ ...newValue, [i.id]: "" });
      load();
    } catch (err) {
      alert(errMsg(err));
    }
  };

  const remove = async (i) => {
    if (!window.confirm(`Delete ${i.name_of_investment}?`)) return;
    await api.delete(`investments/${i.id}/`);
    load();
  };

  const invested = items.reduce((t, i) => t + Number(i.amount), 0);
  const value = items.reduce((t, i) => t + Number(i.value_now), 0);
  const valued = items.filter((i) => i.current_value !== null);
  const gain = valued.reduce((t, i) => t + Number(i.gain), 0);
  const sip = items.reduce((t, i) => t + Number(i.monthly_sip || 0), 0);
  const used = TYPES.filter(([k]) => items.some((i) => i.investment_type === k));
  const shown = filter === "All" ? items : items.filter((i) => i.investment_type === filter);

  return (
    <div className="pl-page">
      <h1>Investments</h1>
      <p className="pl-sub">Stocks, mutual funds, deposits, gold and more. Enter the current value yourself to see your gain.</p>

      <div className="pl-summary">
        <div><span>Invested</span><b>{formatINR(invested)}</b></div>
        <div><span>Worth now</span><b>{formatINR(value)}</b><small>uses amount invested where you haven't entered a value</small></div>
        <div><span>Gain / loss</span><b className={gain < 0 ? "pl-neg" : "pl-pos"}>{gain < 0 ? "-" : "+"}{formatINR(Math.abs(gain))}</b><small>{valued.length} of {items.length} have a value</small></div>
        <div><span>Monthly SIPs</span><b>{formatINR(sip)}</b></div>
      </div>

      <div className="pl-toolbar">
        <button className="pl-btn" onClick={() => (show ? close() : setShow(true))}>{show ? "Cancel" : "+ Add investment"}</button>
        <div className="pl-tabs" style={{ margin: 0 }}>
          <button className={filter === "All" ? "on" : ""} onClick={() => setFilter("All")}>All</button>
          {used.map(([k, l]) => <button key={k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>{l}</button>)}
        </div>
      </div>

      {show && (
        <form className="pl-form" onSubmit={save}>
          <h3>{editId ? "Edit investment" : "New investment"}</h3>
          <div className="pl-grid">
            <label>Name *<input name="name_of_investment" value={form.name_of_investment} onChange={set} placeholder="e.g. Nifty 50 Index Fund" required /></label>
            <label>Type<select name="investment_type" value={form.investment_type} onChange={set}>{TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label>Amount invested (₹) *<input type="number" min="1" step="0.01" name="amount" value={form.amount} onChange={set} required /></label>
            <label>Date *<input type="date" name="date_of_investment" value={form.date_of_investment} onChange={set} required /></label>
            <label>Current value (₹) <small>your latest figure</small><input type="number" min="0" step="0.01" name="current_value" value={form.current_value} onChange={set} /></label>
            <label>Expected return (% per year)<input type="number" min="0" step="0.01" name="return_rate" value={form.return_rate} onChange={set} /></label>
            {["Stocks", "Mutual Fund", "Gold", "Crypto"].includes(form.investment_type) && (
              <label>Units / quantity<input type="number" min="0" step="0.0001" name="units" value={form.units} onChange={set} /></label>
            )}
            {["Mutual Fund", "RD", "PPF/EPF/NPS", "Stocks"].includes(form.investment_type) && (
              <label>Monthly SIP (₹)<input type="number" min="0" step="0.01" name="monthly_sip" value={form.monthly_sip} onChange={set} /></label>
            )}
            {["FD", "RD", "PPF/EPF/NPS"].includes(form.investment_type) && (
              <label>Matures on<input type="date" name="maturity_date" value={form.maturity_date} onChange={set} /></label>
            )}
            <label>Notes<input name="notes" value={form.notes} onChange={set} /></label>
          </div>
          {error && <div className="pl-error">{error}</div>}
          <button className="pl-btn green" style={{ alignSelf: "flex-start" }}>{editId ? "Save changes" : "Add investment"}</button>
        </form>
      )}

      {shown.length === 0 && <p className="pl-empty">{items.length === 0 ? "No investments yet." : "None of this type."}</p>}
      <div className="pl-list">
        {shown.map((i) => {
          const days = i.maturity_date ? Math.ceil((new Date(i.maturity_date) - new Date()) / 86400000) : null;
          return (
            <div className="pl-card" key={i.id} style={{ borderTopColor: "#16a34a" }}>
              <h3>{i.name_of_investment}</h3>
              <small>{label(i.investment_type)} · since {fmt(i.date_of_investment)}</small>
              <div><span className="pl-big">{formatINR(i.value_now)}</span> <small>{i.current_value === null ? "(amount invested)" : "now"}</small></div>
              <small>Invested {formatINR(i.amount)}</small>
              {i.gain !== null && (
                <span className={`pl-badge ${i.gain < 0 ? "bad" : ""}`}>
                  {i.gain >= 0 ? "Gain" : "Loss"} {formatINR(Math.abs(i.gain))} ({i.gain_percent > 0 ? "+" : ""}{i.gain_percent}%)
                </span>
              )}
              {i.return_rate !== null && <small>Expected return: {Number(i.return_rate)}% per year</small>}
              {i.units !== null && <small>Units: {Number(i.units)}</small>}
              {i.monthly_sip !== null && <small>SIP: {formatINR(i.monthly_sip)} / month</small>}
              {days !== null && <span className={`pl-badge ${days < 0 ? "grey" : days <= 30 ? "warn" : "grey"}`}>{days < 0 ? `Matured ${fmt(i.maturity_date)}` : `Matures ${fmt(i.maturity_date)} (${days} days)`}</span>}
              {i.notes && <small>{i.notes}</small>}
              <div className="pl-inline">
                <input type="number" min="0" placeholder="New value (₹)" value={newValue[i.id] ?? ""} onChange={(e) => setNewValue({ ...newValue, [i.id]: e.target.value })} />
                <button className="pl-btn light" onClick={() => updateValue(i)}>Update</button>
              </div>
              <div className="pl-actions">
                <button className="pl-btn light" onClick={() => edit(i)}>Edit</button>
                <button className="pl-btn light danger" onClick={() => remove(i)}>Delete</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Investments;
