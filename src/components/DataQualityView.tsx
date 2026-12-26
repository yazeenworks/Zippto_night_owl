import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download } from "lucide-react";
import type { AnalyticsPayload } from "../types/analytics";
import { downloadFromUrl } from "../utils/download";
import { fmtNum, fmtPct } from "../utils/format";

interface Props {
  data: AnalyticsPayload;
}

export default function DataQualityView({ data }: Props) {
  const { funnel, issues, raw_city_breakdown, utc_impact, refund_boundary } = data.data_quality;

  const refundCompare = [
    { label: "Night (Parent-linked ✓)", rate: refund_boundary.night_rate_parent_linked_pct, fill: "#059669" },
    { label: "Night (Refund timestamp ✗)", rate: refund_boundary.night_rate_refund_timestamp_pct, fill: "#dc2626" },
    { label: "Day (Parent-linked ✓)", rate: refund_boundary.day_rate_parent_linked_pct, fill: "#0f172a" },
    { label: "Day (Refund timestamp ✗)", rate: refund_boundary.day_rate_refund_timestamp_pct, fill: "#94a3b8" },
  ];

  return (
    <div className="space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1.5">
            Data Quality Audit · Source: zippto_night_owl_v1.1 (orders.csv, stores.csv, customers.csv, experiment_assignment.csv)
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            6 real-world data issues cleaned: 340,249 raw rows → 316,981 delivered orders
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-3xl">
            Skipping timestamp timezone conversion alone hides <span className="font-mono font-medium text-red-600">8,769 true night orders (29.9%)</span>. Naive exact-row deduplication misses <span className="font-mono font-medium text-red-600">2,569 cross-system duplicates</span> whose city spelling or timezone differs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => downloadFromUrl("/api/report/data-quality", "DATA_QUALITY_AUDIT.md").catch(() => {})}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Download Audit (.md)
        </button>
      </section>

      {/* Cleaning Funnel */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Row Reconciliation Funnel</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <th className="text-left px-5 py-2.5">Pipeline Stage</th>
                <th className="text-right px-4 py-2.5">Rows Remaining</th>
                <th className="text-right px-4 py-2.5">Delta</th>
                <th className="text-right px-5 py-2.5">% of Raw</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {funnel.map((s) => (
                <tr key={s.stage} className="hover:bg-slate-50">
                  <td className="px-5 py-2.5 font-medium text-slate-900">{s.stage}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">{fmtNum(s.rows)}</td>
                  <td className={`px-4 py-2.5 text-right font-mono tabular-nums ${s.delta < 0 ? "text-red-600" : "text-slate-400"}`}>
                    {s.delta === 0 ? "—" : fmtNum(s.delta)}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-600">
                    {fmtPct((100 * s.rows) / funnel[0].rows, 2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* High-Impact Visuals: UTC Shift & Refund Attribution */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-1">
            UTC vs IST Midnight Window Impact (legacy_pos)
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            102,224 raw rows (30.04%) carry UTC ISO-8601 timestamps ending in &lsquo;Z&rsquo;. Forgetting +05:30 IST corrupts night volume and unit economics:
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">True Night Orders Hidden as Day</div>
              <div className="mt-1 text-2xl font-bold font-mono text-red-600 tabular-nums">
                {fmtNum(utc_impact.naive_night_misclassified_as_day)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">100% of UTC night orders post-launch</div>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">True Day Orders Tagged as Night</div>
              <div className="mt-1 text-2xl font-bold font-mono text-amber-600 tabular-nums">
                {fmtNum(utc_impact.naive_day_misclassified_as_night)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">18:30–22:29Z shifted out of morning</div>
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-600 leading-relaxed">
            Example: <span className="font-mono">2026-10-30T21:24:05Z</span> appears to be 9:24 PM without conversion, but is actually <span className="font-mono font-medium text-slate-900">2026-10-31 02:54:05 IST</span> — a late-night order with ₹58 rider cost.
          </p>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-1">
            Refund Boundary Crossing Trap (Q9)
          </h2>
          <p className="text-xs text-slate-500 mb-3">
            {fmtNum(refund_boundary.cross_night_day_boundary)} refunds cross the night/day boundary; {refund_boundary.cross_launch_boundary} cross launch. Grouping by refund timestamp inflates night refund rate by +0.99 pp:
          </p>
          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={refundCompare} layout="vertical" margin={{ top: 4, right: 20, bottom: 0, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                <XAxis type="number" tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} domain={[0, 4.5]} />
                <YAxis type="category" dataKey="label" width={155} tick={{ fontSize: 11, fill: "#334155" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e2e8f0" }} formatter={(v) => [`${Number(v ?? 0).toFixed(2)}%`, "Refund Rate"]} />
                <Bar dataKey="rate" radius={[0, 3, 3, 0]} barSize={22}>
                  {refundCompare.map((r) => (
                    <Cell key={r.label} fill={r.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Complete Issue Register */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Complete Issue Register (Before & After)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <th className="text-left px-5 py-2.5">Issue</th>
                <th className="text-right px-3 py-2.5">Raw Affected</th>
                <th className="text-right px-3 py-2.5">Before → After</th>
                <th className="text-left px-4 py-2.5">Diagnosis & Fix</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {issues.map((i) => (
                <tr key={i.issue} className="align-top hover:bg-slate-50">
                  <td className="px-5 py-3 font-medium text-slate-900 w-56">
                    <div>{i.issue}</div>
                    <div className={`text-[11px] mt-0.5 ${i.severity === "Critical" ? "text-red-600" : i.severity === "High" ? "text-amber-600" : "text-slate-500"}`}>
                      Severity: {i.severity}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                    {fmtNum(i.raw_affected)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {fmtNum(i.before_count)} → {fmtNum(i.after_count)}
                  </td>
                  <td className="px-4 py-3 text-slate-600 leading-relaxed space-y-1">
                    <div>{i.detail}</div>
                    <div className="text-slate-900"><strong>Fix:</strong> {i.fix}</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      Ex: {i.example_before} → {i.example_after}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* City Spelling Normalization Map */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            City Spelling Standardization Map (13 Raw Variants → 4 Canonical Cities)
          </h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 divide-slate-100 p-4 gap-3 text-xs">
          {raw_city_breakdown.map((c) => (
            <div key={c.raw} className="p-2.5 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono text-slate-900 truncate">&lsquo;{c.raw}&rsquo;</div>
                <div className="text-[11px] text-slate-500">→ {c.canonical}</div>
              </div>
              <span className="font-mono tabular-nums text-slate-600 shrink-0">{fmtNum(c.count)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
