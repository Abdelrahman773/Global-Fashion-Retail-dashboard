import * as am5 from "@amcharts/amcharts5";
import * as am5xy from "@amcharts/amcharts5/xy";
import * as am5percent from "@amcharts/amcharts5/percent";
import * as am5map from "@amcharts/amcharts5/map";
import am5geodata_worldLow from "@amcharts/amcharts5-geodata/worldLow";

// Index order is relied on by TransactionAnalysis.jsx: 0 ocean, 1 deep indigo, 2 royal blue, 3 sky, 4 indigo-violet.
export const PALETTE = [
  "#0891b2", // ocean (bluer than the old teal)
  "#3730a3", // deep indigo
  "#2563eb", // royal blue
  "#38bdf8", // sky
  "#6366f1", // indigo-violet
  "#0f766e", // deep teal
  "#475569", // slate
  "#7dd3fc", // light sky
];
const INK = am5.color("#16233a");
const TEXT = am5.color("#66748b");
const GRID = am5.color("#e3e8f0");
const WHITE = am5.color("#ffffff");

// Gradient end colour for each PALETTE slot (same index): base colour -> end colour.
const GRADIENT_END = [
  "#5eead4", // ocean   -> mint
  "#8b5cf6", // indigo  -> violet
  "#22d3ee", // blue    -> cyan
  "#818cf8", // sky     -> periwinkle
  "#a78bfa", // violet  -> lavender
  "#2dd4bf", // deep teal -> aqua
  "#94a3b8", // slate   -> light slate
  "#c7d2fe", // light sky -> pale indigo
];

/** Two-colour linear gradient for a palette colour. flip swaps which end comes first. */
function gradient(root, hex, rotation = 0, flip = false) {
  const i = PALETTE.indexOf(hex.toLowerCase());
  const from = am5.color(hex);
  const to = i >= 0 ? am5.color(GRADIENT_END[i]) : am5.Color.lighten(from, 0.35);
  const stops = flip ? [{ color: to }, { color: from }] : [{ color: from }, { color: to }];
  return am5.LinearGradient.new(root, { rotation, stops });
}

/** Chart-friendly rows have one label field and one numeric field; find them. */
export function inferKeys(rows) {
  const sample = rows[0] ?? {};
  const keys = Object.keys(sample);
  const valKey =
    ["count", "revenue", "value"].find((k) => k in sample) ??
    keys.find((k) => typeof sample[k] === "number");
  const catKey = keys.find((k) => k !== valKey);
  return { catKey, valKey };
}

function styleAxis(renderer, { grid = true, category = false } = {}) {
  renderer.labels.template.setAll({ fill: category ? INK : TEXT, fontSize: 12 });
  renderer.grid.template.setAll({
    stroke: GRID,
    strokeOpacity: grid ? 1 : 0,
    strokeDasharray: grid ? [3, 4] : undefined,
  });
}

function addCursor(root, chart) {
  const cursor = chart.set("cursor", am5xy.XYCursor.new(root, { behavior: "none" }));
  cursor.lineX.set("visible", false);
  cursor.lineY.set("visible", false);
}

export function donutChart(root, rows) {
  const { catKey, valKey } = inferKeys(rows);
  const total = rows.reduce((sum, r) => sum + (r[valKey] || 0), 0);

  const chart = root.container.children.push(
    am5percent.PieChart.new(root, { innerRadius: am5.percent(72), layout: root.verticalLayout })
  );
  const series = chart.series.push(
    am5percent.PieSeries.new(root, { valueField: valKey, categoryField: catKey })
  );
  series.get("colors").set("colors", PALETTE.map((c) => am5.color(c)));
  series.slices.template.setAll({
    stroke: WHITE,
    strokeWidth: 3,
    cornerRadius: 4,
    tooltipText: "{category}: {value.formatNumber('#,###')} ({valuePercentTotal.formatNumber('0.0')}%)",
  });
  series.slices.template.adapters.add("fillGradient", (_, target) => {
    const base = target.get("fill");
    return base ? gradient(root, base.toCSSHex(), 45) : undefined;
  });
  series.labels.template.set("visible", false);
  series.ticks.template.set("visible", false);
  series.data.setAll(rows);

  // Total in the donut's centre
  chart.seriesContainer.children.push(
    am5.Label.new(root, {
      text: `[bold fontSize:24px #16233a]${root.numberFormatter.format(total)}[/]\n[fontSize:12px]total[/]`,
      textAlign: "center",
      centerX: am5.p50,
      centerY: am5.p50,
      fill: TEXT,
    })
  );

  const legend = chart.children.push(
    am5.Legend.new(root, { centerX: am5.percent(50), x: am5.percent(50), marginTop: 12 })
  );
  legend.labels.template.setAll({ fill: INK, fontSize: 12 });
  legend.markers.template.setAll({ width: 10, height: 10 });
  legend.markerRectangles.template.setAll({ cornerRadiusTL: 5, cornerRadiusTR: 5, cornerRadiusBL: 5, cornerRadiusBR: 5 });
  legend.data.setAll(series.dataItems);
}

