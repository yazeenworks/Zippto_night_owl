# Zippto Night Owl Analytics — Complete Submission Report

*Includes: (1) One-Page Executive CFO Memo & AI Judgment Log, (2) Q1–Q12 Answer Table & Verified SQL, and (3) Data Quality Audit Report.*

---

# Internal Executive Memorandum: Zippto Night Owl

- **To:** Chief Financial Officer
- **From:** Data Analytics
- **Date:** Week 16 Readout (Aug 3 – Nov 22, 2026 IST)
- **Dataset:** `zippto_night_owl_v1.1` (316,981 clean delivered orders; 29,343 night orders post-launch)

---

## Decision

**Do not shut down `00:00–04:00 IST` delivery.** Execute a two-step restructure immediately to flip the 8-week night loss of **`-₹6,31,513`** into a projected **`+₹1,46,937`** 8-week profit (**`+₹9.55L` annualized run-rate**):

1. **End the ₹0 free-delivery waiver** across all 4 cities and restore the ₹25 night delivery fee.
2. **Consolidate Gurugram and Hyderabad from 4 → 2 night-enabled dark stores each** (`16 → 12` total), keeping Bengaluru and Mumbai at 4 night stores each.

---

## Three Pieces of Evidence

### 1. Variable unit economics are healthy (`+₹48.71/order` blended; `+₹61.99/order` at ₹25 fee)
Before fixed night store overhead (`₹2,300/store-night` = `₹70.23/order`), night orders cover rider (`₹58.00`) and packaging (`₹7.00`) costs with substantial headroom. Losses are driven by under-utilized dark stores and waived delivery fees — not broken unit economics.

### 2. Free delivery destroyed `₹12.48/user` in night margin and faded to zero
Headline `+14.85%` order lift masked a sharp novelty decay:
- **Week 9:** `+36.57%` (`p < 0.0001`)
- **Week 15:** `+7.47%` (`p = 0.0619`, not significant)
- **Week 16:** **`-0.03%`** (`p = 0.9940`, not significant)

Buyer conversion never moved (`21.53%` vs `21.18%`, `p = 0.3773`), daytime spillover was flat (`3.454` vs `3.421`, `p = 0.2752`), fees forgone totaled **`₹3,93,850`**, and total variable margin per user (night + day) dropped **`-₹7.47`** (`p = 0.0203`).

### 3. Two cities drive 84% of losses (`₹5.29L` of `₹6.32L`)

| City | Night Stores | 8-Wk Orders | Ord / Store-Night | CM / Order | 8-Wk Night CM |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Bengaluru | 4 | 10,070 | 44.96 | -₹1.77 | -₹17,816 |
| Mumbai | 4 | 8,973 | 40.06 | -₹9.41 | -₹84,422 |
| Gurugram | 4 | 5,239 | 23.39 | -₹50.65 | -₹2,65,380 |
| Hyderabad | 4 | 5,061 | 22.59 | -₹52.14 | -₹2,63,896 |

Every city runs 4 night stores regardless of demand. Bengaluru and Mumbai reach profitability once the ₹25 fee returns. Consolidating Hyderabad and Gurugram to 2 stores halves their fixed cost per order.

---

## 8-Week Night Contribution Margin Bridge

| Scenario | Stores | Fee | 8-Wk Orders | Var. Margin | Fixed Store Cost | Net Night CM |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Current Status Quo (Actual) | 16 | Blended | 29,343 | +₹14,29,287 | -₹20,60,800 | **-₹6,31,513** |
| Step 1: End Free Delivery Waiver | 16 | ₹25 | 27,305 | +₹16,92,537 | -₹20,60,800 | **-₹3,68,263** |
| Step 2: Consolidate Gur & Hyd (4→2 each) | 12 | ₹25 | 27,305 | +₹16,92,537 | -₹15,45,600 | **+₹1,46,937** |

*Note: Growth's daytime habit hypothesis was tested and rejected — night buyers showed no positive diff-in-diff daytime increase (`-0.053` orders/user, `p = 0.0889`).*

