import { useEffect, useState } from "react";
import ChartCard from "./ChartCard";
import AmChart from "./AmChart";
import {
  barChart,
  donutChart,
  privacyHorizontalRatioChart,
  worldPurchasesHeatmapChart,
  PALETTE,
} from "../chartBuilders";
import "./TransactionAnalysis.css";

const BASE_URL = import.meta.env?.VITE_API_URL ?? "";

const buildGender = (root, rows) => donutChart(root, rows);
const buildAgeGroups = (root, rows) => barChart(root, rows, { color: PALETTE[1], sort: false });
const buildTopCities = (root, rows) => barChart(root, rows, { horizontal: true, limit: 10, color: PALETTE[0] });
const buildTopJobs = (root, rows) => barChart(root, rows, { horizontal: true, limit: 10, color: PALETTE[2] });

function CustomerKpis() {
  const [kpis, setKpis] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${BASE_URL}/api/customers/kpis`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setKpis(data))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const cards = [
    {
      label: "Total Customers",
      value: kpis ? kpis.totalCustomers.toLocaleString() : "—",
      sub: "Registered customer base",
      accent: PALETTE[0],
    },
    {
      label: "Average Age",
      value: kpis ? `${kpis.avgAge} yrs` : "—",
      sub: "Across active age brackets",
      accent: PALETTE[1],
    },
    {
      label: "Covered Locations",
      value: kpis ? `${kpis.totalCountries} Countries` : "—",
      sub: kpis ? `Across ${kpis.totalCities.toLocaleString()} cities` : "Loading...",
      accent: PALETTE[5],
    },
  ];

  return (
    <div
      className="span-12"
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
        gap: "16px",
      }}
    >
      {cards.map((card) => (
        <div
          key={card.label}
          className="chart-card"
          style={{
            padding: "18px 22px",
            borderTop: `3px solid ${card.accent}`,
          }}
        >
          <div style={{ fontSize: "12px", color: "#66748b", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em" }}>
            {card.label}
          </div>
          <div style={{ fontSize: "28px", fontWeight: 700, color: "#16233a", marginTop: "6px" }}>
            {card.value}
          </div>
          <div style={{ fontSize: "12px", color: "#66748b", marginTop: "4px" }}>
            {card.sub}
          </div>
        </div>
      ))}
    </div>
  );
}

function PrivacyRatioCard() {
  const [status, setStatus] = useState("loading");
  const [payload, setPayload] = useState(null);
  const [selectedCountry, setSelectedCountry] = useState("All");
  const [selectedGender, setSelectedGender] = useState("All (Mix)");
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${BASE_URL}/api/customers/privacy-stats`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        return res.json();
      })
      .then((data) => {
        setPayload(data);
        const availableCountries = data?.countries || Object.keys(data?.data || {});
        if (availableCountries.length > 0 && !availableCountries.includes("All")) {
          setSelectedCountry(availableCountries[0]);
        }
        setStatus("success");
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setError(err.message);
          setStatus("error");
        }
      });
    return () => controller.abort();
  }, []);

  const rawRows = Array.isArray(payload?.data?.[selectedCountry]) ? payload.data[selectedCountry] : [];
  const rows = rawRows.filter((r) => r.gender === selectedGender);

  const countries = Array.isArray(payload?.countries)
    ? payload.countries
    : Object.keys(payload?.data || {});

  const genderOptions = ["All (Mix)", "Male", "Female"];

  return (
    <section className="chart-card span-6">
      <header
        className="chart-card__header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <div>
          <h2 className="chart-card__title">Profile completeness & job disclosure ratio</h2>
          <p className="chart-card__subtitle">
            100% stacked breakdown across email format, job disclosure & full profile
          </p>
        </div>

        {status === "success" && (
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <div
              role="group"
              aria-label="Filter by gender"
              style={{
                display: "inline-flex",
                background: "#f1f5f9",
                padding: "3px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
              }}
            >
              {genderOptions.map((g) => {
                const isActive = selectedGender === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setSelectedGender(g)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "6px",
                      border: "none",
                      background: isActive ? "#0891b2" : "transparent",
                      color: isActive ? "#ffffff" : "#16233a",
                      fontSize: "11px",
                      fontWeight: 600,
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                  >
                    {g}
                  </button>
                );
              })}
            </div>

            {countries.length > 0 && (
              <select
                value={selectedCountry}
                onChange={(e) => setSelectedCountry(e.target.value)}
                aria-label="Filter by country"
                style={{
                  padding: "5px 10px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  color: "#16233a",
                  fontSize: "12px",
                  fontWeight: 500,
                  cursor: "pointer",
                }}
              >
                {countries.map((country) => (
                  <option key={country} value={country}>
                    {country === "All" ? "All Countries" : country}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </header>

      <div className="chart-card__body" style={{ height: 390 }}>
        {status === "loading" && <div className="chart-card__state">Loading...</div>}
        {status === "error" && <div className="chart-card__state is-error">{error}</div>}
        {status === "success" && rows.length === 0 && (
          <div className="chart-card__state">No data available for {selectedCountry}.</div>
        )}
        {status === "success" && rows.length > 0 && (
          <AmChart
            key={`${selectedCountry}-${selectedGender}`}
            data={rows}
            build={privacyHorizontalRatioChart}
            height={390}
          />
        )}
      </div>
    </section>
  );
}

function WorldHeatmapCard() {
  const [status, setStatus] = useState("loading");
  const [payload, setPayload] = useState(null);
  const [selectedYear, setSelectedYear] = useState("All Years");
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${BASE_URL}/api/customers/world-heatmap`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        return res.json();
      })
      .then((data) => {
        setPayload(data);
        setStatus("success");
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setError(err.message);
          setStatus("error");
        }
      });
    return () => controller.abort();
  }, []);

  const years = Array.isArray(payload?.years) ? payload.years : ["All Years"];
  const rows = Array.isArray(payload?.data?.[selectedYear]) ? payload.data[selectedYear] : [];

  return (
    <section className="chart-card span-6">
      <header
        className="chart-card__header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <div>
          <h2 className="chart-card__title">Purchases intensity world map</h2>
          <p className="chart-card__subtitle">
            Hover over any hotspot to inspect city purchase counts
          </p>
        </div>

        {status === "success" && years.length > 0 && (
          <div
            role="group"
            aria-label="Filter by year"
            style={{
              display: "inline-flex",
              flexWrap: "wrap",
              background: "#f1f5f9",
              padding: "3px",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              gap: "2px",
            }}
          >
            {years.map((yr) => {
              const isActive = selectedYear === yr;
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setSelectedYear(yr)}
                  style={{
                    padding: "4px 9px",
                    borderRadius: "6px",
                    border: "none",
                    background: isActive ? "#0891b2" : "transparent",
                    color: isActive ? "#ffffff" : "#16233a",
                    fontSize: "11px",
                    fontWeight: 600,
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  {yr}
                </button>
              );
            })}
          </div>
        )}
      </header>

      <div className="chart-card__body" style={{ height: 390 }}>
        {status === "loading" && <div className="chart-card__state">Loading...</div>}
        {status === "error" && <div className="chart-card__state is-error">{error}</div>}
        {status === "success" && rows.length === 0 && (
          <div className="chart-card__state">No purchase data available for {selectedYear}.</div>
        )}
        {status === "success" && rows.length > 0 && (
          <AmChart
            key={selectedYear}
            data={rows}
            build={worldPurchasesHeatmapChart}
            height={390}
          />
        )}
      </div>
    </section>
  );
}

export default function CustomerAnalysis() {
  return (
    <div className="ta-grid">
      <CustomerKpis />

      <ChartCard
        className="span-6"
        title="Gender distribution"
        subtitle="Customer breakdown by gender"
        endpoint="/api/customers/gender"
        build={buildGender}
        height={340}
      />
      <ChartCard
        className="span-6"
        title="Age groups"
        subtitle="Number of customers per age bracket"
        endpoint="/api/customers/age-groups"
        build={buildAgeGroups}
        height={340}
      />

      <ChartCard
        className="span-6"
        title="Top 10 cities"
        subtitle="Cities with the highest customer count"
        endpoint="/api/customers/top-cities"
        build={buildTopCities}
        height={380}
      />
      <ChartCard
        className="span-6"
        title="Top 10 jobs"
        subtitle="Most common disclosed professions"
        endpoint="/api/customers/top-jobs"
        build={buildTopJobs}
        height={380}
      />

      <PrivacyRatioCard />
      <WorldHeatmapCard />
    </div>
  );
}