# Zippto Night Owl Analytics

**India AI Open — Round 2, Data Analyst (Build)**

An end-to-end analytics pipeline, audited SQL suite, executive CFO memo, and interactive live dashboard analyzing Zippto's late-night delivery launch (`00:00–04:00 IST`) across 4 cities, 28 dark stores, 42,000 customers, and 340,249 raw order rows (`zippto_night_owl_v1.1`).

> **Bottom line:** **Keep Night Owl — do not shut it down.** Night orders are variable-margin positive (`+₹48.71/order` blended, `+₹61.99/order` at ₹25 fee). Ending the ₹0 free-delivery waiver and consolidating Gurugram and Hyderabad from `4 → 2` night-enabled stores each (`16 → 12` total) flips the 8-week night P&L from **`-₹6,31,513`** to **`+₹1,46,937`** (`+₹9.55L` annualized run-rate).

---

## Live Dashboard & Deliverables

The interactive web app (`src/` + `server.ts`) serves all required views over the verified analytics output (`data/analytics.json`):

| View | What It Shows |
| :--- | :--- |
| **Dashboard** | Interactive cross-filtering (City × Hour Band × Week × Experiment Group), 6 KPI cards, weekly volume & CM/order combo chart, city comparison, and clickable store-level drill-down drawer |
| **Unit Economics** | Night order margin waterfall (`GMV → Net Rev → Var Margin → Fixed Store Cost → Final CM`), 24-hour CM profile, city P&L table, and an interactive **Turnaround Scenario Simulator** (fee & store-count sliders) |
| **Experiment** | Full A/B readout (Free Delivery ₹0 vs Control ₹25, N = 42,000): SRM & A/A balance checks, **Week 9–16 novelty decay** chart, Welch two-sample t-tests with 95% CIs, city breakdown, and reliability caveats |
| **12 Questions** | Searchable answer table for Q1–Q12 with exact answers, methodology notes, Q2 ranked city table, copyable PostgreSQL/DuckDB SQL, and `.sql` file download |
| **Data Quality** | Cleaning funnel (`340,249 → 316,981`), UTC-vs-IST midnight trap visual, refund boundary-crossing chart, full before/after issue register, and 13 → 4 city spelling map |
| **CFO Memo & AI** | Print/PDF-ready 1-page executive CFO memorandum (`reports/CFO_MEMO.md`) + AI judgment and error-catch verification log |
| **Forecast & Chat** | Difference-in-differences daytime halo check, 4-week OLS demand forecast (`W17–W20`) with 95% prediction bands, and grounded **Ask the Data** Q&A (powered server-side via `@google/genai`) |

### Standalone Markdown Reports (Browse Directly on GitHub)
- [`reports/CFO_MEMO.md`](reports/CFO_MEMO.md) — 1-page executive memo + 30-day execution plan + AI judgment log
- [`reports/ANSWERS.md`](reports/ANSWERS.md) — Complete Q1–Q12 answer table with SQL queries & notes
- [`reports/DATA_QUALITY_AUDIT.md`](reports/DATA_QUALITY_AUDIT.md) — Full data audit, cleaning funnel, UTC/refund traps, and city mapping
- [`sql/zippto_queries.sql`](sql/zippto_queries.sql) — Ready-to-run PostgreSQL / DuckDB queries for Q1–Q12

---

## Answer Table (Q1–Q12)

Definitions: **Night** = `00:00–03:59:59 IST` · **Since launch** = `≥ 2026-09-28 00:00 IST` (Weeks 9–16, 56 nights) · Cleaned, deduplicated, non-test `DELIVERED` orders with timestamps converted to IST and refunds linked to parent `order_id`.

| # | Business Question | Answer | Key Note |
| :- | :--- | :--- | :--- |
| 1 | Delivered orders after cleaning (all 16 weeks) | **316,981** | 340,249 raw → 336,547 unique → 335,647 non-test → minus 10,005 refunds & 8,661 cancelled |
| 2 | Net GMV by city since launch (ranked) | **1. Bengaluru ₹3.21 Cr · 2. Mumbai ₹2.92 Cr · 3. Gurugram ₹1.70 Cr · 4. Hyderabad ₹1.68 Cr** | Total `₹9,51,21,024.41`. Exact: BLR `₹32,123,771.74`, MUM `₹29,164,027.49`, GUR `₹17,017,372.66`, HYD `₹16,815,852.52` |
| 3 | Share of orders since launch that are night (%) | **16.89%** | 29,343 night orders / 173,726 total delivered orders since launch |
| 4 | Average order value (GMV) — night vs day | **Night ₹475.08 · Day ₹575.30** | Night AOV is ₹100.22 lower (`-17.4%`) than Day |
| 5 | On-time % (within promised minutes) | **Night 80.31% · Day 66.58%** | +13.73 pp higher at night (15-min night promise vs 10-min day) |
| 6 | Contribution margin / order (since launch) | **Night -₹21.52 · Day +₹97.17** | Night var margin `+₹48.71` minus fixed store cost `₹70.23` (`₹2,300 × 16 × 56 = ₹20,60,800`). Refund-deducted sensitivity: Night `-₹24.36`, Day `+₹94.88` |
| 7 | Most negative city (night CM / order) | **Hyderabad (-₹52.14/order)** | Gurugram close behind at `-₹50.65/order`; both run 4 stores at ~23 orders/store-night |
| 8 | Night repeat rate (2+ night orders) | **85.72%** | 7,687 of 8,968 night buyers placed 2+ night orders since launch |
| 9 | Refund rate (refunded GMV / GMV) | **Night 2.72% · Day 1.81%** | Parent-linked; refund-timestamp grouping falsely shows `3.71%` night (`+0.99 pp`) |
| 10 | Duplicate order rows removed | **3,702** | 1,133 exact row clones + 2,569 cross-system / spelling-variant duplicates |
| 11 | Raw rows stamped in UTC | **102,224** | 30.04% of raw rows; exact 1:1 match with `source_system = 'legacy_pos'` |
| 12 | Free-delivery experiment lift (night ord/user) | **Free 0.7467 vs Control 0.6501 (+14.85% lift)** | `p < 0.0001`, 95% CI `[+0.0670, +0.1262]`. **Faded from +36.57% (W9) to -0.03% (W16)** |

