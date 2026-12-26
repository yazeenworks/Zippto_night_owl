import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === "production";

// Load verified analytics JSON produced from real Zippto v1.1 dataset
const analyticsPath = path.join(__dirname, "data", "analytics.json");
const sqlPath = path.join(__dirname, "sql", "zippto_queries.sql");

function loadAnalytics(): Record<string, unknown> {
  return JSON.parse(fs.readFileSync(analyticsPath, "utf-8"));
}

const cachedAnalytics = loadAnalytics();
const cachedSql = fs.existsSync(sqlPath) ? fs.readFileSync(sqlPath, "utf-8") : "";

// Compact grounded context for Ask the Data chat (excludes massive cube array to save tokens)
const chatContext = JSON.stringify({
  meta: cachedAnalytics.meta,
  headline: cachedAnalytics.headline,
  data_quality: {
    funnel: (cachedAnalytics.data_quality as Record<string, unknown>).funnel,
    utc_impact: (cachedAnalytics.data_quality as Record<string, unknown>).utc_impact,
    refund_boundary: (cachedAnalytics.data_quality as Record<string, unknown>).refund_boundary,
    issues: ((cachedAnalytics.data_quality as Record<string, unknown>).issues as Array<Record<string, unknown>>).map(
      (i) => ({ issue: i.issue, raw_affected: i.raw_affected, detail: i.detail, fix: i.fix })
    ),
  },
  questions: ((cachedAnalytics.questions as Array<Record<string, unknown>>) || []).map((q) => ({
    id: q.id,
    question: q.question,
    answer: q.answer,
    note: q.note,
  })),
  unit_economics: cachedAnalytics.unit_economics,
  experiment: cachedAnalytics.experiment,
  bonus: cachedAnalytics.bonus,
  city_repeat: cachedAnalytics.city_repeat,
  store_drilldown_night: ((cachedAnalytics.store_drilldown as Array<Record<string, unknown>>) || []).filter(
    (s) => s.period === "Night"
  ),
});

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const SYSTEM_INSTRUCTION = `You are the analytics engine behind the Zippto Night Owl dashboard (Round 2 Data Analyst project).
Answer questions strictly from the verified dataset JSON below. Never fabricate numbers or claim facts not present in the JSON.
Format currency in INR (₹) with commas, keep percentages to 2 decimals, and be concise, sharp, and executive-ready (2-5 sentences or compact bullet table when comparing cities/weeks).
Always cite the exact underlying metric or statistical test (p-value, 95% CI, sample size) when discussing the A/B experiment or halo effect.
If a user asks for a SQL query, give a clean PostgreSQL/DuckDB query matching the verified schema (orders, stores, cost_rider_by_hour, experiment_assignment).

Key strategic context:
- Night = 00:00–04:00 IST; Since launch = >= 2026-09-28 00:00 IST (Weeks 9–16 = 56 nights).
- Free delivery waived ₹25 fee for half of 42,000 users.
- Status quo Night CM = -₹21.52/order (-₹631,513 total). Turnaround plan: end free delivery (keeps ₹25 fee) + consolidate Gurugram & Hyderabad from 4 → 2 night stores each (16 → 12 total), flipping 8-week P&L to +₹146,937 profit.

VERIFIED ANALYTICS DATA:
${chatContext}`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  // Health / analytics endpoints
  app.get("/api/analytics", (_req, res) => {
    res.json(cachedAnalytics);
  });

  app.get("/api/sql", (_req, res) => {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="zippto_queries.sql"');
    res.send(cachedSql);
  });

  const REPORT_FILES: Record<string, string> = {
    "cfo-memo": "CFO_MEMO.md",
    answers: "ANSWERS.md",
    "data-quality": "DATA_QUALITY_AUDIT.md",
    "full-report": "FULL_REPORT.md",
  };

  app.get("/api/report/:slug", (req, res) => {
    const filename = REPORT_FILES[req.params.slug];
    if (!filename) {
      res.status(404).json({ error: "Report not found." });
      return;
    }
    const filePath = path.join(__dirname, "reports", filename);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: "Report file missing." });
      return;
    }
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.sendFile(filePath);
  });

  // Live "Ask the Data" chat via @google/genai Interactions API
  app.post("/api/chat", async (req, res) => {
    const { message, history } = req.body as {
      message?: string;
      history?: Array<{ role: "user" | "assistant"; text: string }>;
    };

    if (!message || typeof message !== "string" || !message.trim()) {
      res.status(400).json({ error: "Please provide a non-empty question." });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: "Gemini API key is not configured on the server. Please check Settings > Secrets.",
      });
      return;
    }

    try {
      const prior = Array.isArray(history) ? history.slice(-6) : [];
      const inputSteps = [
        ...prior.map((h) => ({
          type: (h.role === "user" ? "user_input" : "model_output") as "user_input" | "model_output",
          content: [{ type: "text" as const, text: h.text }],
        })),
        {
          type: "user_input" as const,
          content: [{ type: "text" as const, text: message.trim() }],
        },
      ];

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: inputSteps.length === 1 ? message.trim() : inputSteps,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: "low" },
        store: false,
      });

      const answer = interaction.output_text?.trim() || "No response generated. Please try rephrasing.";
      res.json({ answer });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to query Gemini API.";
      console.error("Gemini /api/chat error:", msg);
      res.status(500).json({
        error: "Could not complete the analysis request right now. Please try again shortly.",
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Zippto Night Owl server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Server failed to start:", err);
  process.exit(1);
});
