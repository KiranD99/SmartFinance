import { useState } from "react";
import api from "../../api/api";
import { formatINR } from "../../utils/currency";
import "./ImportStatement.css";

const PLATFORMS = ["PhonePe", "Paytm", "Google Pay", "HDFC Bank", "SBI", "ICICI Bank", "Axis Bank", "Kotak", "Other"];
const EXPENSE_CATEGORIES = ["Food", "Transportation", "Bills & Utilities", "Shopping", "Entertainment", "Health", "Education", "Rent", "Travel", "Subscriptions", "Other"];
const INCOME_CATEGORIES = ["Salary", "Freelance", "Business", "Investment", "Gift", "Other"];
const FIELDS = [
  ["date", "Date"],
  ["description", "Description"],
  ["amount", "Amount (single column)"],
  ["debit", "Debit / Withdrawal"],
  ["credit", "Credit / Deposit"],
  ["type", "Dr/Cr or Type"],
];

const ImportStatement = ({ onImported }) => {
  const [file, setFile] = useState(null);
  const [platform, setPlatform] = useState("");
  const [preview, setPreview] = useState(null);
  const [rows, setRows] = useState([]); // preview rows + { include }
  const [mapping, setMapping] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");

  const reset = () => {
    setFile(null);
    setPreview(null);
    setRows([]);
    setMapping({});
    setError("");
  };

  const upload = async (useMapping) => {
    if (!file) return;
    setBusy(true);
    setError("");
    setResult("");
    const form = new FormData();
    form.append("file", file);
    if (platform) form.append("platform", platform);
    if (useMapping) form.append("mapping", JSON.stringify(mapping));
    try {
      const res = await api.post("transactions/import-preview/", form);
      setPreview(res.data);
      setRows(res.data.rows.map((r) => ({ ...r, include: !r.duplicate })));
      if (!useMapping) setMapping(res.data.mapping || {});
    } catch (err) {
      setPreview(null);
      setError(err.response?.data?.error || "Could not read this file.");
    } finally {
      setBusy(false);
    }
  };

  const update = (i, patch) =>
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const selected = rows.filter((r) => r.include);
  const totals = selected.reduce(
    (t, r) => {
      t[r.type] += Number(r.amount);
      return t;
    },
    { income: 0, expense: 0 }
  );

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      const payload = selected.map(({ date, description, amount, type, category }) => ({
        date, description, amount, type, category,
      }));
      const res = await api.post("transactions/import-confirm/", { rows: payload });
      setResult(
        `Imported ${res.data.imported} transaction(s)` +
          (res.data.skipped_duplicates ? `, skipped ${res.data.skipped_duplicates} duplicate(s).` : ".")
      );
      reset();
      onImported?.();
    } catch (err) {
      setError(err.response?.data?.error || "Import failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="import-box">
      <h3>Import statement</h3>
      <p className="import-help">
        Upload a bank or UPI app statement (CSV, Excel or text-based PDF). The platform is detected
        automatically; you review everything before it is saved.
      </p>

      <div className="import-controls">
        <input
          type="file"
          accept=".csv,.xlsx,.pdf,.txt"
          onChange={(e) => {
            setFile(e.target.files[0] || null);
            setPreview(null);
            setRows([]);
            setError("");
            setResult("");
          }}
        />
        <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
          <option value="">Platform: auto-detect</option>
          {PLATFORMS.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <button disabled={!file || busy} onClick={() => upload(false)}>
          {busy && !preview ? "Reading…" : "Upload & preview"}
        </button>
      </div>

      {error && <div className="import-error">{error}</div>}
      {result && <div className="import-success">{result}</div>}

      {preview?.needs_mapping && (
        <div className="import-mapping">
          <p>
            We couldn't recognise this file's columns. Tell us which column is which (first rows shown below).
          </p>
          <table>
            <tbody>
              {preview.sample.map((r, i) => (
                <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
          <div className="import-mapping-fields">
            {FIELDS.map(([key, label]) => (
              <label key={key}>
                {label}
                <select
                  value={mapping[key] ?? ""}
                  onChange={(e) => setMapping({ ...mapping, [key]: e.target.value })}
                >
                  <option value="">— none —</option>
                  {preview.columns.map((c, i) => (
                    <option key={i} value={i}>{c || `Column ${i + 1}`}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <button disabled={busy} onClick={() => upload(true)}>Apply mapping</button>
        </div>
      )}

      {preview && !preview.needs_mapping && (
        <>
          <div className="import-summary">
            <span>
              Detected: <b>{preview.platform}</b> ({preview.kind.toUpperCase()}, {preview.confidence} confidence)
            </span>
            <span>Selected: {selected.length} of {rows.length}</span>
            <span className="in">Income {formatINR(totals.income)}</span>
            <span className="out">Expense {formatINR(totals.expense)}</span>
            <span>Net {formatINR(totals.income - totals.expense)}</span>
            {preview.skipped > 0 && <span>{preview.skipped} non-transaction line(s) ignored</span>}
          </div>

          {rows.length === 0 ? (
            <div className="import-error">No transactions found in this file.</div>
          ) : (
            <div className="import-table-wrap">
              <table className="import-table">
                <thead>
                  <tr><th></th><th>Date</th><th>Description</th><th>Category</th><th>Type</th><th>Amount</th></tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className={r.duplicate ? "dup" : ""}>
                      <td>
                        <input type="checkbox" checked={r.include}
                          onChange={(e) => update(i, { include: e.target.checked })} />
                      </td>
                      <td>{r.date}</td>
                      <td>{r.description}{r.duplicate && <em> (already saved)</em>}</td>
                      <td>
                        <select value={r.category} onChange={(e) => update(i, { category: e.target.value })}>
                          {(r.type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select value={r.type}
                          onChange={(e) => update(i, {
                            type: e.target.value,
                            category: "Other",
                          })}>
                          <option value="expense">Expense</option>
                          <option value="income">Income</option>
                        </select>
                      </td>
                      <td>{formatINR(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="import-actions">
            <button className="secondary" onClick={reset}>Cancel</button>
            <button disabled={busy || selected.length === 0} onClick={confirm}>
              Import {selected.length} transaction(s)
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default ImportStatement;
