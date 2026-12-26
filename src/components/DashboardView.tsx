import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowUpDown, RotateCcw, X } from "lucide-react";
import type { AnalyticsPayload, StoreRow } from "../types/analytics";
import { downloadFromUrl } from "../utils/download";
import { fmtCompactINR, fmtINR, fmtNum, fmtPct, fmtSignedINR } from "../utils/format";

interface Props {
  data: AnalyticsPayload;
}

const CITIES = ["All", "Bengaluru", "Mumbai", "Gurugram", "Hyderabad"];
const BANDS = ["All", "Night (00-04)", "Day (06-22)", "Late Evening (22-24)"];
const GROUPS = [
  { value: "All", label: "All Users" },
  { value: "free_delivery", label: "Free Delivery" },
  { value: "control", label: "Control (₹25)" },
];

export default function DashboardView({ data }: Props) {
  const [city, setCity] = useState("All");
  const [band, setBand] = useState("All");
  const [weekMode, setWeekMode] = useState<"post" | "all" | number>("post");
  const [group, setGroup] = useState("All");
  const [sortCol, setSortCol] = useState<"cm_per_order" | "orders" | "on_time_pct" | "aov">("cm_per_order");
  const [sortAsc, setSortAsc] = useState(true);
  const [selectedStore, setSelectedStore] = useState<StoreRow | null>(null);

  const hasFilters = city !== "All" || band !== "All" || weekMode !== "post" || group !== "All";

  const resetFilters = () => {
    setCity("All");
    setBand("All");
    setWeekMode("post");
    setGroup("All");
  };

  // Compute exact cross-filtered KPIs from pre-aggregated cube
  const kpis = useMemo(() => {
    const filtered = data.cube.filter((cell) => {
      if (city !== "All" && cell.c !== city) return false;
      if (band !== "All" && cell.b !== band) return false;
      if (group !== "All" && cell.e !== group) return false;
      if (weekMode === "post" && cell.w < 9) return false;
      if (typeof weekMode === "number" && cell.w !== weekMode) return false;
      return true;
    });

    const orders = filtered.reduce((s, r) => s + r.n, 0);
    const gmv = filtered.reduce((s, r) => s + r.gmv, 0);
    const ref = filtered.reduce((s, r) => s + r.ref, 0);
    const nr = filtered.reduce((s, r) => s + r.nr, 0);
    const rc = filtered.reduce((s, r) => s + r.rc, 0);
    const pkg = filtered.reduce((s, r) => s + r.pkg, 0);
    const ot = filtered.reduce((s, r) => s + r.ot, 0);
    const uSum = filtered.reduce((s, r) => s + r.u, 0);
    const repSum = filtered.reduce((s, r) => s + r.rep, 0);

    // Compute exact fixed night store cost matching selected city / week / group slice
    const includesNight = band === "All" || band === "Night (00-04)";
    let activePostWeeks = 0;
    if (weekMode === "post" || weekMode === "all") activePostWeeks = 8;
    else if (weekMode >= 9) activePostWeeks = 1;

    let fixedStoreCost = 0;
    if (includesNight && activePostWeeks > 0) {
      const storeCount = city === "All" ? 16 : 4;
      const baseFixed = storeCount * activePostWeeks * 7 * 2300;
      // If filtered to single experiment group, attribute fixed cost proportionally to group's share of night orders
      if (group === "All") {
        fixedStoreCost = baseFixed;
      } else {
        const nightTotalAll = data.cube
          .filter((c) => c.b === "Night (00-04)" && (city === "All" || c.c === city) && (weekMode === "post" ? c.w >= 9 : weekMode === "all" ? true : c.w === weekMode))
          .reduce((s, r) => s + r.n, 0);
        const nightGroup = filtered
          .filter((c) => c.b === "Night (00-04)")
          .reduce((s, r) => s + r.n, 0);
        fixedStoreCost = nightTotalAll > 0 ? baseFixed * (nightGroup / nightTotalAll) : 0;
      }
    }

    const totalCM = nr - rc - pkg - fixedStoreCost;

    // Exact unique customer repeat rate for canonical all-week post-launch slices; cell-weighted for ad-hoc slices
    let repeatRate = uSum > 0 ? (100 * repSum) / uSum : 0;
    let repeatExact = false;
    if (weekMode === "post" && group === "All") {
      if (band === "Night (00-04)") {
        repeatRate = data.city_repeat[`${city}|Night`] ?? repeatRate;
        repeatExact = true;
      } else if (band === "All") {
        repeatRate = data.city_repeat[`${city}|All`] ?? repeatRate;
        repeatExact = true;
      }
    }

    return {
      orders,
      gmv,
      netGmv: gmv - ref,
      aov: orders > 0 ? gmv / orders : 0,
      cmPerOrder: orders > 0 ? totalCM / orders : 0,
      totalCM,
      fixedStoreCost,
      onTimePct: orders > 0 ? (100 * ot) / orders : 0,
      refundPct: gmv > 0 ? (100 * ref) / gmv : 0,
      repeatRate,
      repeatExact,
    };
  }, [data, city, band, weekMode, group]);

  // Weekly chart series respecting city/band/group filters
  const weeklySeries = useMemo(() => {
    const weeks = weekMode === "all" ? Array.from({ length: 16 }, (_, i) => i + 1) : Array.from({ length: 8 }, (_, i) => i + 9);
    return weeks.map((wk) => {
      const cells = data.cube.filter(
        (c) =>
          c.w === wk &&
          (city === "All" || c.c === city) &&
          (group === "All" || c.e === group)
      );
      const nightN = cells.filter((c) => c.b === "Night (00-04)").reduce((s, r) => s + r.n, 0);
      const dayN = cells.filter((c) => c.b !== "Night (00-04)").reduce((s, r) => s + r.n, 0);
      const activeCells = band === "All" ? cells : cells.filter((c) => c.b === band);
      const nAct = activeCells.reduce((s, r) => s + r.n, 0);
      const vm = activeCells.reduce((s, r) => s + r.nr - r.rc - r.pkg, 0);
      const includesNight = (band === "All" || band === "Night (00-04)") && wk >= 9;
      let fixed = 0;
      if (includesNight) {
        const baseFixed = (city === "All" ? 16 : 4) * 7 * 2300;
        if (group === "All") fixed = baseFixed;
        else {
          const allN = data.cube
            .filter((c) => c.w === wk && c.b === "Night (00-04)" && (city === "All" || c.c === city))
            .reduce((s, r) => s + r.n, 0);
          fixed = allN > 0 ? baseFixed * (nightN / allN) : 0;
        }
      }
      const wkInfo = data.unit_economics.weekly_overview.find((w) => w.week === wk);
      return {
        label: `W${wk}`,
        date: wkInfo?.date_label || "",
        nightOrders: nightN,
        dayOrders: dayN,
        cmPerOrder: nAct > 0 ? Number(((vm - fixed) / nAct).toFixed(2)) : 0,
      };
    });
  }, [data, city, band, group, weekMode]);

  // City comparison respecting current filters (night vs day)
  const cityComparison = useMemo(() => {
    return ["Bengaluru", "Mumbai", "Gurugram", "Hyderabad"].map((ct) => {
      const cells = data.cube.filter(
        (c) =>
          c.c === ct &&
          (band === "All" || c.b === band) &&
          (group === "All" || c.e === group) &&
          (weekMode === "post" ? c.w >= 9 : weekMode === "all" ? true : c.w === weekMode)
      );
      const n = cells.reduce((s, r) => s + r.n, 0);
      const vm = cells.reduce((s, r) => s + r.nr - r.rc - r.pkg, 0);
      const includesNight = band === "All" || band === "Night (00-04)";
      const postWks = weekMode === "post" || weekMode === "all" ? 8 : weekMode >= 9 ? 1 : 0;
      let fixed = 0;
      if (includesNight && postWks > 0) {
        const baseFixed = 4 * postWks * 7 * 2300;
        if (group === "All") fixed = baseFixed;
        else {
          const allN = data.cube
            .filter(
              (c) =>
                c.c === ct &&
                c.b === "Night (00-04)" &&
                (weekMode === "post" ? c.w >= 9 : weekMode === "all" ? true : c.w === weekMode)
            )
            .reduce((s, r) => s + r.n, 0);
          const gN = cells.filter((c) => c.b === "Night (00-04)").reduce((s, r) => s + r.n, 0);
          fixed = allN > 0 ? baseFixed * (gN / allN) : 0;
        }
      }
      return {
        city: ct,
        orders: n,
        cmPerOrder: n > 0 ? Number(((vm - fixed) / n).toFixed(2)) : 0,
        varPerOrder: n > 0 ? Number((vm / n).toFixed(2)) : 0,
      };
    });
  }, [data, band, group, weekMode]);

  // Store drill-down rows
  const storeRows = useMemo(() => {
    const periodFilter = band === "Night (00-04)" ? "Night" : band === "Day (06-22)" || band === "Late Evening (22-24)" ? "Day" : "Night";
    const rows = data.store_drilldown.filter((s) => {
      if (city !== "All" && s.city !== city) return false;
      if (s.period !== periodFilter) return false;
      return true;
    });
    return [...rows].sort((a, b) => {
      const diff = a[sortCol] - b[sortCol];
      return sortAsc ? diff : -diff;
    });
  }, [data, city, band, sortCol, sortAsc]);

  const toggleSort = (col: typeof sortCol) => {
    if (sortCol === col) setSortAsc(!sortAsc);
    else {
      setSortCol(col);
      setSortAsc(col === "cm_per_order");
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Hero Summary Banner (Single Focal Anchor) */}
      <section className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-slate-500 mb-1.5">
            Executive Overview · 16 weeks (Aug 3 – Nov 22, 2026) · Night launch Sep 28 (Week 9)
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900" style={{ textWrap: "balance" }}>
            Late-night delivery loses ₹21.52 per order — fixable by ending free delivery and cutting 4 dark stores
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Before fixed store overhead, night orders earn <span className="font-mono font-medium text-emerald-700">+₹48.71/order</span>.
            The ₹25 fee waiver destroyed unit economics without lifting conversion (p = 0.377), and its volume lift decayed from +36.6% in Week 9 to -0.03% by Week 16.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => downloadFromUrl("/api/sql", "zippto_queries.sql").catch(() => {})}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Download SQL Queries
          </button>
        </div>
      </section>

      {/* Interactive Cross-Filter Toolbar */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex items-center gap-2">
          <label htmlFor="flt-city" className="text-xs font-medium text-slate-500 whitespace-nowrap">
            City
          </label>
          <select
            id="flt-city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {c === "All" ? "All 4 Cities" : c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="flt-band" className="text-xs font-medium text-slate-500 whitespace-nowrap">
            Hour Band
          </label>
          <select
            id="flt-band"
            value={band}
            onChange={(e) => setBand(e.target.value)}
            className="text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {BANDS.map((b) => (
              <option key={b} value={b}>
                {b === "All" ? "All Hours (24h)" : b}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="flt-week" className="text-xs font-medium text-slate-500 whitespace-nowrap">
            Week
          </label>
          <select
            id="flt-week"
            value={String(weekMode)}
            onChange={(e) => {
              const v = e.target.value;
              setWeekMode(v === "post" || v === "all" ? v : Number(v));
            }}
            className="text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="post">Since Launch (W9–W16)</option>
            <option value="all">All 16 Weeks (W1–W16)</option>
            {data.unit_economics.weekly_overview.map((w) => (
              <option key={w.week} value={w.week}>
                W{w.week} ({w.date_label})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          {GROUPS.map((g) => (
            <button
              key={g.value}
              type="button"
              onClick={() => setGroup(g.value)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                group === g.value
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="ml-auto flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Filters
          </button>
        )}
      </section>

      {/* 6 Core KPI Metrics Strip */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Delivered Orders</div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900">
            {fmtNum(kpis.orders)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {band === "All" ? "Selected slice" : band}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Net GMV</div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900">
            {fmtCompactINR(kpis.netGmv)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Refunds: {fmtPct(kpis.refundPct)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Avg Order Value</div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900">
            {fmtINR(kpis.aov, 2)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Gross GMV / order
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Margin / Order</div>
          <div
            className={`mt-1.5 text-xl font-bold font-mono tabular-nums ${
              kpis.cmPerOrder < 0 ? "text-red-600" : "text-emerald-700"
            }`}
          >
            {fmtSignedINR(kpis.cmPerOrder, 2)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Total: {fmtCompactINR(kpis.totalCM)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Repeat Rate</div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900">
            {fmtPct(kpis.repeatRate)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {kpis.repeatExact ? "Exact 2+ orders" : "Weekly-cell avg"}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">On-Time Delivery</div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900">
            {fmtPct(kpis.onTimePct)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Within promised mins
          </div>
        </div>
      </section>

      {/* Primary Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Weekly Order Volume & Contribution Margin / Order
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {weekMode === "all" ? "Full 16-week history (Night launched W9)" : "Post-launch weeks 9–16"} · {city === "All" ? "All cities" : city} · {band === "All" ? "All hours" : band}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 shrink-0">
              <span>Day</span>
              <span>·</span>
              <span className="text-blue-700 font-medium">Night</span>
              <span>·</span>
              <span className="text-slate-900 font-medium">CM/Order (₹)</span>
            </div>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={weeklySeries} margin={{ top: 8, right: 12, bottom: 0, left: -6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} />
                <YAxis yAxisId="vol" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <YAxis yAxisId="cm" orientation="right" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e2e8f0", boxShadow: "0 4px 12px rgba(15,23,42,0.06)" }}
                  formatter={(value, name) => {
                    const num = Number(value ?? 0);
                    const label = String(name ?? "");
                    return label === "CM / Order" ? [fmtSignedINR(num, 2), label] : [fmtNum(num), label];
                  }}
                />
                <ReferenceLine yAxisId="cm" y={0} stroke="#cbd5e1" strokeDasharray="3 3" />
                <Bar yAxisId="vol" dataKey="dayOrders" name="Day Orders" stackId="a" fill="#cbd5e1" radius={[0, 0, 0, 0]} />
                <Bar yAxisId="vol" dataKey="nightOrders" name="Night Orders" stackId="a" fill="#2563eb" radius={[3, 3, 0, 0]} />
                <Line yAxisId="cm" type="monotone" dataKey="cmPerOrder" name="CM / Order" stroke="#0f172a" strokeWidth={2} dot={{ r: 3, fill: "#0f172a" }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Contribution Margin / Order by City
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Includes allocated night store fixed cost (₹2,300/store-night) where applicable
            </p>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cityComparison} layout="vertical" margin={{ top: 8, right: 24, bottom: 0, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                <YAxis type="category" dataKey="city" width={78} tick={{ fontSize: 12, fill: "#334155", fontWeight: 500 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e2e8f0" }}
                  formatter={(v) => [fmtSignedINR(Number(v ?? 0), 2), "CM / Order"]}
                />
                <ReferenceLine x={0} stroke="#94a3b8" />
                <Bar dataKey="cmPerOrder" radius={[0, 3, 3, 0]} barSize={28}>
                  {cityComparison.map((entry) => (
                    <Cell key={entry.city} fill={entry.cmPerOrder < 0 ? "#dc2626" : "#059669"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Store-Level Drill-Down Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Store-Level Drill-Down ({band === "Day (06-22)" || band === "Late Evening (22-24)" ? "Day Operations" : "Night Operations"} · Since Launch)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any store row to inspect full unit economics, fixed cost burden, and delivery SLA.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {storeRows.length} stores shown
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="text-left px-5 py-2.5">Store</th>
                <th className="text-left px-3 py-2.5">City</th>
                <th className="text-right px-3 py-2.5">
                  <button type="button" onClick={() => toggleSort("orders")} className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer">
                    Orders <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="text-right px-3 py-2.5">Ord / Night</th>
                <th className="text-right px-3 py-2.5">
                  <button type="button" onClick={() => toggleSort("aov")} className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer">
                    AOV <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="text-right px-3 py-2.5">Var Margin</th>
                <th className="text-right px-3 py-2.5">
                  <button type="button" onClick={() => toggleSort("cm_per_order")} className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer">
                    CM / Order <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="text-right px-3 py-2.5">Total CM</th>
                <th className="text-right px-5 py-2.5">
                  <button type="button" onClick={() => toggleSort("on_time_pct")} className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer">
                    On-Time <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {storeRows.map((s) => (
                <tr
                  key={`${s.store_id}-${s.period}`}
                  onClick={() => setSelectedStore(s)}
                  className="hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <td className="px-5 py-2.5 font-mono text-xs font-medium text-slate-900">{s.store_id}</td>
                  <td className="px-3 py-2.5 text-slate-700">{s.city}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">{fmtNum(s.orders)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                    {s.orders_per_night !== null ? s.orders_per_night.toFixed(1) : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">{fmtINR(s.aov, 0)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                    {fmtSignedINR(s.var_margin_per_order, 2)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono font-semibold tabular-nums ${
                      s.cm_per_order < 0 ? "text-red-600" : "text-emerald-700"
                    }`}
                  >
                    {fmtSignedINR(s.cm_per_order, 2)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono tabular-nums ${
                      s.cm_total < 0 ? "text-red-600" : "text-emerald-700"
                    }`}
                  >
                    {fmtCompactINR(s.cm_total)}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {fmtPct(s.on_time_pct, 1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Store Detail Slide-Over Drawer */}
      {selectedStore && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/25" onClick={() => setSelectedStore(null)}>
          <div
            className="w-full max-w-md bg-white h-full border-l border-slate-200 p-6 overflow-y-auto shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs text-slate-500">
                  {selectedStore.city} · {selectedStore.period} Window · 56 days
                </p>
                <h3 className="text-xl font-bold font-mono text-slate-900 mt-0.5">
                  {selectedStore.store_id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStore(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                aria-label="Close drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-slate-500">Contribution Margin / Ord</div>
                  <div className={`text-2xl font-bold font-mono tabular-nums mt-1 ${selectedStore.cm_per_order < 0 ? "text-red-600" : "text-emerald-700"}`}>
                    {fmtSignedINR(selectedStore.cm_per_order, 2)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">8-Week Total CM</div>
                  <div className={`text-2xl font-bold font-mono tabular-nums mt-1 ${selectedStore.cm_total < 0 ? "text-red-600" : "text-emerald-700"}`}>
                    {fmtINR(selectedStore.cm_total, 0)}
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Delivered Orders</span>
                  <span className="font-mono tabular-nums font-medium">{fmtNum(selectedStore.orders)}</span>
                </div>
                {selectedStore.orders_per_night !== null && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Orders / Store-Night</span>
                    <span className="font-mono tabular-nums font-medium">
                      {selectedStore.orders_per_night.toFixed(1)} (vs 47.2 breakeven)
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Gross GMV</span>
                  <span className="font-mono tabular-nums">{fmtINR(selectedStore.gmv, 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Average Order Value</span>
                  <span className="font-mono tabular-nums">{fmtINR(selectedStore.aov, 2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Net Revenue (22% GM + Fee)</span>
                  <span className="font-mono tabular-nums">{fmtINR(selectedStore.net_rev, 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Variable Margin / Order</span>
                  <span className="font-mono tabular-nums text-emerald-700 font-medium">
                    {fmtSignedINR(selectedStore.var_margin_per_order, 2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Fixed Night Store Cost</span>
                  <span className="font-mono tabular-nums text-red-600">
                    -{fmtINR(selectedStore.fixed_cost, 0)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-100">
                  <span className="text-slate-500">On-Time Delivery Rate</span>
                  <span className="font-mono tabular-nums">{fmtPct(selectedStore.on_time_pct, 2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Avg Delivery Time</span>
                  <span className="font-mono tabular-nums">{selectedStore.avg_delivery_min.toFixed(1)} min</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Refund Rate (parent-linked)</span>
                  <span className="font-mono tabular-nums">{fmtPct(selectedStore.refund_pct, 2)}</span>
                </div>
              </div>

              {selectedStore.period === "Night" && (
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                  {selectedStore.cm_per_order >= -10 ? (
                    <>
                      <strong>Strong candidate to keep open.</strong> High order density spreads the ₹2,300/night fixed store cost efficiently; ending the ₹25 free-delivery waiver flips this store comfortably profitable.
                    </>
                  ) : (
                    <>
                      <strong>Low-density consolidation candidate.</strong> At {selectedStore.orders_per_night?.toFixed(1)} orders/night, fixed store overhead exceeds ₹95/order. Consolidating adjacent catchment zones in {selectedStore.city} is required to break even.
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
