"""Zippto Night Owl Analytics — Streamlit Live Dashboard.

Deploy on Streamlit Community Cloud by selecting `streamlit_app.py` as the main file.
Reads verified analytics directly from `data/analytics.json`, `sql/zippto_queries.sql`,
and `reports/*.md`. All views work with zero API keys; setting `GEMINI_API_KEY` in
Streamlit Secrets enables the live Ask-the-Data chat on the final tab.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

import pandas as pd
import plotly.graph_objects as go
import streamlit as st

ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "data" / "analytics.json"
SQL_PATH = ROOT / "sql" / "zippto_queries.sql"
REPORTS_DIR = ROOT / "reports"

CITIES = ["All", "Bengaluru", "Mumbai", "Gurugram", "Hyderabad"]
BANDS = ["All", "Night (00-04)", "Day (06-22)", "Late Evening (22-24)"]
GROUPS = {
    "All": "All Users",
    "free_delivery": "Free Delivery",
    "control": "Control (₹25)",
}

st.set_page_config(
    page_title="Zippto Night Owl Analytics",
    page_icon="🦉",
    layout="wide",
    initial_sidebar_state="expanded",
)


@st.cache_data(show_spinner=False)
def load_analytics() -> dict[str, Any]:
    with DATA_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)


@st.cache_data(show_spinner=False)
def load_text(path: Path) -> str:
    return path.read_text(encoding="utf-8") if path.exists() else ""


def fmt_inr(val: float, decimals: int = 0) -> str:
    sign = "-" if val < 0 else ""
    return f"{sign}₹{abs(val):,.{decimals}f}"


def fmt_signed_inr(val: float, decimals: int = 2) -> str:
    sign = "+" if val > 0 else "-" if val < 0 else ""
    return f"{sign}₹{abs(val):,.{decimals}f}"


def fmt_compact_inr(val: float) -> str:
    sign = "-" if val < 0 else ""
    abs_val = abs(val)
    if abs_val >= 1e7:
        return f"{sign}₹{abs_val / 1e7:.2f} Cr"
    if abs_val >= 1e5:
        return f"{sign}₹{abs_val / 1e5:.2f} L"
    if abs_val >= 1e3:
        return f"{sign}₹{abs_val / 1e3:.1f}K"
    return f"{sign}₹{abs_val:.0f}"


def fmt_pval(p: float) -> str:
    return "< 0.0001" if p < 0.0001 else f"{p:.4f}"


def get_gemini_key() -> str | None:
    try:
        secret = st.secrets.get("GEMINI_API_KEY")
        if secret:
            return str(secret)
    except Exception:
        pass
    return os.environ.get("GEMINI_API_KEY")


def render_overview(data: dict[str, Any]) -> None:
    cube = data["cube"]
    weekly_meta = {w["week"]: w["date_label"] for w in data["unit_economics"]["weekly_overview"]}

    st.caption("Executive Overview · 16 weeks (Aug 3 – Nov 22, 2026 IST) · Night launch Sep 28 (Week 9)")
    st.title("Late-night delivery loses ₹21.52/order — fixable by ending free delivery and cutting 4 dark stores")
    st.write(
        "Before fixed store overhead, night orders earn **+₹48.71/order**. "
        "The ₹25 fee waiver destroyed unit economics without lifting conversion (p = 0.377), "
        "and its volume lift decayed from **+36.57%** in Week 9 to **-0.03%** by Week 16."
    )

    f1, f2, f3, f4 = st.columns([1.2, 1.3, 1.3, 1.4])
    with f1:
        city = st.selectbox("City", CITIES, format_func=lambda c: "All 4 Cities" if c == "All" else c)
    with f2:
        band = st.selectbox("Hour Band", BANDS, format_func=lambda b: "All Hours (24h)" if b == "All" else b)
    with f3:
        week_options: list[str] = ["post", "all"] + [str(w) for w in range(1, 17)]
        week_mode = st.selectbox(
            "Week Window",
            week_options,
            format_func=lambda v: (
                "Since Launch (W9–W16)"
                if v == "post"
                else "All 16 Weeks (W1–W16)"
                if v == "all"
                else f"W{v} ({weekly_meta.get(int(v), '')})"
            ),
        )
    with f4:
        group = st.selectbox("Experiment Group", list(GROUPS.keys()), format_func=lambda g: GROUPS[g])

    def in_week(wk: int) -> bool:
        if week_mode == "post":
            return wk >= 9
        if week_mode == "all":
            return True
        return wk == int(week_mode)

    filtered = [
        r for r in cube
        if (city == "All" or r["c"] == city)
        and (band == "All" or r["b"] == band)
        and (group == "All" or r["e"] == group)
        and in_week(r["w"])
    ]

    orders = sum(r["n"] for r in filtered)
    gmv = sum(r["gmv"] for r in filtered)
    ref = sum(r["ref"] for r in filtered)
    nr = sum(r["nr"] for r in filtered)
    rc = sum(r["rc"] for r in filtered)
    pkg = sum(r["pkg"] for r in filtered)
    ot = sum(r["ot"] for r in filtered)
    u_sum = sum(r["u"] for r in filtered)
    rep_sum = sum(r["rep"] for r in filtered)

    includes_night = band in ("All", "Night (00-04)")
    active_post_weeks = 8 if week_mode in ("post", "all") else (1 if int(week_mode) >= 9 else 0)
    fixed_cost = 0.0
    if includes_night and active_post_weeks > 0:
        store_count = 16 if city == "All" else 4
        base_fixed = store_count * active_post_weeks * 7 * 2300.0
        if group == "All":
            fixed_cost = base_fixed
        else:
            night_total_all = sum(
                r["n"] for r in cube
                if r["b"] == "Night (00-04)" and (city == "All" or r["c"] == city) and in_week(r["w"])
            )
            night_grp = sum(r["n"] for r in filtered if r["b"] == "Night (00-04)")
            fixed_cost = base_fixed * (night_grp / night_total_all) if night_total_all > 0 else 0.0

    total_cm = nr - rc - pkg - fixed_cost
    repeat_rate = (100.0 * rep_sum / u_sum) if u_sum > 0 else 0.0
    if week_mode == "post" and group == "All":
        if band == "Night (00-04)":
            repeat_rate = data["city_repeat"].get(f"{city}|Night", repeat_rate)
        elif band == "All":
            repeat_rate = data["city_repeat"].get(f"{city}|All", repeat_rate)

    m1, m2, m3, m4, m5, m6 = st.columns(6)
    m1.metric("Delivered Orders", f"{orders:,}")
    m2.metric("Net GMV", fmt_compact_inr(gmv - ref), f"Refunds {(100 * ref / gmv) if gmv else 0:.2f}%")
    m3.metric("Avg Order Value", fmt_inr(gmv / orders if orders else 0, 2))
    m4.metric("Margin / Order", fmt_signed_inr(total_cm / orders if orders else 0, 2), fmt_compact_inr(total_cm))
    m5.metric("Repeat Rate", f"{repeat_rate:.2f}%")
    m6.metric("On-Time Delivery", f"{(100 * ot / orders) if orders else 0:.2f}%")

    c1, c2 = st.columns([1.35, 1])
    with c1:
        weeks = list(range(1, 17)) if week_mode == "all" else list(range(9, 17))
        wk_rows = []
        for wk in weeks:
            cells = [
                r for r in cube
                if r["w"] == wk and (city == "All" or r["c"] == city) and (group == "All" or r["e"] == group)
            ]
            night_n = sum(r["n"] for r in cells if r["b"] == "Night (00-04)")
            day_n = sum(r["n"] for r in cells if r["b"] != "Night (00-04)")
            act = cells if band == "All" else [r for r in cells if r["b"] == band]
            n_act = sum(r["n"] for r in act)
            vm = sum(r["nr"] - r["rc"] - r["pkg"] for r in act)
            wk_fixed = 0.0
            if (band in ("All", "Night (00-04)")) and wk >= 9:
                base_wk_fixed = (16 if city == "All" else 4) * 7 * 2300.0
                if group == "All":
                    wk_fixed = base_wk_fixed
                else:
                    all_n = sum(
                        r["n"] for r in cube
                        if r["w"] == wk and r["b"] == "Night (00-04)" and (city == "All" or r["c"] == city)
                    )
                    wk_fixed = base_wk_fixed * (night_n / all_n) if all_n > 0 else 0.0
            wk_rows.append({
                "Week": f"W{wk}",
                "Day Orders": day_n,
                "Night Orders": night_n,
                "CM / Order": round((vm - wk_fixed) / n_act, 2) if n_act else 0.0,
            })
        wk_df = pd.DataFrame(wk_rows)
        fig = go.Figure()
        fig.add_bar(x=wk_df["Week"], y=wk_df["Day Orders"], name="Day Orders", marker_color="#cbd5e1")
        fig.add_bar(x=wk_df["Week"], y=wk_df["Night Orders"], name="Night Orders", marker_color="#2563eb")
        fig.add_trace(
            go.Scatter(
                x=wk_df["Week"],
                y=wk_df["CM / Order"],
                name="CM / Order (₹)",
                yaxis="y2",
                mode="lines+markers",
                line=dict(color="#0f172a", width=2.5),
            )
        )
        fig.update_layout(
            title="Weekly Order Volume & Contribution Margin / Order",
            barmode="stack",
            height=360,
            yaxis=dict(title="Orders"),
            yaxis2=dict(title="CM / Order (₹)", overlaying="y", side="right", showgrid=False),
            legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="right", x=1),
            margin=dict(l=10, r=10, t=55, b=10),
        )
        st.plotly_chart(fig, use_container_width=True)

    with c2:
        city_rows = []
        for ct in ["Bengaluru", "Mumbai", "Gurugram", "Hyderabad"]:
            cells = [
                r for r in cube
                if r["c"] == ct
                and (band == "All" or r["b"] == band)
                and (group == "All" or r["e"] == group)
                and in_week(r["w"])
            ]
            n = sum(r["n"] for r in cells)
            vm = sum(r["nr"] - r["rc"] - r["pkg"] for r in cells)
            ct_fixed = 0.0
            if includes_night and active_post_weeks > 0:
                base_ct = 4 * active_post_weeks * 7 * 2300.0
                if group == "All":
                    ct_fixed = base_ct
                else:
                    all_n = sum(
                        r["n"] for r in cube
                        if r["c"] == ct and r["b"] == "Night (00-04)" and in_week(r["w"])
                    )
                    gn = sum(r["n"] for r in cells if r["b"] == "Night (00-04)")
                    ct_fixed = base_ct * (gn / all_n) if all_n > 0 else 0.0
            cm_ord = round((vm - ct_fixed) / n, 2) if n else 0.0
            city_rows.append({"City": ct, "CM / Order": cm_ord})
        city_df = pd.DataFrame(city_rows)
        fig2 = go.Figure(
            go.Bar(
                x=city_df["CM / Order"],
                y=city_df["City"],
                orientation="h",
                marker_color=["#dc2626" if v < 0 else "#059669" for v in city_df["CM / Order"]],
                text=[fmt_signed_inr(v, 2) for v in city_df["CM / Order"]],
                textposition="outside",
            )
        )
        fig2.update_layout(
            title="Contribution Margin / Order by City",
            height=360,
            xaxis=dict(title="CM / Order (₹)", zeroline=True, zerolinecolor="#64748b"),
            yaxis=dict(autorange="reversed"),
            margin=dict(l=10, r=30, t=55, b=10),
        )
        st.plotly_chart(fig2, use_container_width=True)

    st.subheader("Store-Level Drill-Down (Since Launch)")
    period_filter = "Day" if band in ("Day (06-22)", "Late Evening (22-24)") else "Night"
    stores = [
        s for s in data["store_drilldown"]
        if (city == "All" or s["city"] == city) and s["period"] == period_filter
    ]
    st.dataframe(
        pd.DataFrame(stores)[
            ["store_id", "city", "period", "orders", "orders_per_night", "aov", "var_margin_per_order", "fixed_cost", "cm_per_order", "cm_total", "on_time_pct", "refund_pct"]
        ].sort_values("cm_per_order"),
        use_container_width=True,
        hide_index=True,
    )


def render_unit_economics(data: dict[str, Any]) -> None:
    st.caption("Unit Economics & Cost Structure · 22% × (GMV − Discount) + Fee − Rider − ₹7 Pkg − Night Store Cost")
    st.title("Night orders are variable-positive (+₹48.71) but fixed-negative (-₹21.52)")

    night_band = next(b for b in data["unit_economics"]["by_hour_band"] if b["hour_band"] == "Night (00-04)")
    goods_margin = round(0.22 * (night_band["aov"] - night_band["disc_per_order"]), 2)

    c1, c2 = st.columns(2)
    with c1:
        wf = go.Figure(
            go.Waterfall(
                orientation="v",
                measure=["relative", "relative", "total", "relative", "relative", "total", "relative", "total"],
                x=["22% Goods Margin", "Delivery Fee", "Net Revenue", "Rider Cost", "Packaging", "Var. Margin", "Store Fixed", "Final CM"],
                y=[goods_margin, night_band["fee_per_order"], 0, -night_band["rider_per_order"], -night_band["pkg_per_order"], 0, -night_band["store_cost_per_order"], 0],
                text=[
                    fmt_signed_inr(goods_margin),
                    fmt_signed_inr(night_band["fee_per_order"]),
                    fmt_inr(night_band["net_rev_per_order"], 2),
                    fmt_signed_inr(-night_band["rider_per_order"]),
                    fmt_signed_inr(-night_band["pkg_per_order"]),
                    fmt_signed_inr(night_band["var_margin_per_order"]),
                    fmt_signed_inr(-night_band["store_cost_per_order"]),
                    fmt_signed_inr(night_band["cm_per_order"]),
                ],
                textposition="outside",
                increasing=dict(marker=dict(color="#059669")),
                decreasing=dict(marker=dict(color="#dc2626")),
                totals=dict(marker=dict(color="#1e293b")),
            )
        )
        wf.update_layout(title="Night Order Margin Waterfall (₹ / Order)", height=360, margin=dict(l=10, r=10, t=55, b=20))
        st.plotly_chart(wf, use_container_width=True)

    with c2:
        by_hr = pd.DataFrame(data["unit_economics"]["by_hour"])
        hr_fig = go.Figure(
            go.Bar(
                x=by_hr["label"],
                y=by_hr["cm_per_order"],
                marker_color=["#dc2626" if v < 0 else "#d97706" if h >= 22 else "#059669" for h, v in zip(by_hr["hour"], by_hr["cm_per_order"])],
            )
        )
        hr_fig.update_layout(title="Contribution Margin / Order by Hour (IST)", height=360, yaxis=dict(title="CM / Order (₹)"), margin=dict(l=10, r=10, t=55, b=20))
        st.plotly_chart(hr_fig, use_container_width=True)

    t1, t2 = st.columns([1, 1.35])
    with t1:
        st.subheader("Summary by Hour Band")
        st.dataframe(pd.DataFrame(data["unit_economics"]["by_hour_band"])[["hour_band", "orders", "aov", "var_margin_per_order", "cm_per_order", "on_time_pct", "refund_pct"]], use_container_width=True, hide_index=True)
    with t2:
        st.subheader("Night Unit Economics by City (4 Night Stores Each)")
        st.dataframe(pd.DataFrame(data["unit_economics"]["by_city_night"])[["city", "orders", "orders_per_store_night", "breakeven_orders_per_store_night", "store_cost_per_order", "cm_per_order", "cm_total"]], use_container_width=True, hide_index=True)

    st.divider()
    st.subheader("Night Owl Turnaround Scenario Simulator (8-Week Projection)")
    s1, s2, s3 = st.columns(3)
    with s1:
        sim_fee = st.slider("Night Delivery Fee (₹)", 0, 35, 25, step=5)
    with s2:
        gur_stores = st.slider("Gurugram Night Stores", 1, 4, 2)
    with s3:
        hyd_stores = st.slider("Hyderabad Night Stores", 1, 4, 2)

    ct_opu = data["experiment"]["metrics"]["night_orders_per_user"]["control_mean"]
    base_orders = ct_opu * 42000
    adj_orders = base_orders * (1 + 0.037 * ((25 - sim_fee) / 25))
    vm_per_order = (data["experiment"]["metrics"]["night_var_margin_per_order"]["control_mean"] - 25.0) + sim_fee
    total_stores = 4 + 4 + gur_stores + hyd_stores
    total_fixed = total_stores * 56 * 2300.0
    total_cm = adj_orders * vm_per_order - total_fixed
    annualized_cm = (total_cm / 8) * 52

    r1, r2, r3, r4 = st.columns(4)
    r1.metric("Projected 8-Wk Night CM", fmt_compact_inr(total_cm), "vs -₹6.32 L actual")
    r2.metric("Margin / Order", fmt_signed_inr(total_cm / adj_orders, 2), f"VM {fmt_signed_inr(vm_per_order, 2)}")
    r3.metric("Active Night Stores", f"{total_stores} / 16", f"{adj_orders / (total_stores * 56):.1f} vs {2300 / vm_per_order:.1f} BE/SN")
    r4.metric("Annualized Run-Rate", fmt_compact_inr(annualized_cm), f"{int(round(adj_orders)):,} ord / 8 wks")


def render_experiment(data: dict[str, Any]) -> None:
    r = data["experiment"]["randomization"]
    m = data["experiment"]["metrics"]
    nw = pd.DataFrame(data["experiment"]["novelty_weeks"])

    st.caption("A/B Experiment Readout · Free Delivery (₹0) vs Control (₹25) · N = 42,000 Users · Weeks 9–16")
    st.title("+14.85% order lift was a fading novelty effect — and destroyed ₹12.48/user in night margin")

    d1, d2, d3, d4 = st.columns(4)
    d1.metric("SRM Check", f"PASS (p={r['srm_p_value']:.3f})", f"{r['free_delivery_users']:,} FD vs {r['control_users']:,} CT")
    d2.metric("City Balance", f"PASS (p={r['city_p_value']:.3f})", "49.5%–50.5% FD across cities")
    d3.metric("Pre-Launch Orders A/A", f"PASS (p={r['pre_launch_orders_aa']['p_value']:.3f})")
    d4.metric("Pre-Launch GMV A/A", f"PASS (p={r['pre_launch_gmv_aa']['p_value']:.3f})")

    c1, c2 = st.columns([1.25, 1])
    with c1:
        bar = go.Figure(
            go.Bar(
                x=nw["label"],
                y=nw["lift_pct"],
                marker_color=["#2563eb" if p < 0.05 else "#94a3b8" for p in nw["p_value"]],
                text=[f"{v:+.1f}%" for v in nw["lift_pct"]],
                textposition="outside",
            )
        )
        bar.update_layout(title="Novelty Decay: Weekly % Lift in Night Orders / User", height=350, yaxis=dict(title="Lift %", zeroline=True), margin=dict(l=10, r=10, t=55, b=20))
        st.plotly_chart(bar, use_container_width=True)
    with c2:
        line = go.Figure()
        line.add_trace(go.Scatter(x=nw["label"], y=nw["fd_opu"], name="Free Delivery", mode="lines+markers", line=dict(color="#2563eb", width=2.5)))
        line.add_trace(go.Scatter(x=nw["label"], y=nw["ct_opu"], name="Control (₹25)", mode="lines+markers", line=dict(color="#0f172a", width=2, dash="dash")))
        line.update_layout(title="Free Delivery vs Control: Orders / User by Week", height=350, yaxis=dict(title="Orders / User"), margin=dict(l=10, r=10, t=55, b=20))
        st.plotly_chart(line, use_container_width=True)

    st.subheader("Welch Two-Sample t-Test Summary (95% CI)")
    rows = [
        ("Night conversion (% ≥1 order)", f"{m['night_conversion']['treatment_mean']*100:.2f}%", f"{m['night_conversion']['control_mean']*100:.2f}%", f"{m['night_conversion']['lift_pct']:+.2f}%", fmt_pval(m["night_conversion"]["p_value"]), "Not significant"),
        ("Night orders / assigned user (Q12)", f"{m['night_orders_per_user']['treatment_mean']:.4f}", f"{m['night_orders_per_user']['control_mean']:.4f}", f"{m['night_orders_per_user']['lift_pct']:+.2f}%", fmt_pval(m["night_orders_per_user"]["p_value"]), "Faded to -0.03% by W16"),
        ("Night orders / night buyer", f"{m['night_orders_per_buyer']['treatment_mean']:.3f}", f"{m['night_orders_per_buyer']['control_mean']:.3f}", f"{m['night_orders_per_buyer']['lift_pct']:+.2f}%", fmt_pval(m["night_orders_per_buyer"]["p_value"]), "Higher frequency"),
        ("Night AOV (GMV / order)", fmt_inr(m["night_aov"]["treatment_mean"], 2), fmt_inr(m["night_aov"]["control_mean"], 2), f"{m['night_aov']['lift_pct']:+.2f}%", fmt_pval(m["night_aov"]["p_value"]), "No basket change"),
        ("Night var. margin / order", fmt_signed_inr(m["night_var_margin_per_order"]["treatment_mean"]), fmt_signed_inr(m["night_var_margin_per_order"]["control_mean"]), f"{m['night_var_margin_per_order']['lift_pct']:+.2f}%", fmt_pval(m["night_var_margin_per_order"]["p_value"]), "₹25 fee waived"),
        ("Night var. margin / user", fmt_signed_inr(m["night_var_margin_per_user"]["treatment_mean"]), fmt_signed_inr(m["night_var_margin_per_user"]["control_mean"]), f"{m['night_var_margin_per_user']['lift_pct']:+.2f}%", fmt_pval(m["night_var_margin_per_user"]["p_value"]), "Destroys margin"),
        ("Day orders / user (spillover)", f"{m['day_orders_per_user']['treatment_mean']:.4f}", f"{m['day_orders_per_user']['control_mean']:.4f}", f"{m['day_orders_per_user']['lift_pct']:+.2f}%", fmt_pval(m["day_orders_per_user"]["p_value"]), "No halo effect"),
        ("Total var. margin / user", fmt_signed_inr(m["total_var_margin_per_user"]["treatment_mean"]), fmt_signed_inr(m["total_var_margin_per_user"]["control_mean"]), f"{m['total_var_margin_per_user']['lift_pct']:+.2f}%", fmt_pval(m["total_var_margin_per_user"]["p_value"]), "Net negative"),
    ]
    st.dataframe(pd.DataFrame(rows, columns=["Metric", "Free Delivery", "Control (₹25)", "Lift %", "p-value", "Interpretation"]), use_container_width=True, hide_index=True)

    st.subheader("Experiment Effect by City")
    st.dataframe(pd.DataFrame(data["experiment"]["by_city"]), use_container_width=True, hide_index=True)


def render_questions(data: dict[str, Any]) -> None:
    st.title("The 12 Business Questions & Verified SQL Queries")
    dl1, dl2, _ = st.columns([1, 1, 3])
    sql_text = load_text(SQL_PATH)
    answers_md = load_text(REPORTS_DIR / "ANSWERS.md")
    with dl1:
        st.download_button("Download zippto_queries.sql", sql_text, file_name="zippto_queries.sql", mime="text/plain")
    with dl2:
        st.download_button("Download ANSWERS.md", answers_md, file_name="ANSWERS.md", mime="text/markdown")

    q_search = st.text_input("Filter questions by #, keyword, or answer")
    for q in data["questions"]:
        hay = f"{q['id']} {q['question']} {q['answer']}".lower()
        if q_search and q_search.lower() not in hay:
            continue
        with st.expander(f"Q{q['id']:02d} · {q['question']}  —  **{q['answer']}**", expanded=(q["id"] == 6)):
            st.write(q["note"])
            if q.get("ranked_cities"):
                st.dataframe(pd.DataFrame(q["ranked_cities"]), use_container_width=True, hide_index=True)
            st.code(q["sql"], language="sql")


def render_data_quality(data: dict[str, Any]) -> None:
    dq = data["data_quality"]
    st.title("Data Quality Audit: 340,249 Raw Rows → 316,981 Clean Orders")
    audit_md = load_text(REPORTS_DIR / "DATA_QUALITY_AUDIT.md")
    st.download_button("Download DATA_QUALITY_AUDIT.md", audit_md, file_name="DATA_QUALITY_AUDIT.md", mime="text/markdown")

    st.subheader("Row Reconciliation Funnel")
    st.dataframe(pd.DataFrame(dq["funnel"]), use_container_width=True, hide_index=True)

    c1, c2 = st.columns(2)
    with c1:
        st.subheader("UTC vs IST Midnight Trap (legacy_pos)")
        u = dq["utc_impact"]
        u1, u2 = st.columns(2)
        u1.metric("True Night Hidden as Day", f"{u['naive_night_misclassified_as_day']:,}", "29.88% of true night orders")
        u2.metric("True Day Tagged as Night", f"{u['naive_day_misclassified_as_night']:,}", "18:30–22:29Z shift")
        st.caption(f"Total UTC raw rows: {u['utc_raw_rows']:,} (30.04% of raw dataset).")
    with c2:
        st.subheader("Refund Boundary Crossing Trap (Q9)")
        rb = dq["refund_boundary"]
        rf = pd.DataFrame([
            {"Method": "Night (Parent-linked ✓)", "Rate %": rb["night_rate_parent_linked_pct"]},
            {"Method": "Night (Refund timestamp ✗)", "Rate %": rb["night_rate_refund_timestamp_pct"]},
            {"Method": "Day (Parent-linked ✓)", "Rate %": rb["day_rate_parent_linked_pct"]},
            {"Method": "Day (Refund timestamp ✗)", "Rate %": rb["day_rate_refund_timestamp_pct"]},
        ])
        fig = go.Figure(go.Bar(x=rf["Rate %"], y=rf["Method"], orientation="h", marker_color=["#059669", "#dc2626", "#0f172a", "#94a3b8"], text=[f"{v:.2f}%" for v in rf["Rate %"]], textposition="outside"))
        fig.update_layout(height=230, margin=dict(l=10, r=30, t=10, b=10), yaxis=dict(autorange="reversed"))
        st.plotly_chart(fig, use_container_width=True)

    st.subheader("Complete Issue Register (Before & After)")
    st.dataframe(pd.DataFrame(dq["issues"])[["issue", "severity", "raw_affected", "before_count", "after_count", "detail", "fix"]], use_container_width=True, hide_index=True)

    st.subheader("City Spelling Standardization (13 Raw → 4 Canonical)")
    st.dataframe(pd.DataFrame(dq["raw_city_breakdown"]), use_container_width=True, hide_index=True)


def render_cfo_memo() -> None:
    memo_md = load_text(REPORTS_DIR / "CFO_MEMO.md")
    st.download_button("Download CFO_MEMO.md", memo_md, file_name="CFO_MEMO.md", mime="text/markdown")
    st.markdown(memo_md)


def render_bonus(data: dict[str, Any]) -> None:
    halo = data["bonus"]["halo"]
    fc = data["bonus"]["forecast"]
    st.title("Daytime Halo Check, 4-Week Forecast & Ask the Data")

    c1, c2 = st.columns(2)
    with c1:
        st.subheader("Bonus 1: Daytime Halo Effect (DiD)")
        b1, b2, b3 = st.columns(3)
        b1.metric("Night Buyers Δ", f"{halo['night_buyer_post_day_opu'] - halo['night_buyer_pre_day_opu']:+.3f}")
        b2.metric("Non-Buyers Δ", f"{halo['non_buyer_post_day_opu'] - halo['non_buyer_pre_day_opu']:+.3f}")
        b3.metric("DiD Effect", f"{halo['did_test']['diff']:.3f}", f"p={fmt_pval(halo['did_test']['p_value'])}")
        bk = pd.DataFrame(halo["buckets"])
        fig = go.Figure()
        fig.add_bar(x=bk["bucket"], y=bk["pre_day_opu"], name="Pre-launch", marker_color="#cbd5e1")
        fig.add_bar(x=bk["bucket"], y=bk["post_day_opu"], name="Post-launch", marker_color="#2563eb")
        fig.update_layout(barmode="group", height=300, yaxis=dict(range=[3.0, 3.6]), margin=dict(l=10, r=10, t=20, b=20))
        st.plotly_chart(fig, use_container_width=True)

    with c2:
        st.subheader("Bonus 2: 4-Week Night Demand Forecast")
        fc_city = st.selectbox("Forecast Scope", ["Total", "Bengaluru", "Mumbai", "Gurugram", "Hyderabad"])
        src = fc["total"] if fc_city == "Total" else fc["by_city"][fc_city]
        hist_x = [f"W{h['week']}" for h in src["history"]]
        hist_y = [h["orders"] for h in src["history"]]
        pred_x = [hist_x[-1]] + [f"W{f['week']}" for f in src["forecast"]]
        pred_y = [hist_y[-1]] + [f["predicted"] for f in src["forecast"]]
        ci_x = [f"W{f['week']}" for f in src["forecast"]]
        fig2 = go.Figure()
        fig2.add_trace(go.Scatter(x=ci_x + ci_x[::-1], y=[f["ci95_high"] for f in src["forecast"]] + [f["ci95_low"] for f in reversed(src["forecast"])], fill="toself", fillcolor="rgba(37,99,235,0.12)", line=dict(color="rgba(0,0,0,0)"), name="95% Prediction Band"))
        fig2.add_trace(go.Scatter(x=hist_x, y=hist_y, name="Actual", mode="lines+markers", line=dict(color="#0f172a", width=2.5)))
        fig2.add_trace(go.Scatter(x=pred_x, y=pred_y, name="Forecast", mode="lines+markers", line=dict(color="#2563eb", width=2, dash="dash")))
        fig2.update_layout(title=f"Slope: {src['slope_per_week']} ord/wk · R² = {src['r2']}", height=300, margin=dict(l=10, r=10, t=40, b=20))
        st.plotly_chart(fig2, use_container_width=True)

    st.divider()
    st.subheader("Bonus 3: Ask the Data (Grounded Q&A)")
    api_key = get_gemini_key()
    if not api_key:
        st.info(
            "Add `GEMINI_API_KEY` in Streamlit Community Cloud → **Settings → Secrets** (or as an environment variable) "
            "to enable live AI Q&A. All other dashboard views, charts, SQL downloads, and reports work without any API key."
        )
        return

    if "chat_messages" not in st.session_state:
        st.session_state.chat_messages = []

    for msg in st.session_state.chat_messages:
        with st.chat_message(msg["role"]):
            st.write(msg["content"])

    prompt = st.chat_input("Ask about unit economics, novelty decay, SQL logic, or city comparisons...")
    if prompt:
        st.session_state.chat_messages.append({"role": "user", "content": prompt})
        with st.chat_message("user"):
            st.write(prompt)
        with st.chat_message("assistant"):
            try:
                from google import genai

                client = genai.Client(api_key=api_key)
                compact_ctx = {
                    "meta": data["meta"],
                    "headline": data["headline"],
                    "questions": [{k: q[k] for k in ("id", "question", "answer", "note")} for q in data["questions"]],
                    "unit_economics": data["unit_economics"],
                    "experiment": data["experiment"],
                    "bonus": data["bonus"],
                    "data_quality_summary": {
                        "funnel": data["data_quality"]["funnel"],
                        "utc_impact": data["data_quality"]["utc_impact"],
                        "refund_boundary": data["data_quality"]["refund_boundary"],
                    },
                }
                sys_prompt = (
                    "Answer strictly from this verified Zippto Night Owl dataset JSON. "
                    "Format currency in INR (₹), cite p-values and sample sizes when discussing the experiment, "
                    "and keep answers concise and executive-ready.\n\n"
                    f"{json.dumps(compact_ctx)}"
                )
                resp = client.models.generate_content(
                    model="gemini-2.5-flash",
                    contents=f"{sys_prompt}\n\nQuestion: {prompt}",
                )
                reply = (resp.text or "No response generated.").strip()
            except Exception as exc:
                reply = f"Could not query Gemini right now: {exc}"
            st.write(reply)
            st.session_state.chat_messages.append({"role": "assistant", "content": reply})


def main() -> None:
    data = load_analytics()
    st.sidebar.title("Zippto Night Owl")
    page = st.sidebar.radio(
        "Navigate",
        [
            "Dashboard",
            "Unit Economics",
            "Experiment",
            "12 Questions & SQL",
            "Data Quality",
            "CFO Memo & AI",
            "Forecast & Chat",
        ],
    )
    st.sidebar.divider()
    st.sidebar.caption("Dataset verified: **316,981** clean delivered orders (`zippto_night_owl_v1.1`)")

    if page == "Dashboard":
        render_overview(data)
    elif page == "Unit Economics":
        render_unit_economics(data)
    elif page == "Experiment":
        render_experiment(data)
    elif page == "12 Questions & SQL":
        render_questions(data)
    elif page == "Data Quality":
        render_data_quality(data)
    elif page == "CFO Memo & AI":
        render_cfo_memo()
    else:
        render_bonus(data)


if __name__ == "__main__":
    main()