---

## Key Risks & Mitigations

- **SLA degradation after consolidation:** Expanding delivery radii in Gurugram/Hyderabad could erode the `80.31%` night on-time rate. *Mitigation:* Keep the 2 highest-density central stores and track avg delivery time vs the 15-min promise weekly; trigger contingency review if SLA dips below `72%`.
- **Demand trend drift:** Weekly night volume eased from `3,946` (W9) to `3,538` (W16), forecasting `3,281` by W20 (`slope = -51.61/wk`, `R² = 0.705`). *Mitigation:* Re-evaluate Bengaluru/Mumbai store count in Q1 if weekly volume dips below `3,100`.
- **Refund leakage:** Night refund rate (`2.72%`) runs 50% above day (`1.81%`). *Mitigation:* Audit cold-chain and picking accuracy on `00:00–03:59` shifts.

## 30-Day Execution Plan

- **Week 1:** Sunset free-delivery experiment; restore ₹25 night fee app-wide with 48h in-app notice.
- **Week 2:** Pause night shifts at the 2 lowest-volume stores in Hyderabad and 2 in Gurugram; reassign riders to the 2 remaining hubs per city.
- **Week 4 Checkpoint:** Re-audit realized CM/order, refund rate, and on-time % across all 28 stores; evaluate scaling Bengaluru/Mumbai toward tighter night delivery promises.

---

## AI Judgment & Verification Log

- **Where AI helped:** Accelerated profiling across 340,249 rows, generated PostgreSQL/DuckDB window-function SQL for Q1–Q12, implemented Welch two-sample t-tests and χ² SRM checks, and structured the interactive dashboard.
- **How outputs were verified:** Independent Python script checks confirmed 0 city mismatches vs `stores.csv`, 896/896 store-night reconciliation, dual checks on cost-sheet vs refund-deducted margin formulas, and SHA-256 verification of all raw data files.
- **Two AI mistakes caught & fixed:**
  1. **Refund-timestamp attribution:** An initial draft grouped `REFUNDED` rows by their own `created_at`, falsely inflating night refund rate from `2.72%` → `3.71%` (`+0.99 pp`) because `4,303` refunds cross midnight. Fixed by stripping `-R` and left-joining onto parent `order_id`.
  2. **Exact-row deduplication:** Full-row `DROP DUPLICATES` caught only `1,133` clones and missed `2,569` cross-system duplicates whose city spelling or timezone differed. Deduplicating on `order_id` after normalization caught all `3,702`.

<div style="page-break-before: always;"></div>

---

# Zippto Night Owl — Answers to the 12 Business Questions

**Definitions used in every answer:**
- **Night** = orders placed between `00:00:00` and `03:59:59 IST`. Everything else is **Day**.
- **Since launch** = orders placed on or after **`2026-09-28 00:00 IST`** (Weeks 9–16, 56 nights).
- **Cleaned data:** `DELIVERED` orders only, deduplicated on `order_id`, test orders (`is_test = True`) excluded, city spellings normalized (13 → 4), timestamps converted to IST, and `REFUNDED` negative rows (`-R` suffix) left-joined to parent `order_id`.
- **Costs:** `cost_sheet.json` (`22%` gross margin on goods − discount, `+` delivery fee, `₹7` packaging/order, `₹2,300/store-night` across 16 night-enabled stores = `₹20,60,800` total) and `cost_rider_by_hour.csv` (`₹58` hours 00–03, `₹42` hours 04–05 & 22–23, `₹34` hours 06–21).

---

## Summary Table

