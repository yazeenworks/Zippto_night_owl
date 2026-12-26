import { useState } from "react";
import { Check, Copy, Download, FileCode2, Printer } from "lucide-react";
import type { AnalyticsPayload } from "../types/analytics";
import { buildPrintableMemoHtml, downloadFromUrl, triggerBlobDownload } from "../utils/download";

interface Props {
  data: AnalyticsPayload;
}

export default function CfoMemoView({ data }: Props) {
  const { headline, meta, experiment, data_quality } = data;
  const ct = experiment.metrics;
  const [status, setStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleDownloadMd = async () => {
    try {
      setStatus("Downloading CFO_MEMO.md…");
      await downloadFromUrl("/api/report/cfo-memo", "CFO_MEMO.md");
      setStatus("Saved CFO_MEMO.md (if blocked in preview, use Copy Memo or open the app in a new tab).");
    } catch {
      setStatus("Could not download CFO_MEMO.md right now.");
    }
  };

  const handleDownloadHtml = async () => {
    try {
      setStatus("Generating printable HTML…");
      const res = await fetch("/api/report/cfo-memo");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const md = await res.text();
      const html = buildPrintableMemoHtml("Zippto Night Owl — CFO Memo", md);
      triggerBlobDownload(new Blob([html], { type: "text/html;charset=utf-8" }), "CFO_MEMO.html");
      setStatus("Saved CFO_MEMO.html — open it in your browser and click Print / Save as PDF.");
    } catch {
      setStatus("Could not generate CFO_MEMO.html right now.");
    }
  };

  const handleDownloadFullReport = async () => {
    try {
      setStatus("Generating full report (CFO Memo + Q1–Q12 SQL + Data Quality Audit)…");
      const res = await fetch("/api/report/full-report");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const md = await res.text();
      const html = buildPrintableMemoHtml("Zippto Night Owl — Complete Report", md);
      triggerBlobDownload(new Blob([html], { type: "text/html;charset=utf-8" }), "ZIPPTO_FULL_REPORT.html");
      setStatus("Saved ZIPPTO_FULL_REPORT.html — open it in your browser, click Print / Save as PDF, and upload the single PDF to Google Drive.");
    } catch {
      setStatus("Could not generate ZIPPTO_FULL_REPORT.html right now.");
    }
  };

  const handleCopy = async () => {
    try {
      const res = await fetch("/api/report/cfo-memo");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const md = await res.text();
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setStatus("Full CFO memo copied to clipboard.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatus("Clipboard copy failed — select text on the memo below and press Ctrl/Cmd+C.");
    }
  };

  const handlePrint = () => {
    try {
      window.print();
      setStatus("If the print dialog was blocked inside the preview frame, use Full Report HTML or Printable HTML.");
    } catch {
      setStatus("Print dialog blocked in preview — use Full Report HTML to save as PDF.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 pb-5 border-b border-slate-200 no-print">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-1.5">
              Mandatory Deliverables M6 & M7 · Executive Decision Brief & AI Judgment Disclosure
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              One-Page CFO Memo & AI Judgment
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied" : "Copy Memo"}
            </button>
            <button
              type="button"
              onClick={handleDownloadMd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Memo .md
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              Memo HTML
            </button>
            <button
              type="button"
              onClick={handleDownloadFullReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Full Report HTML
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
          </div>
        </div>
        {status && (
          <p className="text-xs text-slate-600">{status}</p>
        )}
      </div>

      {/* 1-Page Executive CFO Memo Sheet */}
      <article className="print-sheet bg-white border border-slate-200 rounded-lg p-7 sm:p-9 max-w-4xl space-y-6">
        <header className="pb-4 border-b border-slate-900 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
          <div>
            <div className="text-xs font-mono text-slate-500">INTERNAL EXECUTIVE MEMORANDUM</div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
              Zippto Night Owl: Keep, Don&rsquo;t Kill — Restructure to Profitability
            </h2>
          </div>
          <div className="text-xs text-slate-600 font-mono sm:text-right shrink-0">
            <div>To: Chief Financial Officer</div>
            <div>From: Data Analytics</div>
            <div>Data: W1–W16 (316,981 orders)</div>
          </div>
        </header>

        {/* Decision */}
        <section className="space-y-1.5">
          <h3 className="text-xs font-mono font-semibold text-slate-500 uppercase tracking-wide">
            Decision
          </h3>
          <p className="text-sm text-slate-900 leading-relaxed">
            <strong>Do not shut down 00:00–04:00 IST delivery.</strong> Instead, immediately execute a two-step restructure that turns the current{" "}
            <span className="font-mono font-semibold text-red-700">-₹6,31,513</span> 8-week night loss into a projected{" "}
            <span className="font-mono font-semibold text-emerald-700">+₹1,46,937</span> 8-week profit (+₹9.55L annualized run-rate):
            {" "}<strong>(1) End the ₹0 free-delivery waiver</strong> across all 4 cities, restoring the ₹25 night fee;{" "}
            <strong>(2) Consolidate Gurugram and Hyderabad from 4 → 2 night-enabled dark stores each</strong> (16 → 12 total), while keeping Bengaluru and Mumbai at 4 stores each.
          </p>
        </section>

        {/* 3 Evidence Pillars */}
        <section className="space-y-3">
          <h3 className="text-xs font-mono font-semibold text-slate-500 uppercase tracking-wide">
            Three Pieces of Evidence
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="font-semibold text-slate-900">1. Variable economics are healthy</div>
              <div className="font-mono text-base font-bold text-emerald-700">
                +₹{headline.night_var_margin_per_order.toFixed(2)} / order
              </div>
              <p className="text-slate-600">
                Before fixed store overhead (₹2,300/store-night = ₹70.23/order), night orders cover ₹58 rider and ₹7 packaging costs. In the ₹25-fee control group, variable margin jumps to <strong>+₹{ct.night_var_margin_per_order.control_mean.toFixed(2)}/order</strong>. Losses come from under-utilized stores, not bad unit economics.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="font-semibold text-slate-900">2. Free delivery lost ₹12.48/user</div>
              <div className="font-mono text-base font-bold text-red-700">
                -0.03% lift by W16
              </div>
              <p className="text-slate-600">
                Headline +14.85% lift masked a sharp novelty decay: <strong>+36.57%</strong> in Week 9 collapsed to <strong>+7.47%</strong> (W15, p=0.062) and <strong>-0.03%</strong> (W16, p=0.994). Buyer conversion never moved (21.53% vs 21.18%, p=0.377). Total margin per user fell <strong>-₹7.47</strong> (p=0.020).
              </p>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="font-semibold text-slate-900">3. Two cities drive 84% of losses</div>
              <div className="font-mono text-base font-bold text-slate-900">
                ₹5.29L / ₹6.32L loss
              </div>
              <p className="text-slate-600">
                Every city runs 4 night stores regardless of demand. Bengaluru (45.0 ord/SN, -₹1.77) and Mumbai (40.1 ord/SN, -₹9.41) reach profitability once ₹25 fees return. Hyderabad (-₹52.14) and Gurugram (-₹50.65) average ~23 ord/SN — consolidating to 2 stores halves their fixed cost/order.
              </p>
            </div>
          </div>
        </section>

        {/* P&L Bridge Table */}
        <section className="space-y-2">
          <h3 className="text-xs font-mono font-semibold text-slate-500 uppercase tracking-wide">
            8-Week Night Contribution Margin Bridge (Post-Launch Basis)
          </h3>
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="text-left px-4 py-2">Scenario</th>
                  <th className="text-right px-3 py-2">Stores</th>
                  <th className="text-right px-3 py-2">Fee</th>
                  <th className="text-right px-3 py-2">8-Wk Orders</th>
                  <th className="text-right px-3 py-2">Var. Margin</th>
                  <th className="text-right px-3 py-2">Fixed Store Cost</th>
                  <th className="text-right px-4 py-2">Net Night CM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                <tr>
                  <td className="px-4 py-2 font-sans font-medium text-slate-900">Current Status Quo (Actual)</td>
                  <td className="px-3 py-2 text-right">16</td>
                  <td className="px-3 py-2 text-right">Blended</td>
                  <td className="px-3 py-2 text-right">29,343</td>
                  <td className="px-3 py-2 text-right">+₹14,29,287</td>
                  <td className="px-3 py-2 text-right text-red-600">-₹20,60,800</td>
                  <td className="px-4 py-2 text-right font-bold text-red-700">-₹6,31,513</td>
                </tr>
                <tr>
                  <td className="px-4 py-2 font-sans font-medium text-slate-900">Step 1: End Free Delivery Waiver</td>
                  <td className="px-3 py-2 text-right">16</td>
                  <td className="px-3 py-2 text-right">₹25</td>
                  <td className="px-3 py-2 text-right">27,305</td>
                  <td className="px-3 py-2 text-right">+₹16,92,537</td>
                  <td className="px-3 py-2 text-right text-red-600">-₹20,60,800</td>
                  <td className="px-4 py-2 text-right font-semibold text-red-600">-₹3,68,263</td>
                </tr>
                <tr className="bg-emerald-50/50">
                  <td className="px-4 py-2 font-sans font-semibold text-slate-900">Step 2: Consolidate Gur &amp; Hyd (4→2 each)</td>
                  <td className="px-3 py-2 text-right">12</td>
                  <td className="px-3 py-2 text-right">₹25</td>
                  <td className="px-3 py-2 text-right">27,305</td>
                  <td className="px-3 py-2 text-right">+₹16,92,537</td>
                  <td className="px-3 py-2 text-right text-slate-700">-₹15,45,600</td>
                  <td className="px-4 py-2 text-right font-bold text-emerald-700">+₹1,46,937</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500">
            Growth&rsquo;s daytime habit hypothesis was tested and rejected: Free Delivery showed no daytime order lift (3.454 vs 3.421, p=0.275), and night buyers showed no positive diff-in-diff daytime increase (-0.053 orders/user, p=0.089).
          </p>
        </section>

        {/* Risks & Mitigations */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-slate-200 text-xs leading-relaxed">
          <div>
            <h3 className="font-mono font-semibold text-slate-500 uppercase tracking-wide mb-2">
              Key Risks &amp; Mitigations
            </h3>
            <ul className="space-y-1.5 text-slate-700">
              <li><strong>SLA degradation after consolidation:</strong> Expanding delivery radii in Gurugram/Hyderabad could erode the 80.3% night on-time rate. <em>Mitigation:</em> Keep the 2 highest-density central stores and track avg delivery time against the 15-min promise weekly; trigger contingency only if SLA drops below 72%.</li>
              <li><strong>Demand trend drift:</strong> W9–W16 weekly night volume eased from 3,946 → 3,538 (projected 3,281 by W20). <em>Mitigation:</em> Review Bengaluru/Mumbai store count again in Q1 if weekly orders dip below 3,100.</li>
              <li><strong>Refund leakage:</strong> Night refund rate (2.72%) runs 50% above day (1.81%). <em>Mitigation:</em> Audit cold-chain / picking quality on 00:00–03:59 shifts.</li>
            </ul>
          </div>
          <div>
            <h3 className="font-mono font-semibold text-slate-500 uppercase tracking-wide mb-2">
              30-Day Execution Plan
            </h3>
            <ul className="space-y-1.5 text-slate-700">
              <li><strong>Week 1:</strong> Sunset free-delivery experiment; restore ₹25 night fee app-wide with clear in-app notice (48h before cutover).</li>
              <li><strong>Week 2:</strong> Pause night shifts at the 2 lowest-volume stores in Hyderabad and 2 in Gurugram; reassign night riders to the 2 remaining hubs to boost density and preserve SLA.</li>
              <li><strong>Week 4 Checkpoint:</strong> Re-audit realized CM/order, refund rate, and on-time % across all {meta.total_stores} stores; decide whether to scale Bengaluru/Mumbai to 10-min night promises.</li>
            </ul>
          </div>
        </section>
      </article>

      {/* M7: AI Judgment Section */}
      <section className="no-print bg-white border border-slate-200 rounded-lg p-6 max-w-4xl space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <p className="text-xs font-mono text-slate-500">M7 · AI JUDGMENT &amp; VERIFICATION LOG</p>
          <h2 className="text-lg font-bold text-slate-900 mt-0.5">
            Where AI Helped, How We Verified It, and One Place It Was Wrong
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs leading-relaxed">
          <div className="space-y-1.5">
            <h3 className="font-semibold text-slate-900">Where AI genuinely helped</h3>
            <p className="text-slate-600">
              Accelerated exploratory profiling across 340,249 rows, generated clean PostgreSQL/DuckDB window-function queries for Q1–Q12, derived Welch two-sample t-tests and χ² SRM checks, and structured the interactive scenario simulator and dashboard components.
            </p>
          </div>
          <div className="space-y-1.5">
            <h3 className="font-semibold text-slate-900">How we verified every output</h3>
            <p className="text-slate-600">
              Every headline figure was cross-checked via independent Python script assertions: 0 mismatches between normalized order city and <span className="font-mono">stores.csv</span>, 0 timestamp diffs &gt;1s between duplicate UTC/IST pairs, exact reconciliation of 896/896 store-nights, and dual checks on refund-deducted vs cost-sheet margin formulas.
            </p>
          </div>
          <div className="space-y-1.5">
            <h3 className="font-semibold text-red-700">Where AI was wrong (caught &amp; fixed)</h3>
            <p className="text-slate-700">
              <strong>1. Refund-timestamp attribution:</strong> An initial draft grouped <span className="font-mono">REFUNDED</span> rows directly by their own <span className="font-mono">created_at</span> timestamp. Because <strong>{data_quality.refund_boundary.cross_night_day_boundary.toLocaleString()} refunds cross midnight</strong>, that falsely inflated the night refund rate from <strong>{data_quality.refund_boundary.night_rate_parent_linked_pct}% → {data_quality.refund_boundary.night_rate_refund_timestamp_pct}%</strong> (+0.99 pp!). Catching the <span className="font-mono">-R</span> suffix and left-joining onto the parent order fixed Q2 and Q9.
            </p>
            <p className="text-slate-600 pt-1">
              <strong>2. Exact-row deduplication:</strong> Using <span className="font-mono">DROP DUPLICATES</span> across all columns removes only 1,133 rows and misses 2,569 cross-system duplicates where <span className="font-mono">city</span> or timezone differs. Deduplicating on <span className="font-mono">order_id</span> caught all 3,702.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
