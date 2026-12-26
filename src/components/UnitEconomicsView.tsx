import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AnalyticsPayload } from "../types/analytics";
import { fmtCompactINR, fmtINR, fmtNum, fmtPct, fmtSignedINR } from "../utils/format";

interface Props {
  data: AnalyticsPayload;
}

export default function UnitEconomicsView({ data }: Props) {
  const [simFee, setSimFee] = useState(25);
  const [gurStores, setGurStores] = useState(2);
  const [hydStores, setHydStores] = useState(2);

  // Build waterfall bridge for Night orders since launch
  const nightBand = data.unit_economics.by_hour_band.find((b) => b.hour_band === "Night (00-04)")!;
  const dayBand = data.unit_economics.by_hour_band.find((b) => b.hour_band === "Day (06-22)")!;

  const goodsMargin = Number((0.22 * (nightBand.aov - nightBand.disc_per_order)).toFixed(2));
  const waterfallData = [
    { name: "22% Goods Margin", value: goodsMargin, base: 0, fill: "#059669", display: fmtSignedINR(goodsMargin) },
    { name: "Delivery Fee", value: nightBand.fee_per_order, base: goodsMargin, fill: "#059669", display: fmtSignedINR(nightBand.fee_per_order) },
    { name: "Net Revenue", value: nightBand.net_rev_per_order, base: 0, fill: "#1e293b", display: fmtINR(nightBand.net_rev_per_order, 2) },
    { name: "Rider Cost", value: nightBand.rider_per_order, base: nightBand.net_rev_per_order - nightBand.rider_per_order, fill: "#dc2626", display: fmtSignedINR(-nightBand.rider_per_order) },
    { name: "Packaging", value: nightBand.pkg_per_order, base: nightBand.var_margin_per_order, fill: "#dc2626", display: fmtSignedINR(-nightBand.pkg_per_order) },
    { name: "Var. Margin", value: nightBand.var_margin_per_order, base: 0, fill: "#2563eb", display: fmtSignedINR(nightBand.var_margin_per_order) },
    { name: "Store Fixed", value: nightBand.store_cost_per_order, base: nightBand.cm_per_order, fill: "#dc2626", display: fmtSignedINR(-nightBand.store_cost_per_order) },
    { name: "Final CM", value: Math.abs(nightBand.cm_per_order), base: Math.min(0, nightBand.cm_per_order), fill: "#991b1b", display: fmtSignedINR(nightBand.cm_per_order) },
  ];

  // Interactive Turnaround P&L Simulator
  const sim = useMemo(() => {
    // Baseline steady-state from Control group (₹25 fee, 27,305 orders over 8 weeks at 0.65013/user)
    // Linear elasticity from Control (₹25) to blended? We know +14.85% occurred on ₹0 vs ₹25, and decayed to 0% by W16!
    // So conservatively apply 0% permanent demand lift at ₹25, with small sensitivity if user lowers fee below ₹25.
    const ctOpu = data.experiment.metrics.night_orders_per_user.control_mean;
    const baseOrders = ctOpu * 42000;
    const feeDiscount = (25 - simFee) / 25;
    // Steady-state elasticity cap (using W15–W16 observed ~3.7% lift at ₹0 fee)
    const adjOrders = baseOrders * (1 + 0.037 * feeDiscount);
    const vmBaseNoFee = data.experiment.metrics.night_var_margin_per_order.control_mean - 25.0; // ₹36.99
    const vmPerOrder = vmBaseNoFee + simFee;
    const totalVM = adjOrders * vmPerOrder;
    const totalStores = 4 + 4 + gurStores + hydStores; // Bengaluru 4, Mumbai 4 fixed
    const totalFixed = totalStores * 56 * 2300;
    const totalCM = totalVM - totalFixed;
    const cmPerOrder = totalCM / adjOrders;
    const annualizedCM = (totalCM / 8) * 52;
    const beOrdersPerSN = 2300 / vmPerOrder;
    const actualOrdersPerSN = adjOrders / (totalStores * 56);
    return {
      adjOrders: Math.round(adjOrders),
      vmPerOrder,
      totalVM,
      totalStores,
      totalFixed,
      totalCM,
      cmPerOrder,
      annualizedCM,
      beOrdersPerSN,
      actualOrdersPerSN,
    };
  }, [data, simFee, gurStores, hydStores]);

  return (
    <div className="space-y-6">
      <section className="pb-5 border-b border-slate-200">
        <p className="text-xs font-medium text-slate-500 mb-1.5">
          Unit Economics & Cost Structure · Formula: 22% × (GMV − Discount) + Delivery Fee − Rider − ₹7 Pkg − Night Store Cost
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Night orders are variable-positive (+₹48.71) but fixed-negative (-₹21.52)
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 max-w-3xl">
          Every night order covers its rider (₹58.00) and packaging (₹7.00) cost with room to spare. Total losses of <span className="font-mono font-medium text-red-600">-₹6,31,513</span> stem from spreading ₹20.61L in fixed store overhead across too few orders in Hyderabad and Gurugram while waiving ₹25/order delivery fees.
        </p>
      </section>

      {/* Waterfall + Hourly Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Night Order Margin Waterfall (₹ / Order, Since Launch)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Average GMV ₹{nightBand.aov.toFixed(2)} − ₹{nightBand.disc_per_order.toFixed(2)} discount = ₹{(nightBand.aov - nightBand.disc_per_order).toFixed(2)} net goods value
            </p>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={waterfallData} margin={{ top: 10, right: 12, bottom: 20, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: "#475569" }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} interval={0} angle={-18} textAnchor="end" height={50} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} domain={[-35, 130]} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e2e8f0" }}
                  formatter={(_value: unknown, _name: unknown, props: { payload?: { display: string; name: string } }) => [
                    props.payload?.display ?? "",
                    props.payload?.name ?? "",
                  ]}
                />
                <ReferenceLine y={0} stroke="#64748b" />
                <Bar dataKey="base" stackId="wf" fill="transparent" isAnimationActive={false} />
                <Bar dataKey="value" stackId="wf" radius={[2, 2, 0, 0]} isAnimationActive={false}>
                  {waterfallData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Contribution Margin / Order by Hour (00:00 – 23:00 IST)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Stores closed 04:00–06:00 IST. Rider cost steps: ₹58 (00–03), ₹42 (22–23), ₹34 (06–21).
            </p>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.unit_economics.by_hour} margin={{ top: 10, right: 12, bottom: 10, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748b" }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} interval={1} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e2e8f0" }}
                  formatter={(v, name) => [fmtSignedINR(Number(v ?? 0), 2), String(name ?? "")]}
                />
                <ReferenceLine y={0} stroke="#64748b" />
                <Bar dataKey="cm_per_order" name="CM / Order" radius={[2, 2, 0, 0]}>
                  {data.unit_economics.by_hour.map((h) => (
                    <Cell key={h.hour} fill={h.cm_per_order < 0 ? "#dc2626" : h.hour >= 22 ? "#d97706" : "#059669"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Hour Band & City Night Comparison Tables */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Summary by Hour Band (Since Launch)</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="text-left px-4 py-2.5">Hour Band</th>
                  <th className="text-right px-3 py-2.5">Orders</th>
                  <th className="text-right px-3 py-2.5">AOV</th>
                  <th className="text-right px-3 py-2.5">Var CM</th>
                  <th className="text-right px-4 py-2.5">Final CM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.unit_economics.by_hour_band.map((b) => (
                  <tr key={b.hour_band} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">{b.hour_band}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtNum(b.orders)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtINR(b.aov, 0)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                      {fmtSignedINR(b.var_margin_per_order, 2)}
                    </td>
                    <td className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${b.cm_per_order < 0 ? "text-red-600" : "text-emerald-700"}`}>
                      {fmtSignedINR(b.cm_per_order, 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-600">
            Day blended (06–24h, matching Q6): <span className="font-mono font-semibold text-emerald-700">+₹{data.headline.day_cm_per_order.toFixed(2)}/order</span> vs Night (00–04h): <span className="font-mono font-semibold text-red-600">-₹{Math.abs(data.headline.night_cm_per_order).toFixed(2)}/order</span> (Day 06–22 alone is {fmtSignedINR(dayBand.cm_per_order, 2)}).
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Night Unit Economics by City (4 Night Stores Each)</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="text-left px-4 py-2.5">City</th>
                  <th className="text-right px-3 py-2.5">Orders</th>
                  <th className="text-right px-3 py-2.5">Ord/SN</th>
                  <th className="text-right px-3 py-2.5">BE/SN</th>
                  <th className="text-right px-3 py-2.5">Store Cost</th>
                  <th className="text-right px-3 py-2.5">CM/Ord</th>
                  <th className="text-right px-4 py-2.5">8-Wk Loss</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.unit_economics.by_city_night.map((c) => (
                  <tr key={c.city} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{c.city}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtNum(c.orders)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{c.orders_per_store_night.toFixed(1)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-500">{c.breakeven_orders_per_store_night?.toFixed(1)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">₹{c.store_cost_per_order.toFixed(2)}</td>
                    <td className={`px-3 py-2.5 text-right font-mono font-semibold tabular-nums ${c.cm_per_order < 0 ? "text-red-600" : "text-emerald-700"}`}>
                      {fmtSignedINR(c.cm_per_order, 2)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-red-600">
                      {fmtCompactINR(c.cm_total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-600">
            <strong>Hyderabad</strong> is the worst city at <span className="font-mono font-semibold text-red-600">-₹52.14/order</span> (Q7), closely followed by Gurugram (-₹50.65). Both run 4 night stores at ~23 orders/store-night — half the breakeven density.
          </div>
        </div>
      </section>

      {/* Interactive Turnaround Simulator */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Night Owl Turnaround Scenario Simulator (8-Week Projection)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Test pricing and dark-store consolidation levers based on steady-state Control economics (W15–W16 elasticity ≈ 3.7% at ₹0 fee).
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSimFee(25);
              setGurStores(2);
              setHydStores(2);
            }}
            className="text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer self-start lg:self-auto"
          >
            Load CFO Recommendation (₹25 Fee · 12 Stores)
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5">
          <div className="lg:col-span-5 space-y-5">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-700">Night Delivery Fee (₹)</span>
                <span className="font-mono font-semibold text-slate-900">₹{simFee}</span>
              </div>
              <input
                type="range"
                min={0}
                max={35}
                step={5}
                value={simFee}
                onChange={(e) => setSimFee(Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-slate-400 mt-0.5">
                <span>₹0 (Free Delivery)</span>
                <span>₹25 (Control)</span>
                <span>₹35</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-700">Gurugram Night Stores (Bengaluru/Mumbai fixed at 4)</span>
                <span className="font-mono font-semibold text-slate-900">{gurStores} stores</span>
              </div>
              <input
                type="range"
                min={1}
                max={4}
                step={1}
                value={gurStores}
                onChange={(e) => setGurStores(Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-700">Hyderabad Night Stores</span>
                <span className="font-mono font-semibold text-slate-900">{hydStores} stores</span>
              </div>
              <input
                type="range"
                min={1}
                max={4}
                step={1}
                value={hydStores}
                onChange={(e) => setHydStores(Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-4 items-center">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">Projected 8-Wk CM</div>
              <div className={`text-lg font-bold font-mono tabular-nums mt-1 ${sim.totalCM < 0 ? "text-red-600" : "text-emerald-700"}`}>
                {fmtCompactINR(sim.totalCM)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                vs -₹6.32 L actual
              </div>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">Margin / Order</div>
              <div className={`text-lg font-bold font-mono tabular-nums mt-1 ${sim.cmPerOrder < 0 ? "text-red-600" : "text-emerald-700"}`}>
                {fmtSignedINR(sim.cmPerOrder, 2)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                VM: {fmtSignedINR(sim.vmPerOrder, 2)}
              </div>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">Active Stores</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {sim.totalStores} / 16
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {sim.actualOrdersPerSN.toFixed(1)} vs {sim.beOrdersPerSN.toFixed(1)} BE/SN
              </div>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">Annualized Run-Rate</div>
              <div className={`text-lg font-bold font-mono tabular-nums mt-1 ${sim.annualizedCM < 0 ? "text-red-600" : "text-emerald-700"}`}>
                {fmtCompactINR(sim.annualizedCM)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {fmtNum(sim.adjOrders)} ord / 8 wks
              </div>
            </div>

            <div className="col-span-2 sm:col-span-4 text-xs text-slate-600 pt-1">
              Note: Operational assumption checks on-time SLA ({fmtPct(data.headline.night_ot_pct, 1)} currently) must be monitored closely after consolidating Gurugram/Hyderabad zones. Store fixed cost basis: ₹2,300/store-night.
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
