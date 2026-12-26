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