export function barChart(
  root,
  rows,
  { horizontal = false, limit, color = PALETTE[0], sort = true } = {}
) {
  const { catKey, valKey } = inferKeys(rows);
  let data = sort ? [...rows].sort((a, b) => b[valKey] - a[valKey]) : [...rows];
  if (limit) data = data.slice(0, limit);

  const chart = root.container.children.push(
    am5xy.XYChart.new(root, { panX: false, panY: false, layout: root.verticalLayout })
  );

  const catRenderer = horizontal
    ? am5xy.AxisRendererY.new(root, { inversed: true, minGridDistance: 18, cellStartLocation: 0.2, cellEndLocation: 0.8 })
    : am5xy.AxisRendererX.new(root, { minGridDistance: 30, cellStartLocation: 0.18, cellEndLocation: 0.82 });
  const valRenderer = horizontal ? am5xy.AxisRendererX.new(root, {}) : am5xy.AxisRendererY.new(root, {});
  styleAxis(catRenderer, { grid: false, category: true });
  styleAxis(valRenderer);
  catRenderer.labels.template.setAll({ maxWidth: 190, oversizedBehavior: "truncate" });

  const catAxis = (horizontal ? chart.yAxes : chart.xAxes).push(
    am5xy.CategoryAxis.new(root, { categoryField: catKey, renderer: catRenderer })
  );
  const valAxis = (horizontal ? chart.xAxes : chart.yAxes).push(
    am5xy.ValueAxis.new(root, { renderer: valRenderer, min: 0 })
  );

  const series = chart.series.push(
    am5xy.ColumnSeries.new(root, {
      xAxis: horizontal ? valAxis : catAxis,
      yAxis: horizontal ? catAxis : valAxis,
      ...(horizontal
        ? { valueXField: valKey, categoryYField: catKey }
        : { valueYField: valKey, categoryXField: catKey }),
      fill: am5.color(color),
      stroke: am5.color(color),
      tooltip: am5.Tooltip.new(root, {
        labelText: horizontal
          ? "{categoryY}: {valueX.formatNumber('#,###')}"
          : "{categoryX}: {valueY.formatNumber('#,###')}",
      }),
    })
  );
  series.columns.template.setAll({
    ...(horizontal ? { cornerRadiusTR: 7, cornerRadiusBR: 7 } : { cornerRadiusTL: 8, cornerRadiusTR: 8 }),
    strokeOpacity: 0,
    fillGradient: horizontal ? gradient(root, color, 0) : gradient(root, color, 90, true),
  });

  catAxis.data.setAll(data);
  series.data.setAll(data);
  addCursor(root, chart);
}

