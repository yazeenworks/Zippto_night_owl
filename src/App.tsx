/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from "react";
import {
  BarChart3,
  FileText,
  FlaskConical,
  ListChecks,
  Menu,
  MessageSquare,
  ShieldCheck,
  TrendingUp,
  X,
} from "lucide-react";
import type { AnalyticsPayload, ViewId } from "./types/analytics";
import DashboardView from "./components/DashboardView";
import UnitEconomicsView from "./components/UnitEconomicsView";
import ExperimentView from "./components/ExperimentView";
import QuestionsView from "./components/QuestionsView";
import DataQualityView from "./components/DataQualityView";
import CfoMemoView from "./components/CfoMemoView";
import BonusView from "./components/BonusView";

const NAV_ITEMS: Array<{ id: ViewId; label: string; icon: typeof BarChart3 }> = [
  { id: "dashboard", label: "Dashboard", icon: BarChart3 },
  { id: "unit-economics", label: "Unit Economics", icon: TrendingUp },
  { id: "experiment", label: "Experiment", icon: FlaskConical },
  { id: "questions", label: "12 Questions", icon: ListChecks },
  { id: "data-quality", label: "Data Quality", icon: ShieldCheck },
  { id: "cfo-memo", label: "CFO Memo & AI", icon: FileText },
  { id: "bonus", label: "Forecast & Chat", icon: MessageSquare },
];

export default function App() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ViewId>("dashboard");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    fetch("/api/analytics")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: AnalyticsPayload) => setData(json))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load analytics"));
  }, []);

  const currentNav = NAV_ITEMS.find((n) => n.id === view)!;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="px-5 h-16 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => setView("dashboard")}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap cursor-pointer"
          >
            Zippto Night Owl
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <div className="font-medium text-slate-700">Dataset Verified</div>
          <div className="font-mono tabular-nums">316,981 clean orders</div>
          <div>zippto_night_owl_v1.1</div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/30" onClick={() => setMobileNavOpen(false)} />
          <div className="relative w-64 bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="px-5 h-14 flex items-center justify-between border-b border-slate-200">
              <span className="text-base font-bold text-slate-900">Zippto Night Owl</span>
              <button type="button" onClick={() => setMobileNavOpen(false)} className="p-1 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setView(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md ${
                      active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 truncate whitespace-nowrap">
              <span>Night Owl</span>
              <span className="mx-2 text-slate-300">/</span>
              <span className="font-semibold text-slate-900">{currentNav.label}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setView("cfo-memo")}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Read CFO Memo
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1380px] w-full mx-auto">
          {error && (
            <div className="p-5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              Failed to load analytics data: {error}
            </div>
          )}

          {!data && !error && (
            <div className="space-y-4 animate-pulse">
              <div className="h-8 bg-slate-200 rounded w-1/3" />
              <div className="h-4 bg-slate-200 rounded w-2/3" />
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 mt-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-24 bg-white border border-slate-200 rounded-lg" />
                ))}
              </div>
              <div className="h-80 bg-white border border-slate-200 rounded-lg mt-4" />
            </div>
          )}

          {data && view === "dashboard" && <DashboardView data={data} />}
          {data && view === "unit-economics" && <UnitEconomicsView data={data} />}
          {data && view === "experiment" && <ExperimentView data={data} />}
          {data && view === "questions" && <QuestionsView data={data} />}
          {data && view === "data-quality" && <DataQualityView data={data} />}
          {data && view === "cfo-memo" && <CfoMemoView data={data} />}
          {data && view === "bonus" && <BonusView data={data} />}
        </main>
      </div>
    </div>
  );
}