| # | Question | Answer | Notes |
| :- | :--- | :--- | :--- |
| 1 | How many **delivered orders** are there after cleaning (all 16 weeks)? | **316,981** | 340,249 raw → 336,547 unique → 335,647 non-test → minus 10,005 refunds & 8,661 cancelled |
| 2 | What is the **net GMV** (GMV minus refunds) by city since launch? Rank the cities. | **1. Bengaluru ₹3.21 Cr · 2. Mumbai ₹2.92 Cr · 3. Gurugram ₹1.70 Cr · 4. Hyderabad ₹1.68 Cr** | Total `₹95,121,024.41`. Refunds linked via parent `order_id` |
| 3 | What **share of orders** since launch are night orders (%)? | **16.89%** | 29,343 night / 173,726 total delivered since launch |
| 4 | What is the **average order value** (GMV) of night and day orders since launch? | **Night ₹475.08 · Day ₹575.30** | Night AOV is ₹100.22 lower (`-17.4%`) |
| 5 | What is the **on-time %** for night and day orders since launch? | **Night 80.31% · Day 66.58%** | +13.73 pp higher at night (15-min vs 10-min promise) |
| 6 | What is the **contribution margin per order** for night and day since launch? | **Night -₹21.52 · Day +₹97.17** | Night var margin `+₹48.71`, fixed store cost `₹70.23`. Sensitivity deducting refunds: Night `-₹24.36`, Day `+₹94.88` |
| 7 | Which **city** has the most negative contribution margin per night order? | **Hyderabad (-₹52.14/order)** | Gurugram `-₹50.65`, Mumbai `-₹9.41`, Bengaluru `-₹1.77` |
| 8 | What is the **night repeat rate** (2+ night orders since launch)? | **85.72%** | 7,687 of 8,968 unique night customers |
| 9 | What is the **refund rate** (refunded GMV as % of GMV) for night and day? | **Night 2.72% · Day 1.81%** | Parent-linked (timestamp grouping falsely gives Night `3.71%` / Day `1.66%`) |
| 10 | How many **duplicate order rows** did you remove? | **3,702** | 1,133 exact row clones + 2,569 cross-system/spelling duplicates |
| 11 | How many **raw rows** have timestamps stamped in UTC? | **102,224** | 30.04% of raw rows; exact 1:1 with `source_system = 'legacy_pos'` |
| 12 | Experiment: **night orders per assigned user** (free delivery vs control) & % lift? | **Free 0.7467 vs Control 0.6501 (+14.85% lift)** | 15,754 / 21,098 vs 13,589 / 20,902 (`p < 0.0001`). Lift faded to `-0.03%` by W16 |

---

## Q2 Ranked City Breakdown (Since Launch)

| Rank | City | Gross GMV | Refunds | Net GMV | Delivered Orders | Night Orders |
| :-: | :--- | ---: | ---: | ---: | ---: | ---: |
| 1 | Bengaluru | ₹32,768,928.70 | -₹645,156.96 | **₹32,123,771.74** | 58,749 | 10,070 |
| 2 | Mumbai | ₹29,750,190.00 | -₹586,162.51 | **₹29,164,027.49** | 53,326 | 8,973 |
| 3 | Gurugram | ₹17,351,666.92 | -₹334,294.26 | **₹17,017,372.66** | 31,009 | 5,239 |
| 4 | Hyderabad | ₹17,133,019.82 | -₹317,167.30 | **₹16,815,852.52** | 30,642 | 5,061 |

---

## SQL Queries (PostgreSQL / DuckDB)

Full runnable script is stored at [`../sql/zippto_queries.sql`](../sql/zippto_queries.sql).

### Q1 — Clean delivered orders (all 16 weeks) → `316,981`
```sql
WITH clean_orders AS (
  SELECT DISTINCT ON (order_id) *
  FROM orders
  WHERE is_test = FALSE
  ORDER BY order_id, (source_system = 'app') DESC
)
SELECT COUNT(*) AS delivered_orders
FROM clean_orders
WHERE status = 'DELIVERED';
```

