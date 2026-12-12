import { useState, useEffect } from "react";
import api from "../../api/api";
import "./Loans.css";
import { formatINR } from "../../utils/currency";

const LOAN_TYPES = ["Home", "Personal", "Education", "Vehicle", "Gold", "Other"];
const EMI_TYPES = ["Purchase EMI", "Credit Card"];
const isEmi = (loan) => EMI_TYPES.includes(loan.loan_type);
const EMPTY = {
  name: "",
  lender: "",
  item_name: "",
  no_cost_emi: false,
  processing_fee: "",
  loan_type: "Personal",
  principal: "",
  interest_rate: "",
  interest_type: "reducing",
  tenure_months: "",
  start_date: "",
  first_emi_date: "",
  emi_override: "",
};

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "-";

const dueText = (loan) => {
  if (loan.status === "Closed") return "Fully paid";
  const d = loan.days_to_due;
  if (d < 0) return `${Math.abs(d)} day(s) overdue`;
  if (d === 0) return "due today";
  return `in ${d} day(s)`;
};

const Loans = () => {
  const [loans, setLoans] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("loans"); // "loans" | "emis"
  const [openHistory, setOpenHistory] = useState(null);

  const formIsEmi = EMI_TYPES.includes(form.loan_type);

  const fetchLoans = async () => {
    try {
      const res = await api.get("loans/");
      setLoans(res.data);
    } catch (err) {
      console.error("Error fetching loans:", err);
    }
  };

  useEffect(() => {
    fetchLoans();
  }, []);

  const handleChange = (e) => {
    const { name, type, checked, value } = e.target;
    const next = { ...form, [name]: type === "checkbox" ? checked : value };
    if (name === "no_cost_emi" && checked) next.interest_rate = 0;
    setForm(next);
  };

  const openForm = () => {
    setForm({ ...EMPTY, loan_type: tab === "emis" ? "Purchase EMI" : "Personal" });
    setError("");
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditId(null);
    setForm(EMPTY);
    setError("");
  };

  const save = async () => {
    if (!form.name || !form.principal || !form.tenure_months || !form.start_date) {
      setError("Name, amount, tenure and start date are required.");
      return;
    }
    const payload = {
      ...form,
      principal: Number(form.principal),
      interest_rate: Number(form.interest_rate || 0),
      tenure_months: Number(form.tenure_months),
      first_emi_date: form.first_emi_date || null,
      emi_override: form.emi_override === "" ? null : Number(form.emi_override),
      processing_fee: Number(form.processing_fee || 0),
      item_name: formIsEmi ? form.item_name : "",
      no_cost_emi: formIsEmi ? form.no_cost_emi : false,
    };
    try {
      if (editId) await api.put(`loans/${editId}/`, payload);
      else await api.post("loans/", payload);
      closeForm();
      fetchLoans();
    } catch (err) {
      const data = err.response?.data;
      setError(data ? Object.values(data).flat().join(" ") : "Could not save the loan.");
    }
  };

  const startEdit = (loan) => {
    setEditId(loan.id);
    setForm({
      name: loan.name,
      lender: loan.lender,
      item_name: loan.item_name,
      no_cost_emi: loan.no_cost_emi,
      processing_fee: Number(loan.processing_fee) || "",
      loan_type: loan.loan_type,
      principal: loan.principal,
      interest_rate: loan.interest_rate,
      interest_type: loan.interest_type,
      tenure_months: loan.tenure_months,
      start_date: loan.start_date,
      first_emi_date: loan.first_emi_date || "",
      emi_override: loan.emi_override ?? "",
    });
    setError("");
    setShowForm(true);
  };

  const deleteLoan = async (loan) => {
    if (!window.confirm(`Delete "${loan.name}"? Its EMI expense transactions stay in Transactions.`)) return;
    try {
      await api.delete(`loans/${loan.id}/`);
      fetchLoans();
    } catch (err) {
      console.error("Error deleting loan:", err);
    }
  };

  const markPaid = async (loan) => {
    if (!window.confirm(`Record EMI of ${formatINR(loan.emi)} as paid? It will be added to Transactions as an expense.`)) return;
    try {
      await api.post(`loans/${loan.id}/mark-paid/`);
      fetchLoans();
    } catch (err) {
      alert(err.response?.data?.error || "Could not record the payment.");
    }
  };

  const closeLoan = async (loan) => {
    if (!window.confirm(`Close "${loan.name}"? It will leave Must Pay and its outstanding amount. Payments already recorded are kept.`)) return;
    try {
      await api.post(`loans/${loan.id}/close/`);
      fetchLoans();
    } catch (err) {
      alert(err.response?.data?.error || "Could not close the loan.");
    }
  };

  const reopenLoan = async (loan) => {
    try {
      await api.post(`loans/${loan.id}/reopen/`);
      fetchLoans();
    } catch (err) {
      alert(err.response?.data?.error || "Could not reopen the loan.");
    }
  };

  const undoPaid = async (loan) => {
    if (!window.confirm("Undo the last EMI payment? Its expense transaction will be removed.")) return;
    try {
      await api.post(`loans/${loan.id}/undo-payment/`);
      fetchLoans();
    } catch (err) {
      alert(err.response?.data?.error || "Could not undo the payment.");
    }
  };

  const loanList = loans.filter((l) => !isEmi(l));
  const emiList = loans.filter(isEmi);
  const shown = tab === "emis" ? emiList : loanList;
  const active = loans.filter((l) => l.status !== "Closed");
  const sum = (arr, key) => arr.reduce((t, l) => t + Number(l[key]), 0);

  return (
    <div className="loans-page">
      <h1>Loans &amp; EMIs</h1>

      <div className="loan-summary">
        <div><span>Total borrowed</span><b>{formatINR(sum(loans, "principal"))}</b></div>
        <div><span>Total outstanding</span><b>{formatINR(sum(active, "outstanding"))}</b></div>
        <div><span>Total EMI per month</span><b>{formatINR(sum(active, "emi"))}</b></div>
        <div><span>Active loans &amp; EMIs</span><b>{active.length}</b></div>
      </div>

      <div className="loan-tabs">
        <button className={tab === "loans" ? "on" : ""} onClick={() => setTab("loans")}>
          Loans ({loanList.length})
        </button>
        <button className={tab === "emis" ? "on" : ""} onClick={() => setTab("emis")}>
          EMIs ({emiList.length})
        </button>
      </div>
      <p className="loan-tab-help">
        {tab === "emis"
          ? "Credit card and purchase EMIs - e.g. a phone or laptop bought on EMI."
          : "Bank and personal loans - home, vehicle, education, gold and others."}
      </p>

      <button className="add-loan-btn" onClick={() => (showForm ? closeForm() : openForm())}>
        {showForm ? "Cancel" : tab === "emis" ? "+ Add EMI" : "+ Add Loan"}
      </button>

      {showForm && (
        <div className="loan-form">
          <h3>{editId ? "Edit" : "New"} {formIsEmi ? "EMI" : "loan"}</h3>
          <div className="loan-form-grid">
            <label>{formIsEmi ? "EMI name" : "Loan name"} *
              <input name="name" placeholder={formIsEmi ? "e.g. Phone EMI" : "e.g. Bike loan"} value={form.name} onChange={handleChange} />
            </label>
            {formIsEmi && (
              <label>What did you buy?
                <input name="item_name" placeholder="e.g. iPhone 15" value={form.item_name} onChange={handleChange} />
              </label>
            )}
            <label>{formIsEmi ? "Card / lender" : "Lender / source"}
              <input name="lender" placeholder={formIsEmi ? "e.g. HDFC credit card, Bajaj Finserv" : "e.g. HDFC Bank"} value={form.lender} onChange={handleChange} />
            </label>
            <label>Type
              <select name="loan_type" value={form.loan_type} onChange={handleChange}>
                {(formIsEmi ? EMI_TYPES : LOAN_TYPES).map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label>Amount taken (₹) *
              <input type="number" min="0" name="principal" value={form.principal} onChange={handleChange} />
            </label>
            {formIsEmi && (
              <label className="loan-check">
                <span>
                  <input type="checkbox" name="no_cost_emi" checked={form.no_cost_emi} onChange={handleChange} />
                  {" "}No-cost EMI (0% interest)
                </span>
              </label>
            )}
            <label>Interest rate (% per year)
              <input type="number" min="0" step="0.01" name="interest_rate" value={form.no_cost_emi ? 0 : form.interest_rate}
                disabled={formIsEmi && form.no_cost_emi} onChange={handleChange} />
            </label>
            {formIsEmi && (
              <label>Processing fee (₹) <small>(one-time)</small>
                <input type="number" min="0" step="0.01" name="processing_fee" value={form.processing_fee} onChange={handleChange} />
              </label>
            )}
            <label>Interest type
              <select name="interest_type" value={form.interest_type} onChange={handleChange}>
                <option value="reducing">Reducing balance (most bank loans)</option>
                <option value="flat">Flat</option>
              </select>
            </label>
            <label>Tenure (months) *
              <input type="number" min="1" name="tenure_months" value={form.tenure_months} onChange={handleChange} />
            </label>
            <label>Loan start date *
              <input type="date" name="start_date" value={form.start_date} onChange={handleChange} />
            </label>
            <label>First EMI date <small>(optional - leave empty if EMI 1 is due a month after the start date)</small>
              <input type="date" name="first_emi_date" value={form.first_emi_date} onChange={handleChange} />
            </label>
            <label>Actual EMI (₹) <small>(optional – overrides the calculated one)</small>
              <input type="number" min="0" step="0.01" name="emi_override" value={form.emi_override} onChange={handleChange} />
            </label>
          </div>
          {error && <div className="loan-error">{error}</div>}
          <button className="save-loan-btn" onClick={save}>{editId ? "Save changes" : "Save loan"}</button>
        </div>
      )}

      {shown.length === 0 && (
        <p>{tab === "emis" ? "No EMIs yet. Add one to start tracking it." : "No loans yet. Add one to start tracking it."}</p>
      )}

      <div className="loan-list">
        {shown.map((loan) => (
          <div className={`loan-card status-${loan.status.replace(" ", "-").toLowerCase()}`} key={loan.id}>
            <div className="loan-head">
              <div>
                <h3>{loan.name}</h3>
                <small>
                  {loan.item_name || loan.loan_type}
                  {loan.lender && ` · ${loan.lender}`}
                  {loan.no_cost_emi && " · No-cost EMI"}
                </small>
              </div>
              <span className="loan-badge">{loan.status}</span>
            </div>

            <div className="loan-progress">
              <div className="loan-progress-bar" style={{ width: `${loan.progress_percent}%` }} />
            </div>
            <small>{loan.emis_paid} of {loan.tenure_months} EMIs paid · {loan.emis_remaining} remaining</small>

            <dl className="loan-stats">
              <div><dt>Monthly EMI</dt><dd>{formatINR(loan.emi)}</dd></div>
              <div><dt>Outstanding</dt><dd>{formatINR(loan.outstanding)}</dd></div>
              <div><dt>Amount taken</dt><dd>{formatINR(loan.principal)}</dd></div>
              <div><dt>Total interest</dt><dd>{formatINR(loan.total_interest)}</dd></div>
              <div><dt>Total payable</dt><dd>{formatINR(loan.total_payable)}</dd></div>
              {Number(loan.processing_fee) > 0 && (
                <div><dt>Processing fee</dt><dd>{formatINR(loan.processing_fee)}<br /><small>total cost {formatINR(loan.total_cost)}</small></dd></div>
              )}
              <div><dt>Interest</dt><dd>{loan.no_cost_emi ? "0% (no-cost)" : `${Number(loan.interest_rate)}% ${loan.interest_type === "flat" ? "flat" : "reducing"}`}</dd></div>
              <div><dt>Next EMI due</dt><dd>{fmtDate(loan.next_due_date)}<br /><small>{dueText(loan)}</small></dd></div>
              <div><dt>Ends</dt><dd>{fmtDate(loan.end_date)}</dd></div>
            </dl>

            {loan.payments.length > 0 && (
              <div className="loan-history">
                <button className="link" onClick={() => setOpenHistory(openHistory === loan.id ? null : loan.id)}>
                  {openHistory === loan.id ? "Hide" : "Show"} payment history ({loan.emis_paid})
                </button>
                {openHistory === loan.id && (
                  <ul>
                    {loan.payments.map((p) => (
                      <li key={p.id}>
                        <span>EMI due {fmtDate(p.due_date)} · paid {fmtDate(p.paid_on)}</span>
                        <b>{formatINR(p.amount)}</b>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="loan-actions">
              {loan.status !== "Closed" && (
                <button className="pay" onClick={() => markPaid(loan)}>Mark EMI paid</button>
              )}
              {loan.emis_paid > 0 && !loan.closed_at && <button onClick={() => undoPaid(loan)}>Undo last</button>}
              {loan.status !== "Closed" && <button onClick={() => closeLoan(loan)}>Close loan</button>}
              {loan.closed_at && <button onClick={() => reopenLoan(loan)}>Reopen</button>}
              <button onClick={() => startEdit(loan)}>Edit</button>
              <button className="danger" onClick={() => deleteLoan(loan)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Loans;