export function lineChart(root, rows) {
  const color = am5.color(PALETTE[0]);
  const data = rows
    .map((r) => ({
      ts: new Date(/^\d{4}-\d{2}$/.test(r.date) ? `${r.date}-01` : r.date).getTime(),
      revenue: r.revenue,
    }))
    .sort((a, b) => a.ts - b.ts);

  const chart = root.container.children.push(
    am5xy.XYChart.new(root, { panX: true, wheelX: "panX", wheelY: "zoomX", pinchZoomX: true })
  );

  const xRenderer = am5xy.AxisRendererX.new(root, { minGridDistance: 70 });
  const yRenderer = am5xy.AxisRendererY.new(root, {});
  styleAxis(xRenderer, { grid: false });
  styleAxis(yRenderer);

  const xAxis = chart.xAxes.push(
    am5xy.DateAxis.new(root, { baseInterval: { timeUnit: "month", count: 1 }, renderer: xRenderer })
  );
  const yAxis = chart.yAxes.push(
    am5xy.ValueAxis.new(root, { renderer: yRenderer, min: 0 })
  );

  const series = chart.series.push(
    am5xy.LineSeries.new(root, {
      xAxis,
      yAxis,
      valueXField: "ts",
      valueYField: "revenue",
      fill: color,
      stroke: color,
      tooltip: am5.Tooltip.new(root, { labelText: "{valueX.formatDate('MMM yyyy')}: {valueY.formatNumber('#,###')}" }),
    })
  );
  series.strokes.template.setAll({
    strokeWidth: 3,
    strokeGradient: gradient(root, PALETTE[0], 0),
  });
  series.fills.template.setAll({
    visible: true,
    fillOpacity: 1,
    fillGradient: am5.LinearGradient.new(root, {
      rotation: 90,
      stops: [
        { color, opacity: 0.32 },
        { color, opacity: 0 },
      ],
    }),
  });
  series.bullets.push(() =>
    am5.Bullet.new(root, {
      sprite: am5.Circle.new(root, { radius: 4.5, fill: WHITE, stroke: color, strokeWidth: 2.5 }),
    })
  );

  series.data.setAll(data);
  addCursor(root, chart);
  series.appear(800);
}

/** 100% Stacked Horizontal Ratio Bar Chart (2 clean segments per bar) */
export function privacyHorizontalRatioChart(root, rows) {
  const row = rows[0] || {};
  const total = row.total || 0;

  const pct = (val) => (total > 0 ? Number(((val / total) * 100).toFixed(1)) : 0);

  const validEmailPct = pct(row.validEmails || 0);
  const invalidEmailPct = Number((100 - validEmailPct).toFixed(1));

  const disclosedJobPct = pct(row.disclosedJobs || 0);
  const undisclosedJobPct = Number((100 - disclosedJobPct).toFixed(1));

  const completePct = pct(row.completeProfiles || 0);
  const incompletePct = Number((100 - completePct).toFixed(1));

  const chartData = [
    {
      metric: "Email Format",
      positivePct: validEmailPct,
      negativePct: invalidEmailPct,
      positiveCount: row.validEmails || 0,
      negativeCount: row.missingEmails || 0,
      positiveLabel: "Valid",
      negativeLabel: "Invalid",
      positiveColor: am5.color(PALETTE[0]),
    },
    {
      metric: "Job Disclosure",
      positivePct: disclosedJobPct,
      negativePct: undisclosedJobPct,
      positiveCount: row.disclosedJobs || 0,
      negativeCount: row.undisclosedJobs || 0,
      positiveLabel: "Disclosed",
      negativeLabel: "Undisclosed",
      positiveColor: am5.color(PALETTE[1]),
    },
    {
      metric: "Profile Completeness",
      positivePct: completePct,
      negativePct: incompletePct,
      positiveCount: row.completeProfiles || 0,
      negativeCount: row.incompleteProfiles || 0,
      positiveLabel: "Complete",
      negativeLabel: "Incomplete",
      positiveColor: am5.color(PALETTE[5]),
    },
  ];

  const chart = root.container.children.push(
    am5xy.XYChart.new(root, {
      panX: false,
      panY: false,
      layout: root.verticalLayout,
    })
  );

  const yRenderer = am5xy.AxisRendererY.new(root, {
    inversed: true,
    minGridDistance: 20,
    cellStartLocation: 0.22,
    cellEndLocation: 0.78,
  });
  yRenderer.grid.template.set("visible", false);
  yRenderer.labels.template.setAll({ fill: INK, fontSize: 12, fontWeight: "600" });

  const xRenderer = am5xy.AxisRendererX.new(root, {});
  xRenderer.grid.template.setAll({ stroke: GRID, strokeDasharray: [3, 4] });
  xRenderer.labels.template.setAll({ fill: TEXT, fontSize: 11 });

  const yAxis = chart.yAxes.push(
    am5xy.CategoryAxis.new(root, { categoryField: "metric", renderer: yRenderer })
  );
  const xAxis = chart.xAxes.push(
    am5xy.ValueAxis.new(root, {
      min: 0,
      max: 100,
      strictMinMax: true,
      calculateTotals: true,
      numberFormat: "#'%'",
      renderer: xRenderer,
    })
  );

  yAxis.data.setAll(chartData);

  // Segment 1: Positive / Complete part
  const posSeries = chart.series.push(
    am5xy.ColumnSeries.new(root, {
      name: "Complete / Disclosed",
      xAxis,
      yAxis,
      valueXField: "positivePct",
      categoryYField: "metric",
      stacked: true,
      fill: am5.color(PALETTE[0]),
      strokeOpacity: 0,
    })
  );
  posSeries.columns.template.setAll({
    height: am5.percent(78),
    cornerRadiusTL: 6,
    cornerRadiusBL: 6,
    templateField: "colSettings",
    tooltipText: "[bold]{metric} — {positiveLabel}[/]\n{positivePct}% ({positiveCount.formatNumber('#,###')} customers)",
  });
  posSeries.bullets.push(() =>
    am5.Bullet.new(root, {
      locationX: 0.5,
      locationY: 0.5,
      sprite: am5.Label.new(root, {
        text: "{positiveLabel} ({positivePct}%)",
        fill: WHITE,
        fontSize: 11,
        fontWeight: "600",
        centerX: am5.p50,
        centerY: am5.p50,
        populateText: true,
      }),
    })
  );

  // Segment 2: Remaining / Incomplete part
  const negSeries = chart.series.push(
    am5xy.ColumnSeries.new(root, {
      name: "Incomplete / Undisclosed",
      xAxis,
      yAxis,
      valueXField: "negativePct",
      categoryYField: "metric",
      stacked: true,
      fill: am5.color("#cbd5e1"),
      strokeOpacity: 0,
    })
  );
  negSeries.columns.template.setAll({
    height: am5.percent(78),
    cornerRadiusTR: 6,
    cornerRadiusBR: 6,
    fill: am5.color("#cbd5e1"),
    tooltipText: "[bold]{metric} — {negativeLabel}[/]\n{negativePct}% ({negativeCount.formatNumber('#,###')} customers)",
  });
  negSeries.bullets.push(() =>
    am5.Bullet.new(root, {
      locationX: 0.5,
      locationY: 0.5,
      sprite: am5.Label.new(root, {
        text: "{negativeLabel} ({negativePct}%)",
        fill: INK,
        fontSize: 11,
        fontWeight: "600",
        centerX: am5.p50,
        centerY: am5.p50,
        populateText: true,
      }),
    })
  );

  const styledData = chartData.map((d) => ({
    ...d,
    colSettings: { fill: d.positiveColor },
  }));

  posSeries.data.setAll(styledData);
  negSeries.data.setAll(styledData);
}