---

## Executive Findings Summary

### 1. Turnaround P&L Bridge (8-Week Post-Launch Basis)

| Scenario | Night Stores | Fee | 8-Wk Orders | Var. Margin | Fixed Store Cost | Net Night CM |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Current Status Quo (Actual) | 16 | Blended | 29,343 | +₹14,29,287 | -₹20,60,800 | **-₹6,31,513** |
| Step 1: End Free Delivery Waiver | 16 | ₹25 | 27,305 | +₹16,92,537 | -₹20,60,800 | **-₹3,68,263** |
| **Step 2: Consolidate Gur & Hyd (4→2 each)** | **12** | **₹25** | **27,305** | **+₹16,92,537** | **-₹15,45,600** | **+₹1,46,937** |

### 2. Why Free Delivery Should End
- **Randomization passed:** SRM `p = 0.339` (21,098 FD vs 20,902 CT), city split `p = 0.493` (`49.54%–50.53%`), pre-launch orders A/A `p = 0.826`, pre-launch GMV A/A `p = 0.534`.
- **Novelty decay killed the lift:** Weekly lift fell from **+36.57%** (W9, `p < 0.0001`) to **+7.47%** (W15, `p = 0.0619`, NS) and **-0.03%** (W16, `p = 0.9940`, NS).
- **No conversion or daytime halo:** Buyer conversion was flat (`21.53%` vs `21.18%`, `p = 0.377`), daytime orders/user were flat (`3.454` vs `3.421`, `p = 0.275`), and DiD halo for night buyers was `-0.053` (`p = 0.089`, NS).
- **Direct margin destruction:** Waived `₹3,93,850` in fees, dropping night variable margin by **`-₹12.48/user`** (`p < 0.0001`) and total margin (night + day) by **`-₹7.47/user`** (`p = 0.020`).

### 3. Critical Data Traps Caught
- **UTC → IST shift (`legacy_pos`):** Ignoring `+05:30` hides **8,769 true night orders (29.88%)** as day and mislabels **3,302 day orders** as night.
- **Cross-system duplicates:** Naive `DROP DUPLICATES` across all columns catches only `1,133` rows, missing `2,569` duplicates with differing city spellings or timezones (`3,702` total).
- **Refund attribution (`-R` suffix):** `4,303` refunds cross the midnight boundary and `33` cross launch; grouping by refund timestamp inflates night refund rate from **`2.72% → 3.71%`**.

### 4. Bonus Forecast (`W17–W20`)
- OLS linear trend over W9–W16 (`slope = -51.61 ord/wk`, `R² = 0.705`): W16 actual `3,538` → **W17 `3,436`**, **W18 `3,384`**, **W19 `3,332`**, **W20 `3,281`** (95% CI `[2,942–3,620]`).

---

## Repository Structure

```text
├── README.md                     # Project overview, answers, quickstart & checklist
├── reports/
│   ├── CFO_MEMO.md               # 1-page executive memo + AI judgment disclosure
│   ├── ANSWERS.md                # Full Q1–Q12 answer table with SQL queries
│   └── DATA_QUALITY_AUDIT.md     # Cleaning funnel, 6 bugs, UTC/refund traps, city map
├── sql/
│   └── zippto_queries.sql        # Verified PostgreSQL / DuckDB queries (Q1–Q12)
├── scripts/
│   └── analyze_zippto.py         # Zero-dependency Python 3.11+ pipeline (reads zip or CSV)
├── data/
│   └── analytics.json            # Verified pre-aggregated output consumed by the app
├── data_raw/
│   ├── zippto.zip                # Compressed full raw dataset (8.7 MB, all 9 files)
│   ├── cost_rider_by_hour.csv
│   ├── cost_sheet.json
│   ├── customers.csv
│   ├── experiment_assignment.csv
│   ├── questions.md
│   ├── riders.csv
│   ├── stores.csv
│   └── README.md
├── src/
│   ├── App.tsx                   # Navigation shell & layout
│   ├── components/               # 7 interactive analytics views
│   ├── types/analytics.ts        # Shared TypeScript schema
│   └── utils/format.ts           # INR / percent / p-value formatters
├── server.ts                     # Express API + Vite dev server + Gemini Ask-the-Data
├── streamlit_app.py              # Standalone Streamlit Cloud dashboard (all 7 views)
├── requirements.txt              # Python deps for Streamlit Cloud deployment
├── .env.example                  # Required env vars template (no secrets committed)
└── package.json
```

