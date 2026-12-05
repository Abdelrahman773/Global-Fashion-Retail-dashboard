import { useEffect, useState } from "react";
import ChartCard from "./ChartCard";
import KpiSummary from "./KpiSummary";
import { barChart, donutChart, lineChart, PALETTE } from "../chartBuilders";
import "./TransactionAnalysis.css";

const buildTypes = (root, rows) => donutChart(root, rows);
const buildPayments = (root, rows) => barChart(root, rows, { horizontal: true, color: PALETTE[2] });
const buildSizes = (root, rows) => barChart(root, rows, { color: PALETTE[4] });
const buildMonthly = (root, rows) => lineChart(root, rows);
const buildCategories = (root, rows) => barChart(root, rows, { color: PALETTE[1] });
const buildProducts = (root, rows) => barChart(root, rows, { horizontal: true, limit: 10, color: PALETTE[3] });
const buildSubCategories = (root, rows) => barChart(root, rows, { horizontal: true, limit: 15, color: PALETTE[0] });
const API_BASE_URL = import.meta.env?.VITE_API_URL ?? "";

export default function TransactionAnalysis() {
  const [dateBounds, setDateBounds] = useState(null);
  const [dateBoundsError, setDateBoundsError] = useState(null);
  const [draftFilters, setDraftFilters] = useState(null);
  const [monthlyFilters, setMonthlyFilters] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_BASE_URL}/api/monthly-revenue/date-range`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Request failed (${response.status})`);
        return response.json();
      })
      .then((bounds) => {
        if (typeof bounds.start_month !== "string" || typeof bounds.end_month !== "string") {
          throw new Error("Unexpected date range response");
        }
        setDateBounds(bounds);
        setDraftFilters(bounds);
        setMonthlyFilters(bounds);
      })
      .catch((error) => {
        if (error.name !== "AbortError") setDateBoundsError(error.message);
      });

    return () => controller.abort();
  }, []);

  const monthlyParams = new URLSearchParams(monthlyFilters ?? {});
  const monthlyEndpoint = monthlyFilters
    ? `/api/monthly-revenue?${monthlyParams.toString()}`
    : "/api/monthly-revenue";

  const updateDraftFilter = (event) => {
    const { name, value } = event.target;
    setDraftFilters((current) => ({ ...current, [name]: value }));
  };

  const monthlyFiltersToolbar = (
    <form
      className="monthly-revenue-filters"
      onSubmit={(event) => {
        event.preventDefault();
        setMonthlyFilters(draftFilters);
      }}
    >
      {dateBoundsError && (
        <p role="alert">Couldn’t load the available date range: {dateBoundsError}</p>
      )}
      <label>
        From
        <input
          type="month"
          name="start_month"
          value={draftFilters?.start_month ?? ""}
          min={dateBounds?.start_month}
          max={draftFilters?.end_month ?? dateBounds?.end_month}
          onChange={updateDraftFilter}
          disabled={!dateBounds}
          required
        />
      </label>
      <label>
        To
        <input
          type="month"
          name="end_month"
          value={draftFilters?.end_month ?? ""}
          min={draftFilters?.start_month ?? dateBounds?.start_month}
          max={dateBounds?.end_month}
          onChange={updateDraftFilter}
          disabled={!dateBounds}
          required
        />
      </label>
      <button
        type="submit"
        disabled={!draftFilters || draftFilters.start_month > draftFilters.end_month}
      >
        Apply
      </button>
      <button
        type="button"
        onClick={() => {
          setDraftFilters(dateBounds);
          setMonthlyFilters(dateBounds);
        }}
        disabled={!dateBounds}
      >
        Reset
      </button>
    </form>
  );

  return (
    <div className="ta-grid">
      <KpiSummary className="span-12" />

      <ChartCard className="span-4" title="Transaction types" subtitle="Number of transactions by type"
        endpoint="/api/transaction-types" build={buildTypes} />
      <ChartCard className="span-4" title="Payment methods" subtitle="Number of transactions by method"
        endpoint="/api/payment-methods" build={buildPayments} />
      <ChartCard className="span-4" title="Sizes" subtitle="Items sold by size"
        endpoint="/api/sizes" build={buildSizes} />

      <ChartCard className="span-12" title="Revenue by month" subtitle="Revenue over the selected date range"
        endpoint={monthlyEndpoint} build={buildMonthly} height={360} toolbar={monthlyFiltersToolbar} />

      <ChartCard className="span-6" title="Top-selling categories" subtitle="Revenue by category"
        endpoint="/api/top-selling-categories" build={buildCategories} height={380} />
      <ChartCard className="span-6" title="Top-selling products" subtitle="Top 10 products by revenue"
        endpoint="/api/top-selling-products" build={buildProducts} height={380} />

      <ChartCard className="span-12" title="Best sub-categories" subtitle="Top 15 sub-categories by revenue"
        endpoint="/api/best-sub-categories" build={buildSubCategories} height={520} />
    </div>
  );
}