/** Interactive Geographic World Density Heatmap with Radial Glowing Hotspots */
export function worldPurchasesHeatmapChart(root, rows) {
  const maxPurchases = rows.reduce((m, r) => Math.max(m, r.purchases || 0), 1);

  const chart = root.container.children.push(
    am5map.MapChart.new(root, {
      panX: "translateX",
      panY: "translateY",
      wheelY: "zoom",
      projection: am5map.geoNaturalEarth1(),
      layout: root.verticalLayout,
    })
  );

  // Base world countries layer
  const polygonSeries = chart.series.push(
    am5map.MapPolygonSeries.new(root, {
      geoJSON: am5geodata_worldLow,
      exclude: ["AQ"], // hide Antarctica for cleaner view
    })
  );
  polygonSeries.mapPolygons.template.setAll({
    fill: am5.color("#e2e8f0"),
    stroke: WHITE,
    strokeWidth: 0.6,
    tooltipText: "{name}",
  });
  polygonSeries.mapPolygons.template.states.create("hover", {
    fill: am5.color("#cbd5e1"),
  });

  // Glowing heat spots layer
  const pointSeries = chart.series.push(
    am5map.MapPointSeries.new(root, {
      latitudeField: "latitude",
      longitudeField: "longitude",
    })
  );

  pointSeries.bullets.push((root, _, dataItem) => {
    const item = dataItem.dataContext || {};
    const val = item.purchases || 0;
    const ratio = Math.min(1, Math.max(0.15, Math.sqrt(val / maxPurchases)));
    const glowRadius = Math.round(14 + ratio * 24);
    const coreRadius = Math.round(3 + ratio * 5);

    const container = am5.Container.new(root, {
      cursorOverStyle: "pointer",
      tooltipText: "[bold]{city}, {country}[/]\nPurchases: {purchases.formatNumber('#,###')}",
    });

    // Outer soft radial glow (yellow -> orange -> deep red)
    const glowColor =
      ratio > 0.72
        ? am5.color("#dc2626")
        : ratio > 0.42
        ? am5.color("#f97316")
        : am5.color("#facc15");

    container.children.push(
      am5.Circle.new(root, {
        radius: glowRadius,
        fillGradient: am5.RadialGradient.new(root, {
          stops: [
            { color: am5.color("#ffffff"), opacity: ratio > 0.65 ? 0.95 : 0.7 },
            { color: glowColor, opacity: 0.75 },
            { color: am5.color("#f97316"), opacity: 0.35 },
            { color: am5.color("#facc15"), opacity: 0 },
          ],
        }),
      })
    );

    // Bright hot center dot
    container.children.push(
      am5.Circle.new(root, {
        radius: coreRadius,
        fill: ratio > 0.6 ? am5.color("#ffffff") : am5.color("#fef08a"),
        stroke: am5.color("#b91c1c"),
        strokeWidth: 1.5,
      })
    );

    return am5.Bullet.new(root, { sprite: container });
  });

  pointSeries.data.setAll(rows);

  // Heat intensity legend at the bottom
  const heatLegend = chart.children.push(
    am5.HeatLegend.new(root, {
      orientation: "horizontal",
      startColor: am5.color("#fef08a"),
      endColor: am5.color("#b91c1c"),
      startText: "Low",
      endText: "High",
      stepCount: 5,
      width: am5.percent(45),
      centerX: am5.p50,
      x: am5.p50,
      marginTop: 6,
    })
  );
  heatLegend.startLabel.setAll({ fontSize: 11, fill: TEXT });
  heatLegend.endLabel.setAll({ fontSize: 11, fill: TEXT });
  heatLegend.set("minValue", 0);
  heatLegend.set("maxValue", maxPurchases);
}

