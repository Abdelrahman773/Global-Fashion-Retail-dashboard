import { useCallback, useEffect, useState } from "react";
import "./KpiSummary.css";

const ENDPOINT = "/api/kpi_summary";

const fullNumber = new Intl.NumberFormat("en-US");
const compactNumber = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const Icon = ({ children }) => (
  <svg
    viewBox="0 0 24 24"
    width="22"
    height="22"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const SalesIcon = () => (
  <Icon>
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.6" />
    <path d="M6 9.5v.01M18 14.5v.01" />
  </Icon>
);

const AverageIcon = () => (
  <Icon>
    <path d="M5 3.5h14v17l-2.33-1.5L14.33 20.5 12 19l-2.33 1.5L7.33 19 5 20.5z" />
    <path d="M9 9h6M9 13h4" />
  </Icon>
);

// Package box: units sold
const UnitsIcon = () => (
  <Icon>
    <path d="M21 8l-9-5-9 5 9 5 9-5z" />
    <path d="M3 8v8l9 5 9-5V8" />
    <path d="M12 13v8" />
  </Icon>
);

const KPIS = [
  {
    key: "total_sales",
    label: "Total sales",
    hint: "Sum of all line totals",
    accent: "#4f46e5",
    Icon: SalesIcon,
  },
  {
    key: "average_sales",
    label: "Average sale",
    hint: "Average line total",
    accent: "#0d9488",
    Icon: AverageIcon,
  },
  {
    key: "units_count",
    label: "Units sold",
    hint: "Total quantity sold",
    accent: "#d97706",
    Icon: UnitsIcon,
  },
];

export default function KpiSummary({ endpoint = ENDPOINT, className = "span-12" }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (signal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(endpoint, { signal });
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        const json = await res.json();
        const row = Array.isArray(json) ? json[0] : json;
        if (!row) throw new Error("No KPI data returned");
        setData(row);
      } catch (err) {
        if (err.name !== "AbortError") setError(err.message);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [endpoint]
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  if (error) {
    return (
      <section className={`kpi-summary ${className}`} role="alert">
        <div className="kpi-error">
          <span>Couldn’t load the sales summary. {error}</span>
          <button type="button" onClick={() => load()}>
            Try again
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      className={`kpi-summary ${className}`}
      aria-label="Sales summary"
      aria-busy={loading}
    >
      {KPIS.map(({ key, label, hint, accent, Icon: KpiIcon }) => {
        const value = data?.[key];
        const ready = !loading && value != null;
        return (
          <article
            className="kpi-item"
            key={key}
            title={hint}
            style={{ "--kpi-accent": accent }}
          >
            <div className="kpi-top">
              <h3 className="kpi-label">{label}</h3>
              <span className="kpi-icon">
                <KpiIcon />
              </span>
            </div>

            {ready ? (
              <p className="kpi-value" title={fullNumber.format(value)}>
                {compactNumber.format(value)}
              </p>
            ) : (
              <div className="kpi-skeleton" aria-hidden="true" />
            )}

            
          </article>
        );
      })}
    </section>
  );
}