### Q2 — Net GMV by city since launch (ranked)
```sql
SELECT
  d.city_clean,
  ROUND(SUM(d.gmv), 2) AS gross_gmv,
  ROUND(SUM(COALESCE(r.refund_gmv, 0)), 2) AS refunds,
  ROUND(SUM(d.gmv - COALESCE(r.refund_gmv, 0)), 2) AS net_gmv,
  RANK() OVER (ORDER BY SUM(d.gmv - COALESCE(r.refund_gmv, 0)) DESC) AS city_rank
FROM clean_delivered d
LEFT JOIN clean_refunds r ON r.parent_order_id = d.order_id
WHERE d.created_at_ist >= TIMESTAMP '2026-09-28 00:00:00+05:30'
GROUP BY d.city_clean
ORDER BY net_gmv DESC;
```

### Q3 — Share of night orders since launch (%) → `16.89%`
```sql
SELECT
  COUNT(*) FILTER (WHERE EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3) AS night_orders,
  COUNT(*) AS total_orders,
  ROUND(100.0 * COUNT(*) FILTER (WHERE EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3)
        / COUNT(*), 2) AS night_share_pct
FROM clean_delivered
WHERE created_at_ist >= TIMESTAMP '2026-09-28 00:00:00+05:30';
```

### Q4 — Average order value (night vs day) → `₹475.08` vs `₹575.30`
```sql
SELECT
  CASE WHEN EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3 THEN 'Night' ELSE 'Day' END AS period,
  ROUND(AVG(gmv), 2) AS avg_order_value_inr
FROM clean_delivered
WHERE created_at_ist >= TIMESTAMP '2026-09-28 00:00:00+05:30'
GROUP BY 1;
```

### Q5 — On-time % (night vs day) → `80.31%` vs `66.58%`
```sql
SELECT
  CASE WHEN EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3 THEN 'Night' ELSE 'Day' END AS period,
  ROUND(100.0 * AVG(CASE WHEN delivered_minutes <= promised_minutes THEN 1 ELSE 0 END), 2) AS on_time_pct
FROM clean_delivered
WHERE created_at_ist >= TIMESTAMP '2026-09-28 00:00:00+05:30'
GROUP BY 1;
```

### Q6 — Contribution margin / order (night vs day) → `-₹21.52` vs `+₹97.17`
```sql
WITH night_fixed AS (
  SELECT COUNT(*) * 56 * 2300.0 AS total_store_cost
  FROM stores WHERE night_enabled = TRUE
),
order_pnl AS (
  SELECT
    d.order_id,
    CASE WHEN EXTRACT(HOUR FROM d.created_at_ist) BETWEEN 0 AND 3 THEN 'Night' ELSE 'Day' END AS period,
    0.22 * (d.gmv - d.discount) + d.delivery_fee AS net_rev,
    c.rider_cost_per_order AS rider_cost,
    7.0 AS packaging_cost
  FROM clean_delivered d
  JOIN cost_rider_by_hour c ON c.hour = EXTRACT(HOUR FROM d.created_at_ist)
  WHERE d.created_at_ist >= TIMESTAMP '2026-09-28 00:00:00+05:30'
)
SELECT
  period,
  ROUND((SUM(net_rev - rider_cost - packaging_cost)
    - CASE WHEN period = 'Night' THEN (SELECT total_store_cost FROM night_fixed) ELSE 0 END)
    / COUNT(*), 2) AS cm_per_order_inr
FROM order_pnl
GROUP BY period;
```

### Q7 — Worst city for night CM / order → `Hyderabad (-₹52.14/order)`
```sql
SELECT
  d.city_clean,
  COUNT(*) AS night_orders,
  ROUND((SUM(0.22 * (d.gmv - d.discount) + d.delivery_fee - c.rider_cost_per_order - 7.0)
         - (4 * 56 * 2300.0)) / COUNT(*), 2) AS cm_per_night_order
FROM clean_delivered d
JOIN cost_rider_by_hour c ON c.hour = EXTRACT(HOUR FROM d.created_at_ist)
WHERE d.created_at_ist >= TIMESTAMP '2026-09-28 00:00:00+05:30'
  AND EXTRACT(HOUR FROM d.created_at_ist) BETWEEN 0 AND 3
GROUP BY d.city_clean
ORDER BY cm_per_night_order ASC
LIMIT 1;
```

