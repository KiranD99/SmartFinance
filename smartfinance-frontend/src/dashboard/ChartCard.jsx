import { useEffect, useState } from "react";
import "./DashboardCharts.css";

// A compact chart card. Click it (or press Enter) to open the same chart full-size.
const ChartCard = ({ title, subtitle, compact, expanded }) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <div
        className="chart-card"
        role="button"
        tabIndex={0}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOpen(true)}
        aria-label={`${title} - click to expand`}
      >
        <div className="chart-card-head">
          <div>
            <h3>{title}</h3>
            {subtitle && <small>{subtitle}</small>}
          </div>
          <span className="chart-expand-hint">⤢ expand</span>
        </div>
        <div className="chart-card-body">{compact}</div>
      </div>

      {open && (
        <div className="chart-modal-backdrop" onClick={() => setOpen(false)}>
          <div className="chart-modal" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
            <div className="chart-modal-head">
              <div>
                <h3>{title}</h3>
                {subtitle && <small>{subtitle}</small>}
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close">✕</button>
            </div>
            <div className="chart-modal-body">{expanded}</div>
          </div>
        </div>
      )}
    </>
  );
};

export default ChartCard;
