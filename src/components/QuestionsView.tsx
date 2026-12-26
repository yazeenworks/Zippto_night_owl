import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy, Download, Search } from "lucide-react";
import type { AnalyticsPayload } from "../types/analytics";
import { downloadFromUrl } from "../utils/download";

interface Props {
  data: AnalyticsPayload;
}

export default function QuestionsView({ data }: Props) {
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<number | null>(6);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const filtered = data.questions.filter(
    (q) =>
      q.question.toLowerCase().includes(search.toLowerCase()) ||
      q.answer.toLowerCase().includes(search.toLowerCase()) ||
      String(q.id) === search.trim()
  );

  const copySql = (id: number, sql: string) => {
    navigator.clipboard.writeText(sql).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1.5">
            Mandatory Answer Table · Night = 00:00–04:00 IST · Since Launch = ≥ 2026-09-28 00:00 IST · Cleaned Delivered Orders
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            The 12 Business Questions & Verified SQL Queries
          </h1>
        </div>
        <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => downloadFromUrl("/api/report/answers", "ANSWERS.md").catch(() => {})}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download Report (.md)
          </button>
          <button
            type="button"
            onClick={() => downloadFromUrl("/api/sql", "zippto_queries.sql").catch(() => {})}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download .sql File
          </button>
        </div>
      </section>

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by question #, keyword, or answer..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <span className="text-xs text-slate-500 tabular-nums">{filtered.length} of 12 shown</span>
      </div>

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-200">
        {filtered.map((q) => {
          const isOpen = openId === q.id;
          return (
            <div key={q.id}>
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? null : q.id)}
                className="w-full px-5 py-4 flex flex-col md:flex-row md:items-center gap-3 text-left hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <div className="flex items-baseline gap-3 flex-1 min-w-0">
                  <span className="text-xs font-mono font-semibold text-slate-400 w-7 shrink-0">
                    Q{String(q.id).padStart(2, "0")}
                  </span>
                  <span className="text-sm font-medium text-slate-900 leading-snug">
                    {q.question}
                  </span>
                </div>
                <div className="flex items-center justify-between md:justify-end gap-4 pl-10 md:pl-0 shrink-0">
                  <span className="text-sm font-mono font-semibold text-blue-700 tabular-nums text-right">
                    {q.answer}
                  </span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </div>
              </button>

              {isOpen && (
                <div className="px-5 pb-5 pt-1 bg-slate-50 border-t border-slate-100 space-y-3">
                  <p className="text-xs text-slate-600 leading-relaxed pl-10">{q.note}</p>

                  {q.ranked_cities && (
                    <div className="ml-10 overflow-x-auto bg-white border border-slate-200 rounded-md">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                            <th className="text-left px-3 py-2">Rank</th>
                            <th className="text-left px-3 py-2">City</th>
                            <th className="text-right px-3 py-2">Gross GMV</th>
                            <th className="text-right px-3 py-2">Refunds</th>
                            <th className="text-right px-3 py-2">Net GMV</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {q.ranked_cities.map((c, idx) => (
                            <tr key={c.city}>
                              <td className="px-3 py-1.5 font-mono text-slate-500">#{idx + 1}</td>
                              <td className="px-3 py-1.5 font-medium text-slate-900">{c.city}</td>
                              <td className="px-3 py-1.5 text-right font-mono tabular-nums">₹{c.gmv.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                              <td className="px-3 py-1.5 text-right font-mono tabular-nums text-red-600">-₹{c.refund.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                              <td className="px-3 py-1.5 text-right font-mono font-semibold tabular-nums">₹{c.net_gmv.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="ml-10 relative">
                    <div className="flex items-center justify-between px-3 py-1.5 bg-slate-800 rounded-t-md text-[11px] text-slate-300 font-mono">
                      <span>PostgreSQL / DuckDB Query</span>
                      <button
                        type="button"
                        onClick={() => copySql(q.id, q.sql)}
                        className="inline-flex items-center gap-1 text-slate-200 hover:text-white cursor-pointer"
                      >
                        {copiedId === q.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedId === q.id ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <pre className="p-3 bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto rounded-b-md leading-relaxed">
                      {q.sql}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