---

## Running Locally

### 1. Re-run the Python Analytics Pipeline (Optional)
Zero external Python packages required (stdlib only; reads `data_raw/orders.csv` or automatically streams it from `data_raw/zippto.zip`):
```bash
python3 scripts/analyze_zippto.py
```

### 2. Run the Live Dashboard
```bash
# Install dependencies
npm install

# Copy env template (set GEMINI_API_KEY to enable the Ask the Data chat;
# all charts, tables, SQL downloads, and CFO memo work without any API key)
cp .env.example .env

# Development server (http://localhost:3000)
npm run dev

# Production build & start
npm run build
npm start
```

### 3. Deploy the Live Streamlit Dashboard (Streamlit Community Cloud)
1. Push this repo (including `streamlit_app.py` and `requirements.txt`) to GitHub.
2. Go to [share.streamlit.io](https://share.streamlit.io) → **Create app** → select your GitHub repo and branch.
3. Set **Main file path** to `streamlit_app.py` and click **Deploy**.
4. *(Optional)* To enable the live AI **Ask the Data** chat tab, open **App settings → Secrets** and add:
   ```toml
   GEMINI_API_KEY = "your_gemini_api_key"
   ```
   All other tabs, charts, simulator, SQL downloads, and reports work without any API key.

To test Streamlit locally:
```bash
pip install -r requirements.txt
streamlit run streamlit_app.py
```

---

## Submission Checklist (Ready vs. Your External Steps)

**Already done in this repo:**
- Cleaned analytics pipeline (`scripts/analyze_zippto.py`, runs directly from `data_raw/zippto.zip`)
- Verified pre-aggregated dataset (`data/analytics.json`)
- Q1–Q12 Answer Table & SQL (`reports/ANSWERS.md`, `sql/zippto_queries.sql`)
- Data Quality Audit report (`reports/DATA_QUALITY_AUDIT.md`)
- 1-page Executive CFO Memo + AI Judgment Log (`reports/CFO_MEMO.md`)
- Full interactive dashboards — both React/Express (`src/` + `server.ts`) and **Streamlit** (`streamlit_app.py`)
- Comprehensive `README.md` with findings, methodology, and setup guide
- `.gitignore` excludes `node_modules/`, `dist/`, `server.js`, and `.env`

**Final steps for you to complete outside the repo:**
1. **Sync the new files to GitHub** (`streamlit_app.py`, `requirements.txt`, updated `README.md`).
2. **Deploy on Streamlit Community Cloud** (steps above) to get your public `https://<your-app>.streamlit.app` link.
3. **Add your live link** to the top of `README.md` and submit both your GitHub repo URL and live dashboard URL on the exam form.
4. **Export CFO Memo PDF (if required):** Open the **CFO Memo & AI** tab in the React dashboard and click **Print / Save PDF** (or convert `reports/CFO_MEMO.md`).
5. **Double-check any exam-specific extras** not listed in `questions.md` (for example, a short walkthrough video/Loom, slides deck, or Google Form fields).

> **Repo size note:** `public/assets/aistudio/orders_edc4f4fe.csv` (~36 MB) is identical to `orders.csv` inside `data_raw/zippto.zip` (8.7 MB). It fits under GitHub's 100 MB limit, so you can keep it as-is or remove the duplicate later if you prefer a lighter clone.

---

## AI Judgment & Verification Summary

- **Where AI helped:** Accelerated profiling across 340,249 rows, generated PostgreSQL/DuckDB window-function SQL, implemented Welch t-tests and χ² SRM checks, and scaffolded the interactive dashboard.
- **How outputs were verified:** Independent Python assertions confirmed 0 city mismatches vs `stores.csv`, exact reconciliation of 896/896 store-nights, and dual checks against both `cost_sheet.json` and refund-deducted formulas. All 9 files in `public/assets/aistudio/` and `data_raw/zippto.zip` match byte-for-byte (SHA-256).
- **Two AI mistakes caught & fixed:**
  1. **Refund-timestamp attribution:** An initial draft grouped `REFUNDED` rows by their own `created_at` instead of parent `order_id`, falsely inflating night refund rate from **`2.72% → 3.71%`**. Fixed by stripping `-R` and left-joining onto the parent order.
  2. **Exact-row deduplication:** Using full-row `DROP DUPLICATES` caught only `1,133` clones and missed `2,569` cross-system duplicates with differing city spellings or timezones. Deduplicating on `order_id` after normalization caught all `3,702`.