### Q8 — Night repeat rate (2+ orders) → `85.72%`
```sql
WITH user_night_orders AS (
  SELECT customer_id, COUNT(*) AS n_orders
  FROM clean_delivered
  WHERE created_at_ist >= TIMESTAMP '2026-09-28 00:00:00+05:30'
    AND EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3
  GROUP BY customer_id
)
SELECT
  ROUND(100.0 * COUNT(*) FILTER (WHERE n_orders >= 2) / COUNT(*), 2) AS night_repeat_rate_pct
FROM user_night_orders;
```

### Q9 — Refund rate (night vs day, parent-linked) → `2.72%` vs `1.81%`
```sql
SELECT
  CASE WHEN EXTRACT(HOUR FROM d.created_at_ist) BETWEEN 0 AND 3 THEN 'Night' ELSE 'Day' END AS period,
  ROUND(100.0 * SUM(COALESCE(r.refund_gmv, 0)) / SUM(d.gmv), 2) AS refund_rate_pct
FROM clean_delivered d
LEFT JOIN clean_refunds r ON r.parent_order_id = d.order_id
WHERE d.created_at_ist >= TIMESTAMP '2026-09-28 00:00:00+05:30'
GROUP BY 1;
```

### Q10 — Duplicate order rows removed → `3,702`
```sql
SELECT
  COUNT(*) AS raw_rows,
  COUNT(DISTINCT order_id) AS unique_order_ids,
  COUNT(*) - COUNT(DISTINCT order_id) AS duplicates_removed
FROM orders;
```

### Q11 — Raw rows stamped in UTC → `102,224`
```sql
SELECT COUNT(*) AS utc_raw_rows
FROM orders
WHERE source_system = 'legacy_pos'
  AND created_at LIKE '%Z';
```

### Q12 — Experiment night orders / assigned user → `0.7467 vs 0.6501 (+14.85%)`
```sql
WITH user_night AS (
  SELECT
    ea.customer_id,
    ea.experiment_group,
    COUNT(d.order_id) AS night_orders
  FROM experiment_assignment ea
  LEFT JOIN clean_delivered d
    ON d.customer_id = ea.customer_id
   AND d.created_at_ist >= TIMESTAMP '2026-09-28 00:00:00+05:30'
   AND EXTRACT(HOUR FROM d.created_at_ist) BETWEEN 0 AND 3
  GROUP BY 1, 2
),
agg AS (
  SELECT experiment_group, AVG(night_orders::float) AS orders_per_user
  FROM user_night GROUP BY 1
)
SELECT
  MAX(CASE WHEN experiment_group='free_delivery' THEN orders_per_user END) AS fd_opu,
  MAX(CASE WHEN experiment_group='control' THEN orders_per_user END) AS ct_opu,
  ROUND(100.0 * (
    MAX(CASE WHEN experiment_group='free_delivery' THEN orders_per_user END)
    / MAX(CASE WHEN experiment_group='control' THEN orders_per_user END) - 1
  ), 2) AS lift_pct
FROM agg;
```

<div style="page-break-before: always;"></div>

---

# Zippto Night Owl — Data Quality Audit Report

**Source dataset:** `zippto_night_owl_v1.1` (`orders.csv` with 340,249 raw rows across Aug 3 – Nov 22, 2026 IST).

---

## 1. Row Reconciliation Funnel

| Pipeline Stage | Rows Remaining | Delta | % of Raw |
| :--- | ---: | ---: | ---: |
| Raw rows (`orders.csv`) | 340,249 | — | 100.00% |
| After deduplication (unique `order_id`) | 336,547 | -3,702 | 98.91% |
| After removing test orders (`is_test = True`) | 335,647 | -900 | 98.65% |
| After separating `REFUNDED` rows (joined to parent) | 325,642 | -10,005 | 95.71% |
| **Clean `DELIVERED` orders (Q1 answer)** | **316,981** | **-8,661** | **93.16%** |

