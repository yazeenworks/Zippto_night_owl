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