/**
- Scatter plot of store locations: x = longitude, y = latitude, one dot per store.
- Expects rows like { store_id, store, city, country, latitude, longitude }.
 */
export function storeCoordinatesChart(root, rows) {
  const data = rows
    .map((r) => ({
      lat: Number(r.latitude),
      lng: Number(r.longitude),
      store: r.store,
      city: r.city,
      country: r.country,
    }))
    .filter((d) => Number.isFinite(d.lat) && Number.isFinite(d.lng));

  const chart = root.container.children.push(
    am5xy.XYChart.new(root, {
      panX: true,
      panY: true,
      wheelX: "zoomX",
      wheelY: "zoomY",
      pinchZoomX: true,
      pinchZoomY: true,
      layout: root.verticalLayout,
    })
  );

  const xRenderer = am5xy.AxisRendererX.new(root, { minGridDistance: 60 });
  const yRenderer = am5xy.AxisRendererY.new(root, { minGridDistance: 40 });
  styleAxis(xRenderer);
  styleAxis(yRenderer);

  const xAxis = chart.xAxes.push(
    am5xy.ValueAxis.new(root, { renderer: xRenderer, extraMin: 0.05, extraMax: 0.05 })
  );
  const yAxis = chart.yAxes.push(
    am5xy.ValueAxis.new(root, { renderer: yRenderer, extraMin: 0.05, extraMax: 0.05 })
  );

  xAxis.children.push(
    am5.Label.new(root, { text: "Longitude", x: am5.p50, centerX: am5.p50, fill: TEXT, fontSize: 12 })
  );
  yAxis.children.unshift(
    am5.Label.new(root, { text: "Latitude", rotation: -90, y: am5.p50, centerX: am5.p50, fill: TEXT, fontSize: 12 })
  );

  const color = am5.color(PALETTE[0]);
  const series = chart.series.push(
    am5xy.LineSeries.new(root, {
      xAxis,
      yAxis,
      valueXField: "lng",
      valueYField: "lat",
      stroke: color,
      fill: color,
    })
  );
  series.strokes.template.set("visible", false);

  series.bullets.push(() =>
    am5.Bullet.new(root, {
      sprite: am5.Circle.new(root, {
        radius: 5,
        fill: color,
        fillOpacity: 0.75,
        stroke: WHITE,
        strokeWidth: 1.5,
        tooltip: am5.Tooltip.new(root, {}),
        tooltipText:
          "{store}\n{city}, {country}\nLat: {valueY.formatNumber('0.0000')}  Lng: {valueX.formatNumber('0.0000')}",
      }),
    })
  );

  series.data.setAll(data);
  addCursor(root, chart);
  series.appear(800);
}