---

## 2. Six Real-World Data Issues Diagnosed & Fixed

| Issue | Severity | Raw Affected | Diagnosis & Fix |
| :--- | :---: | ---: | :--- |
| **Mixed UTC & IST timestamps (`legacy_pos`)** | Critical | 102,224 | 30.04% of raw rows end in `Z` (UTC). Without `+05:30` conversion, **8,769 true night orders (29.88%)** get misclassified as day/evening and **3,302 day orders** get tagged as night. *Fix:* Parse `legacy_pos` as UTC → IST; parse `app` directly as IST. |
| **Refunds as separate negative rows (`-R`)** | Critical | 10,128 | 10,005 unique `REFUNDED` rows carry negative GMV and later timestamps. **4,303 cross the night/day boundary** and **33 cross the launch boundary**. *Fix:* Strip `-R` suffix and `LEFT JOIN` onto parent `order_id`. |
| **Duplicate order rows (exact & cross-format)** | High | 3,702 | 1,133 exact clones + 2,569 cross-system/spelling duplicates sharing `order_id` (3,477 DELIVERED, 123 REFUNDED, 102 CANCELLED; 17 test duplicates). *Fix:* Deduplicate on `order_id` after normalization, preferring `app`. |
| **Inconsistent city spellings & whitespace** | Medium | 102,359 | 13 raw variants across 4 canonical cities. *Fix:* `TRIM + LOWER` map verified with 0 mismatches against `stores.csv`. |
| **Internal QA test orders (`is_test = True`)** | Medium | 917 | 900 unique orders (870 DELIVERED, 30 CANCELLED) from `customer_id = 'C_TEST_QA'` with `₹1.00` dummy GMV. *Fix:* Exclude `is_test = True`. |
| **Cancelled orders excluded from delivered KPIs** | Low | 8,793 | 8,661 unique non-test `CANCELLED` rows (no rider delivery, NULL `delivered_minutes`). *Fix:* Filter `status = 'DELIVERED'` for all 12 delivered KPIs. |

---

## 3. High-Impact Trap Verification

### UTC vs IST Conversion Impact (Post-Launch)
- Total UTC raw rows (`legacy_pos`): **`102,224`** (`30.04%`)
- UTC delivered post-launch: **`51,866`**
- True night UTC delivered orders misclassified as day without conversion: **`8,769`** (`29.88%` of 29,343 night orders)
- True day UTC delivered orders falsely tagged as night without conversion: **`3,302`**

### Refund Boundary Attribution Trap (Q9)
| Attribution Method | Night Refund Rate | Day Refund Rate |
| :--- | :---: | :---: |
| **Parent-linked (`order_id`) — Correct** | **2.72%** | **1.81%** |
| Refund row's own timestamp — Wrong (`+0.99 pp` bias) | 3.71% | 1.66% |

---

## 4. City Spelling Normalization Map (13 Raw → 4 Canonical)

| Raw Value | Canonical City | Raw Row Count |
| :--- | :--- | ---: |
| `Bengaluru` | Bengaluru | 80,300 |
| `bengaluru ` (trailing space) | Bengaluru | 11,624 |
| `Bangalore` | Bengaluru | 11,578 |
| `BLR` | Bengaluru | 11,501 |
| `Mumbai` | Mumbai | 72,839 |
| `Bombay` | Mumbai | 15,687 |
| `mumbai` | Mumbai | 15,577 |
| `Gurugram` | Gurugram | 42,640 |
| `Gurgaon` | Gurugram | 9,228 |
| `gurugram` | Gurugram | 9,088 |
| `Hyderabad` | Hyderabad | 42,111 |
| `hyderabad ` (trailing space) | Hyderabad | 9,041 |
| `Hyd` | Hyderabad | 9,035 |

Cross-validation against `stores.csv` after mapping: **0 mismatches**.
