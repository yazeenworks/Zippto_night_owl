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
