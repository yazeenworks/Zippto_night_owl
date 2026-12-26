-- Zippto Night Owl: Verified SQL Queries (Q1-Q12)

-- Q1: How many delivered orders are there after cleaning (all 16 weeks)?
-- Answer: 316,981
WITH clean_orders AS (
  SELECT DISTINCT ON (order_id) *
  FROM orders
  WHERE is_test = FALSE
  ORDER BY order_id, (source_system = 'app') DESC
)
SELECT COUNT(*) AS delivered_orders
FROM clean_orders
WHERE status = 'DELIVERED';

-- Q2: What is the net GMV (GMV minus refunds) by city since launch? Rank the cities.
-- Answer: 1. Bengaluru ₹3.21 Cr · 2. Mumbai ₹2.92 Cr · 3. Gurugram ₹1.70 Cr · 4. Hyderabad ₹1.68 Cr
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

-- Q3: What share of orders since launch are night orders (%)?
-- Answer: 16.89%
SELECT
  COUNT(*) FILTER (WHERE EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3) AS night_orders,
  COUNT(*) AS total_orders,
  ROUND(100.0 * COUNT(*) FILTER (WHERE EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3)
        / COUNT(*), 2) AS night_share_pct
FROM clean_delivered
WHERE created_at_ist >= TIMESTAMP '2026-09-28 00:00:00+05:30';

-- Q4: What is the average order value (GMV) of night orders and of day orders since launch?
-- Answer: Night ₹475.08 · Day ₹575.30
SELECT
  CASE WHEN EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3 THEN 'Night' ELSE 'Day' END AS period,
  ROUND(AVG(gmv), 2) AS avg_order_value_inr
FROM clean_delivered
WHERE created_at_ist >= TIMESTAMP '2026-09-28 00:00:00+05:30'
GROUP BY 1;

-- Q5: What is the on-time % (delivered within the promised minutes) for night and for day orders since launch?
-- Answer: Night 80.31% · Day 66.58%
SELECT
  CASE WHEN EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3 THEN 'Night' ELSE 'Day' END AS period,
  ROUND(100.0 * AVG(CASE WHEN delivered_minutes <= promised_minutes THEN 1 ELSE 0 END), 2) AS on_time_pct
FROM clean_delivered
WHERE created_at_ist >= TIMESTAMP '2026-09-28 00:00:00+05:30'
GROUP BY 1;

-- Q6: What is the contribution margin per order for night and for day orders since launch?
-- Answer: Night -₹21.52 · Day +₹97.17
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

-- Q7: Which city has the most negative contribution margin per night order?
-- Answer: Hyderabad (-₹52.14/order)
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

-- Q8: What is the night repeat rate: of customers with ≥1 night order since launch, what % placed 2 or more?
-- Answer: 85.72%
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

-- Q9: What is the refund rate (refunded GMV as % of GMV) for night and for day orders since launch?
-- Answer: Night 2.72% · Day 1.81%
SELECT
  CASE WHEN EXTRACT(HOUR FROM d.created_at_ist) BETWEEN 0 AND 3 THEN 'Night' ELSE 'Day' END AS period,
  ROUND(100.0 * SUM(COALESCE(r.refund_gmv, 0)) / SUM(d.gmv), 2) AS refund_rate_pct
FROM clean_delivered d
LEFT JOIN clean_refunds r ON r.parent_order_id = d.order_id
WHERE d.created_at_ist >= TIMESTAMP '2026-09-28 00:00:00+05:30'
GROUP BY 1;

-- Q10: How many duplicate order rows did you remove?
-- Answer: 3,702
SELECT
  COUNT(*) AS raw_rows,
  COUNT(DISTINCT order_id) AS unique_order_ids,
  COUNT(*) - COUNT(DISTINCT order_id) AS duplicates_removed
FROM orders;

-- Q11: How many raw rows have timestamps stamped in UTC?
-- Answer: 102,224
SELECT COUNT(*) AS utc_raw_rows
FROM orders
WHERE source_system = 'legacy_pos'
  AND created_at LIKE '%Z';

-- Q12: Experiment: night orders per assigned user in free-delivery vs control since launch, and % lift?
-- Answer: Free 0.7467 vs Control 0.6501 (+14.85% lift)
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
