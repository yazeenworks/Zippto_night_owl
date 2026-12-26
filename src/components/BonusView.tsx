import { useMemo, useState } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Send } from "lucide-react";
import type { AnalyticsPayload } from "../types/analytics";
import { fmtNum, fmtPval } from "../utils/format";

interface Props {
  data: AnalyticsPayload;
}

interface ChatMsg {
  role: "user" | "assistant";
  text: string;
}

const SUGGESTED_QUESTIONS = [
  "Why does Hyderabad lose more per night order than Bengaluru?",
  "What happened to the free-delivery lift from Week 9 to Week 16?",
  "Do night users order more during the day too?",
  "How many night orders were hidden by the UTC timestamp bug?",
];

export default function BonusView({ data }: Props) {
  const { halo, forecast } = data.bonus;
  const [forecastCity, setForecastCity] = useState<string>("Total");
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "assistant",
      text: "Ask me anything about the Zippto Night Owl dataset — unit economics by city or hour, SQL logic, the free-delivery novelty effect, data cleaning audits, or the 4-week forecast. Every answer cites the verified dataset.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const forecastSeries = useMemo(() => {
    const src = forecastCity === "Total" ? forecast.total : forecast.by_city[forecastCity];
    const histPoints = src.history.map((h) => ({
      label: `W${h.week}`,
      actual: h.orders,
      predicted: null as number | null,
      ciBand: null as [number, number] | null,
    }));
    const lastHist = src.history[src.history.length - 1];
    const fcPoints = src.forecast.map((f) => ({
      label: `W${f.week}`,
      actual: null as number | null,
      predicted: f.predicted,
      ciBand: [f.ci95_low, f.ci95_high] as [number, number],
    }));
    // Bridge line smoothly from W16 actual
    histPoints[histPoints.length - 1].predicted = lastHist.orders;
    return { src, chartData: [...histPoints, ...fcPoints] };
  }, [forecast, forecastCity]);

  const sendMessage = async (textToSend?: string) => {
    const msg = (textToSend ?? input).trim();
    if (!msg || loading) return;
    setChatError(null);
    const nextHistory = [...messages, { role: "user" as const, text: msg }];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: msg,
          history: messages.filter((_, i) => i > 0), // skip welcome prompt
        }),
      });
      const json = (await res.json()) as { answer?: string; error?: string };
      if (!res.ok || json.error) {
        setChatError(json.error || "Unable to reach the analysis service.");
      } else {
        setMessages([...nextHistory, { role: "assistant", text: json.answer || "No answer returned." }]);
      }
    } catch {
      setChatError("Network error while contacting /api/chat.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="pb-5 border-b border-slate-200">
        <p className="text-xs font-medium text-slate-500 mb-1.5">
          Bonus Analyses (+30 pts) · Daytime Halo Effect · 4-Week Demand Forecast · Ask the Data Chat
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Spillover Check, 4-Week Forecast &amp; Live Ask-the-Data Assistant
        </h1>
      </section>

      {/* Halo Effect + 4-Week Forecast */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Halo Effect */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Bonus 1: Do Night Users Order More During the Day?
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Difference-in-differences comparing daytime orders (06–24h IST) before vs after Week 9 launch.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Night Buyers Δ</div>
              <div className="font-mono font-bold text-slate-900 text-base mt-0.5 tabular-nums">
                {(halo.night_buyer_post_day_opu - halo.night_buyer_pre_day_opu >= 0 ? "+" : "")}
                {(halo.night_buyer_post_day_opu - halo.night_buyer_pre_day_opu).toFixed(3)}
              </div>
              <div className="text-[11px] text-slate-500">{halo.night_buyer_pre_day_opu} → {halo.night_buyer_post_day_opu}</div>
            </div>
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Non-Buyers Δ</div>
              <div className="font-mono font-bold text-slate-900 text-base mt-0.5 tabular-nums">
                +{(halo.non_buyer_post_day_opu - halo.non_buyer_pre_day_opu).toFixed(3)}
              </div>
              <div className="text-[11px] text-slate-500">{halo.non_buyer_pre_day_opu} → {halo.non_buyer_post_day_opu}</div>
            </div>
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <div className="text-slate-500">DiD Effect (p)</div>
              <div className="font-mono font-bold text-slate-900 text-base mt-0.5 tabular-nums">
                {halo.did_test.diff.toFixed(3)}
              </div>
              <div className="text-[11px] text-slate-500">p = {fmtPval(halo.did_test.p_value)} (NS)</div>
            </div>
          </div>

          <div className="h-[205px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={halo.buckets} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="bucket" tick={{ fontSize: 10.5, fill: "#475569" }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} />
                <YAxis domain={[3.0, 3.6]} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e2e8f0" }} />
                <Bar dataKey="pre_day_opu" name="Pre-launch Day Ord/User" fill="#cbd5e1" radius={[2, 2, 0, 0]} />
                <Bar dataKey="post_day_opu" name="Post-launch Day Ord/User" fill="#2563eb" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            <strong>Verdict: No positive daytime halo effect.</strong> Even heavy night buyers (5+ orders) stayed completely flat (+0.04%, 3.44 → 3.44 day orders/user). Combined with the flat experiment daytime readout (p = 0.275), night delivery does not subsidize daytime growth.
          </p>
        </div>

        {/* 4-Week Night Demand Forecast */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Bonus 2: 4-Week Night Demand Forecast (W17–W20)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                OLS linear trend on W9–W16 with 95% prediction interval (slope: {forecastSeries.src.slope_per_week} ord/wk, R² = {forecastSeries.src.r2}).
              </p>
            </div>
            <select
              value={forecastCity}
              onChange={(e) => setForecastCity(e.target.value)}
              className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500 shrink-0"
            >
              <option value="Total">All Cities</option>
              <option value="Bengaluru">Bengaluru</option>
              <option value="Mumbai">Mumbai</option>
              <option value="Gurugram">Gurugram</option>
              <option value="Hyderabad">Hyderabad</option>
            </select>
          </div>

          <div className="h-[225px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={forecastSeries.chartData} margin={{ top: 8, right: 12, bottom: 0, left: -6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: "#64748b" }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e2e8f0" }} />
                {forecastCity === "Total" && (
                  <ReferenceLine
                    y={forecast.breakeven_wk_control}
                    stroke="#d97706"
                    strokeDasharray="4 4"
                    label={{ value: "16-store BE (₹25 fee)", position: "insideTopRight", fontSize: 10, fill: "#b45309" }}
                  />
                )}
                <Area type="monotone" dataKey="ciBand" name="95% Prediction Band" fill="#dbeafe" stroke="none" />
                <Line type="monotone" dataKey="actual" name="Actual Night Orders" stroke="#0f172a" strokeWidth={2.5} dot={{ r: 3.5 }} connectNulls />
                <Line type="monotone" dataKey="predicted" name="Forecast" stroke="#2563eb" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3.5 }} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center font-mono text-xs tabular-nums">
            {forecastSeries.src.forecast.map((f) => (
              <div key={f.week} className="p-2 rounded bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500">{f.label.split(" ")[0]}</div>
                <div className="font-bold text-slate-900">{fmtNum(f.predicted)}</div>
                <div className="text-[10px] text-slate-400">
                  {fmtNum(f.ci95_low)}–{fmtNum(f.ci95_high)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bonus 3: Live "Ask the Data" Chat */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Bonus 3: Ask the Data (Live Grounded Q&amp;A)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Grounded directly in the verified analytics dataset via server-side Gemini. Ask follow-ups or request SQL.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                disabled={loading}
                className="text-[11px] px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                {q.length > 36 ? `${q.slice(0, 35)}…` : q}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 space-y-3 max-h-[340px] overflow-y-auto bg-slate-50/50">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-2xl px-4 py-2.5 rounded-lg text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === "user"
                    ? "bg-slate-900 text-white"
                    : "bg-white border border-slate-200 text-slate-800"
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="px-4 py-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-500">
                Querying verified dataset…
              </div>
            </div>
          )}
          {chatError && (
            <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
              {chatError}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 bg-white border-t border-slate-200 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask e.g., What is the exact breakeven orders per store-night if we charge ₹25?"
            className="flex-1 px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            Ask
          </button>
        </form>
      </section>
    </div>
  );
}
