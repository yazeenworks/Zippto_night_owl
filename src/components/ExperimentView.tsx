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
import type { AnalyticsPayload } from "../types/analytics";
import { fmtINR, fmtNum, fmtPct, fmtPval, fmtSignedINR } from "../utils/format";

interface Props {
  data: AnalyticsPayload;
}

export default function ExperimentView({ data }: Props) {
  const { randomization: r, metrics: m, novelty_weeks, by_city } = data.experiment;

  const metricRows = [
    {
      name: "Night conversion (% ≥1 order)",
      tVal: fmtPct(m.night_conversion.treatment_mean * 100, 2),
      cVal: fmtPct(m.night_conversion.control_mean * 100, 2),
      lift: `${m.night_conversion.lift_pct >= 0 ? "+" : ""}${m.night_conversion.lift_pct.toFixed(2)}%`,
      ci: `[${(m.night_conversion.ci_low * 100).toFixed(2)} pp, ${(m.night_conversion.ci_high * 100).toFixed(2)} pp]`,
      p: m.night_conversion.p_value,
      sig: m.night_conversion.significant,
      verdict: "Not significant",
    },
    {
      name: "Night orders / assigned user (Q12)",
      tVal: m.night_orders_per_user.treatment_mean.toFixed(4),
      cVal: m.night_orders_per_user.control_mean.toFixed(4),
      lift: `+${m.night_orders_per_user.lift_pct.toFixed(2)}%`,
      ci: `[+${m.night_orders_per_user.ci_low.toFixed(4)}, +${m.night_orders_per_user.ci_high.toFixed(4)}]`,
      p: m.night_orders_per_user.p_value,
      sig: m.night_orders_per_user.significant,
      verdict: "Volume up (novelty)",
    },
    {
      name: "Night orders / night buyer (frequency)",
      tVal: m.night_orders_per_buyer.treatment_mean.toFixed(3),
      cVal: m.night_orders_per_buyer.control_mean.toFixed(3),
      lift: `+${m.night_orders_per_buyer.lift_pct.toFixed(2)}%`,
      ci: `[+${m.night_orders_per_buyer.ci_low.toFixed(3)}, +${m.night_orders_per_buyer.ci_high.toFixed(3)}]`,
      p: m.night_orders_per_buyer.p_value,
      sig: m.night_orders_per_buyer.significant,
      verdict: "Higher frequency",
    },
    {
      name: "Night AOV (GMV / order)",
      tVal: fmtINR(m.night_aov.treatment_mean, 2),
      cVal: fmtINR(m.night_aov.control_mean, 2),
      lift: `${m.night_aov.lift_pct >= 0 ? "+" : ""}${m.night_aov.lift_pct.toFixed(2)}%`,
      ci: `[₹${m.night_aov.ci_low.toFixed(2)}, ₹${m.night_aov.ci_high.toFixed(2)}]`,
      p: m.night_aov.p_value,
      sig: m.night_aov.significant,
      verdict: "No basket change",
    },
    {
      name: "Night variable margin / order",
      tVal: fmtSignedINR(m.night_var_margin_per_order.treatment_mean, 2),
      cVal: fmtSignedINR(m.night_var_margin_per_order.control_mean, 2),
      lift: `${m.night_var_margin_per_order.lift_pct.toFixed(2)}%`,
      ci: `[₹${m.night_var_margin_per_order.ci_low.toFixed(2)}, ₹${m.night_var_margin_per_order.ci_high.toFixed(2)}]`,
      p: m.night_var_margin_per_order.p_value,
      sig: m.night_var_margin_per_order.significant,
      verdict: "Fee waived (-₹25)",
    },
    {
      name: "Night variable margin / assigned user",
      tVal: fmtSignedINR(m.night_var_margin_per_user.treatment_mean, 2),
      cVal: fmtSignedINR(m.night_var_margin_per_user.control_mean, 2),
      lift: `${m.night_var_margin_per_user.lift_pct.toFixed(2)}%`,
      ci: `[₹${m.night_var_margin_per_user.ci_low.toFixed(2)}, ₹${m.night_var_margin_per_user.ci_high.toFixed(2)}]`,
      p: m.night_var_margin_per_user.p_value,
      sig: m.night_var_margin_per_user.significant,
      verdict: "Destroys margin",
    },
    {
      name: "Day orders / assigned user (spillover)",
      tVal: m.day_orders_per_user.treatment_mean.toFixed(4),
      cVal: m.day_orders_per_user.control_mean.toFixed(4),
      lift: `${m.day_orders_per_user.lift_pct >= 0 ? "+" : ""}${m.day_orders_per_user.lift_pct.toFixed(2)}%`,
      ci: `[${m.day_orders_per_user.ci_low.toFixed(4)}, +${m.day_orders_per_user.ci_high.toFixed(4)}]`,
      p: m.day_orders_per_user.p_value,
      sig: m.day_orders_per_user.significant,
      verdict: "No halo effect",
    },
    {
      name: "Total var. margin / user (Night + Day)",
      tVal: fmtSignedINR(m.total_var_margin_per_user.treatment_mean, 2),
      cVal: fmtSignedINR(m.total_var_margin_per_user.control_mean, 2),
      lift: `${m.total_var_margin_per_user.lift_pct.toFixed(2)}%`,
      ci: `[₹${m.total_var_margin_per_user.ci_low.toFixed(2)}, ₹${m.total_var_margin_per_user.ci_high.toFixed(2)}]`,
      p: m.total_var_margin_per_user.p_value,
      sig: m.total_var_margin_per_user.significant,
      verdict: "Net negative",
    },
  ];

  return (
    <div className="space-y-6">
      <section className="pb-5 border-b border-slate-200">
        <p className="text-xs font-medium text-slate-500 mb-1.5">
          A/B Experiment Readout · Free Delivery (₹0) vs Control (₹25) · N = 42,000 Users · Weeks 9–16
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          +14.85% order lift was a fading novelty effect — and destroyed ₹12.48/user in night margin
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 max-w-3xl">
          Randomization passed every diagnostic check (SRM p = {r.srm_p_value.toFixed(3)}, pre-launch A/A p = {r.pre_launch_orders_aa.p_value.toFixed(3)}). Yet Free Delivery never lifted buyer conversion, gave up <span className="font-mono font-medium text-red-600">₹{fmtNum(Math.round(m.fd_fee_forgone_total))}</span> in delivery fees, and saw its weekly lift decay to <span className="font-mono font-medium text-slate-900">-0.03%</span> by Week 16.
        </p>
      </section>

      {/* Randomization Check Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Sample Ratio Mismatch (SRM)</div>
          <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-emerald-700">PASS (p = {r.srm_p_value.toFixed(3)})</div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {fmtNum(r.free_delivery_users)} FD vs {fmtNum(r.control_users)} CT (χ²={r.srm_chi2.toFixed(2)})
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">City Split Balance</div>
          <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-emerald-700">PASS (p = {r.city_p_value.toFixed(3)})</div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            49.5%–50.5% FD across all 4 cities
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Pre-Launch Orders A/A (W1–W8)</div>
          <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-emerald-700">PASS (p = {r.pre_launch_orders_aa.p_value.toFixed(3)})</div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {r.pre_launch_orders_aa.treatment_mean.toFixed(3)} vs {r.pre_launch_orders_aa.control_mean.toFixed(3)} ord/user
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Pre-Launch GMV A/A (W1–W8)</div>
          <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-emerald-700">PASS (p = {r.pre_launch_gmv_aa.p_value.toFixed(3)})</div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {fmtINR(r.pre_launch_gmv_aa.treatment_mean, 0)} vs {fmtINR(r.pre_launch_gmv_aa.control_mean, 0)} / user
          </div>
        </div>
      </section>

      {/* Novelty Effect Chart + Weekly Orders Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Novelty Effect Check: Weekly % Lift in Night Orders / User (W9–W16)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Statistically significant through Week 14; fades to non-significant in W15 (p = 0.062) and zero in W16 (p = 0.994).
            </p>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={novelty_weeks} margin={{ top: 10, right: 16, bottom: 0, left: -8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: "#64748b" }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} domain={[-5, 42]} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e2e8f0" }}
                  formatter={(v, _name, props) => {
                    const num = Number(v ?? 0);
                    const p = (props?.payload as { p_value?: number; fd_opu?: number; ct_opu?: number } | undefined);
                    return [
                      `${num >= 0 ? "+" : ""}${num.toFixed(2)}% (p = ${fmtPval(p?.p_value ?? 1)}) · FD ${(p?.fd_opu ?? 0).toFixed(3)} vs CT ${(p?.ct_opu ?? 0).toFixed(3)}`,
                      "Weekly Lift",
                    ];
                  }}
                />
                <ReferenceLine y={0} stroke="#64748b" />
                <Bar dataKey="lift_pct" name="Lift %" radius={[3, 3, 0, 0]} barSize={34}>
                  {novelty_weeks.map((w) => (
                    <Cell key={w.week} fill={w.p_value < 0.05 ? "#2563eb" : "#94a3b8"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center gap-4 text-[11px] text-slate-500">
            <span>Blue bars: statistically significant (p &lt; 0.05)</span>
            <span>·</span>
            <span>Gray bars: not significant (W15–W16)</span>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Free Delivery vs Control: Orders / User by Week
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Control remains steady (~0.080–0.085); Free Delivery decays down to match Control.
            </p>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={novelty_weeks} margin={{ top: 10, right: 12, bottom: 0, left: -8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="week" tickFormatter={(w) => `W${w}`} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} />
                <YAxis domain={[0.065, 0.118]} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e2e8f0" }}
                  formatter={(v, name) => [Number(v ?? 0).toFixed(4), String(name ?? "")]}
                />
                <Line type="monotone" dataKey="fd_opu" name="Free Delivery" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 3.5 }} />
                <Line type="monotone" dataKey="ct_opu" name="Control (₹25)" stroke="#0f172a" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Full Metrics Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Experiment Metrics Table (Welch Two-Sample t-Test, 95% Confidence Intervals)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <th className="text-left px-5 py-2.5">Metric</th>
                <th className="text-right px-3 py-2.5">Free Delivery</th>
                <th className="text-right px-3 py-2.5">Control (₹25)</th>
                <th className="text-right px-3 py-2.5">Rel. Lift</th>
                <th className="text-right px-3 py-2.5">95% CI (Diff)</th>
                <th className="text-right px-3 py-2.5">p-value</th>
                <th className="text-left px-5 py-2.5">Interpretation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metricRows.map((row) => (
                <tr key={row.name} className="hover:bg-slate-50">
                  <td className="px-5 py-2.5 font-medium text-slate-900">{row.name}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.tVal}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.cVal}</td>
                  <td className={`px-3 py-2.5 text-right font-mono font-semibold tabular-nums ${row.sig ? (row.lift.startsWith("-") ? "text-red-600" : "text-blue-700") : "text-slate-500"}`}>
                    {row.lift}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">{row.ci}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtPval(row.p)}</td>
                  <td className={`px-5 py-2.5 whitespace-nowrap ${row.verdict.includes("Destroys") || row.verdict.includes("negative") || row.verdict.includes("waived") ? "text-red-700 font-medium" : "text-slate-600"}`}>
                    {row.verdict}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* City Breakdown & Reliability Checks */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Experiment Effect by City</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="text-left px-4 py-2.5">City</th>
                  <th className="text-right px-3 py-2.5">FD Ord/User</th>
                  <th className="text-right px-3 py-2.5">CT Ord/User</th>
                  <th className="text-right px-3 py-2.5">Lift % (p)</th>
                  <th className="text-right px-4 py-2.5">VM Δ / User</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {by_city.map((c) => (
                  <tr key={c.city} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{c.city}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{c.fd_opu.toFixed(4)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{c.ct_opu.toFixed(4)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-blue-700">
                      +{c.lift_pct.toFixed(2)}% ({fmtPval(c.p_value)})
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-red-600">
                      {fmtSignedINR(c.vm_diff_per_user, 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Could the Experiment Result Be Wrong?
          </h2>
          <ul className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
            <li>
              <strong>Novelty bias confirmed:</strong> Running only 2–4 weeks would have falsely reported a +20–37% sustainable lift. By Week 16, treatment and control converged (p = 0.994).
            </li>
            <li>
              <strong>Unit-level contamination (low risk):</strong> Assignment is user-level (`customer_id`), though multi-person households sharing two accounts could modestly spill over.
            </li>
            <li>
              <strong>Long-term habit ceiling:</strong> 8 weeks captures medium-term retention, not 6–12 month LTV. However, daytime spillover is already flat (p = 0.275), lowering odds of hidden LTV gains.
            </li>
            <li>
              <strong>Operational parity verified:</strong> Night refund rate (FD {m.fd_night_refund_pct}% vs CT {m.ct_night_refund_pct}%) and on-time rate (FD {m.fd_night_ot_pct}% vs CT {m.ct_night_ot_pct}%) are virtually identical across arms.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
