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

# Executive color palette (neutral slate canvas + single accent + semantic profit/loss)
SLATE_900 = "#0f172a"
SLATE_600 = "#475569"
SLATE_500 = "#64748b"
SLATE_300 = "#cbd5e1"
SLATE_200 = "#e2e8f0"
SLATE_100 = "#f1f5f9"
BLUE_600 = "#2563eb"
BLUE_SOFT = "rgba(37, 99, 235, 0.14)"
GREEN_600 = "#059669"
RED_600 = "#dc2626"
AMBER_600 = "#d97706"

PLOTLY_CONFIG = {"displayModeBar": False, "responsive": True}

st.set_page_config(
    page_title="Zippto Night Owl Analytics",
    page_icon="🦉",
    layout="wide",
    initial_sidebar_state="expanded",
)


def inject_styles() -> None:
    st.markdown(
        """
        <style>
          .block-container {
            padding-top: 1.75rem;
            padding-bottom: 2.5rem;
            max-width: 1280px;
          }
          .exec-kicker {
            font-size: 0.78rem;
            font-weight: 500;
            color: #64748b;
            letter-spacing: 0.01em;
            margin-bottom: 0.25rem;
          }
          .exec-title {
            font-size: 1.85rem;
            font-weight: 700;
            line-height: 1.22;
            color: #0f172a;
            letter-spacing: -0.02em;
            margin: 0 0 0.5rem 0;
            text-wrap: balance;
          }
          .exec-subtitle {
            font-size: 0.94rem;
            line-height: 1.55;
            color: #475569;
            max-width: 78ch;
            margin: 0 0 1.25rem 0;
          }
          .kpi-card {
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 10px;
            padding: 0.95rem 1.05rem;
            height: 100%;
          }
          .kpi-label {
            font-size: 0.76rem;
            font-weight: 500;
            color: #64748b;
            margin-bottom: 0.35rem;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .kpi-value {
            font-size: 1.55rem;
            font-weight: 700;
            line-height: 1.15;
            color: #0f172a;
            font-variant-numeric: tabular-nums;
            letter-spacing: -0.015em;
            white-space: nowrap;
          }
          .kpi-value.pos { color: #059669; }
          .kpi-value.neg { color: #dc2626; }
          .kpi-sub {
            font-size: 0.76rem;
            color: #64748b;
            margin-top: 0.35rem;
            font-variant-numeric: tabular-nums;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .chart-heading {
            font-size: 0.98rem;
            font-weight: 650;
            color: #0f172a;
            margin: 0.15rem 0 0.1rem 0;
            letter-spacing: -0.01em;
          }
          .chart-caption {
            font-size: 0.78rem;
            color: #64748b;
            margin: 0 0 0.45rem 0;
            line-height: 1.4;
          }
          .section-divider {
            border: 0;
            border-top: 1px solid #e2e8f0;
            margin: 1.15rem 0 1.25rem 0;
          }
        </style>
        """,
        unsafe_allow_html=True,
    )


def page_header(kicker: str, title: str, subtitle: str = "") -> None:
    sub_html = f'<p class="exec-subtitle">{subtitle}</p>' if subtitle else ""
    st.markdown(
        f"""
        <div style="border-bottom: 1px solid #e2e8f0; padding-bottom: 0.9rem; margin-bottom: 1.1rem;">
          <div class="exec-kicker">{kicker}</div>
          <h1 class="exec-title">{title}</h1>
          {sub_html}
        </div>
        """,
        unsafe_allow_html=True,
    )


def chart_header(title: str, caption: str = "") -> None:
    cap_html = f'<div class="chart-caption">{caption}</div>' if caption else ""
    st.markdown(
        f'<div class="chart-heading">{title}</div>{cap_html}',
        unsafe_allow_html=True,
    )


def kpi_card(label: str, value: str, sub: str = "", tone: str = "neutral") -> None:
    tone_cls = f" {tone}" if tone in ("pos", "neg") else ""
    sub_html = f'<div class="kpi-sub">{sub}</div>' if sub else ""
    st.markdown(
        f"""
        <div class="kpi-card">
          <div class="kpi-label">{label}</div>
          <div class="kpi-value{tone_cls}">{value}</div>
          {sub_html}
        </div>
        """,
        unsafe_allow_html=True,
    )


def base_layout(height: int = 360, legend_below: bool = True, **overrides: Any) -> dict[str, Any]:
    layout: dict[str, Any] = dict(
        template="plotly_white",
        height=height,
        font=dict(family="-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif", size=12, color=SLATE_600),
        paper_bgcolor="#ffffff",
        plot_bgcolor="#ffffff",
        margin=dict(l=12, r=16, t=18, b=66 if legend_below else 28),
        hoverlabel=dict(bgcolor="#ffffff", bordercolor=SLATE_200, font=dict(size=12, color=SLATE_900)),
    )
    if legend_below:
        layout["legend"] = dict(
            orientation="h",
            yanchor="top",
            y=-0.18,
            xanchor="center",
            x=0.5,
            bgcolor="rgba(255,255,255,0)",
            font=dict(size=11.5, color=SLATE_600),
        )
    layout.update(overrides)
    return layout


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

    page_header(
        "Executive Overview · Aug 3 – Nov 22, 2026 IST · Night launch Sep 28 (Week 9)",
        "Late-night delivery loses ₹21.52/order — fixable by ending free delivery and cutting 4 dark stores",
        "Before fixed store overhead, night orders earn <strong>+₹48.71/order</strong>. "
        "The ₹25 fee waiver eroded unit economics without lifting buyer conversion (p = 0.377), "
        "and its volume lift decayed from <strong>+36.57%</strong> in Week 9 to <strong>-0.03%</strong> by Week 16.",
    )

    with st.container(border=True):
        f1, f2, f3, f4 = st.columns([1.15, 1.3, 1.35, 1.25])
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
    cm_per_order = total_cm / orders if orders else 0.0
    refund_pct = (100.0 * ref / gmv) if gmv else 0.0
    on_time_pct = (100.0 * ot / orders) if orders else 0.0
    repeat_rate = (100.0 * rep_sum / u_sum) if u_sum > 0 else 0.0
    repeat_note = "Weekly-cell avg"
    if week_mode == "post" and group == "All":
        if band == "Night (00-04)":
            repeat_rate = data["city_repeat"].get(f"{city}|Night", repeat_rate)
            repeat_note = "Exact 2+ orders"
        elif band == "All":
            repeat_rate = data["city_repeat"].get(f"{city}|All", repeat_rate)
            repeat_note = "Exact 2+ orders"

    # Clean 3x2 KPI grid so nothing ever clips horizontally on laptop screens
    st.markdown("<div style='height:0.65rem'></div>", unsafe_allow_html=True)
    row1 = st.columns(3)
    with row1[0]:
        kpi_card("Delivered Orders", f"{orders:,}", "Selected slice" if band == "All" else band)
    with row1[1]:
        kpi_card("Net GMV (GMV − Refunds)", fmt_compact_inr(gmv - ref), f"Refund rate: {refund_pct:.2f}%")
    with row1[2]:
        kpi_card("Average Order Value", fmt_inr(gmv / orders if orders else 0, 2), "Gross GMV / order")

    st.markdown("<div style='height:0.55rem'></div>", unsafe_allow_html=True)
    row2 = st.columns(3)
    with row2[0]:
        kpi_card(
            "Contribution Margin / Order",
            fmt_signed_inr(cm_per_order, 2),
            f"Total CM: {fmt_compact_inr(total_cm)}",
            tone="neg" if cm_per_order < 0 else "pos",
        )
    with row2[1]:
        kpi_card("Customer Repeat Rate", f"{repeat_rate:.2f}%", repeat_note)
    with row2[2]:
        kpi_card("On-Time Delivery", f"{on_time_pct:.2f}%", "Within promised minutes")

    st.markdown("<div style='height:1.1rem'></div>", unsafe_allow_html=True)

    c1, c2 = st.columns([1.38, 1])
    with c1:
        with st.container(border=True):
            scope_lbl = "Full 16-week history (Night launched W9)" if week_mode == "all" else "Post-launch weeks 9–16"
            chart_header(
                "Weekly Order Volume & Contribution Margin / Order",
                f"{scope_lbl} · {'All cities' if city == 'All' else city} · {'All hours' if band == 'All' else band}",
            )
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
            cm_min = float(wk_df["CM / Order"].min())
            cm_max = float(wk_df["CM / Order"].max())
            cm_pad = max((cm_max - cm_min) * 0.45, 2.0)

            fig = go.Figure()
            fig.add_bar(
                x=wk_df["Week"],
                y=wk_df["Day Orders"],
                name="Day Orders",
                marker_color=SLATE_300,
                hovertemplate="%{y:,.0f}<extra>Day Orders</extra>",
            )
            fig.add_bar(
                x=wk_df["Week"],
                y=wk_df["Night Orders"],
                name="Night Orders",
                marker_color=BLUE_600,
                hovertemplate="%{y:,.0f}<extra>Night Orders</extra>",
            )
            fig.add_trace(
                go.Scatter(
                    x=wk_df["Week"],
                    y=wk_df["CM / Order"],
                    name="CM / Order (₹)",
                    yaxis="y2",
                    mode="lines+markers",
                    line=dict(color=SLATE_900, width=2.5),
                    marker=dict(size=6, color=SLATE_900),
                    hovertemplate="₹%{y:,.2f}<extra>CM / Order</extra>",
                )
            )
            fig.update_layout(
                **base_layout(
                    height=340,
                    legend_below=True,
                    barmode="stack",
                    hovermode="x unified",
                    xaxis=dict(showgrid=False, linecolor=SLATE_200),
                    yaxis=dict(
                        title=dict(text="Orders", font=dict(size=11.5, color=SLATE_500)),
                        gridcolor=SLATE_100,
                        tickformat="~s",
                        rangemode="tozero",
                    ),
                    yaxis2=dict(
                        title=dict(text="CM / Order (₹)", font=dict(size=11.5, color=SLATE_500)),
                        overlaying="y",
                        side="right",
                        showgrid=False,
                        tickprefix="₹",
                        tickformat=",.1f",
                        range=[cm_min - cm_pad, cm_max + cm_pad],
                    ),
                )
            )
            st.plotly_chart(fig, use_container_width=True, config=PLOTLY_CONFIG)

    with c2:
        with st.container(border=True):
            chart_header(
                "Contribution Margin / Order by City",
                "Includes allocated night store fixed cost (₹2,300/store-night) where applicable",
            )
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
            x_min = min(0.0, float(city_df["CM / Order"].min()))
            x_max = max(0.0, float(city_df["CM / Order"].max()))
            span = max(x_max - x_min, 10.0)

            fig2 = go.Figure(
                go.Bar(
                    x=city_df["CM / Order"],
                    y=city_df["City"],
                    orientation="h",
                    marker_color=[RED_600 if v < 0 else GREEN_600 for v in city_df["CM / Order"]],
                    text=[fmt_signed_inr(v, 2) for v in city_df["CM / Order"]],
                    textposition="outside",
                    cliponaxis=False,
                    hovertemplate="%{y}: ₹%{x:,.2f}<extra>CM / Order</extra>",
                )
            )
            fig2.update_layout(
                **base_layout(
                    height=340,
                    legend_below=False,
                    margin=dict(l=12, r=56, t=18, b=36),
                    xaxis=dict(
                        title=dict(text="CM / Order (₹)", font=dict(size=11.5, color=SLATE_500)),
                        zeroline=True,
                        zerolinecolor=SLATE_500,
                        gridcolor=SLATE_100,
                        tickprefix="₹",
                        tickformat=",.0f",
                        range=[x_min - span * 0.22 if x_min < 0 else 0, x_max + span * 0.25 if x_max > 0 else 5],
                    ),
                    yaxis=dict(autorange="reversed", showgrid=False),
                )
            )
            st.plotly_chart(fig2, use_container_width=True, config=PLOTLY_CONFIG)

    st.markdown("<div style='height:0.65rem'></div>", unsafe_allow_html=True)
    period_filter = "Day" if band in ("Day (06-22)", "Late Evening (22-24)") else "Night"
    with st.container(border=True):
        chart_header(
            f"Store-Level Drill-Down ({period_filter} Operations · Since Launch)",
            "Sorted by contribution margin per order (lowest first) to highlight consolidation candidates.",
        )
        stores = [
            s for s in data["store_drilldown"]
            if (city == "All" or s["city"] == city) and s["period"] == period_filter
        ]
        df_s = pd.DataFrame(stores)[
            ["store_id", "city", "orders", "orders_per_night", "aov", "var_margin_per_order", "fixed_cost", "cm_per_order", "cm_total", "on_time_pct", "refund_pct"]
        ].sort_values("cm_per_order")
        st.dataframe(
            df_s,
            use_container_width=True,
            hide_index=True,
            column_config={
                "store_id": "Store",
                "city": "City",
                "orders": st.column_config.NumberColumn("Orders", format="%d"),
                "orders_per_night": st.column_config.NumberColumn("Ord / Night", format="%.1f"),
                "aov": st.column_config.NumberColumn("AOV (₹)", format="₹%.0f"),
                "var_margin_per_order": st.column_config.NumberColumn("Var Margin (₹)", format="₹%.2f"),
                "fixed_cost": st.column_config.NumberColumn("Fixed Cost (₹)", format="₹%.0f"),
                "cm_per_order": st.column_config.NumberColumn("CM / Order (₹)", format="₹%.2f"),
                "cm_total": st.column_config.NumberColumn("Total CM (₹)", format="₹%.0f"),
                "on_time_pct": st.column_config.NumberColumn("On-Time %", format="%.1f%%"),
                "refund_pct": st.column_config.NumberColumn("Refund %", format="%.2f%%"),
            },
        )


def render_unit_economics(data: dict[str, Any]) -> None:
    page_header(
        "Unit Economics & Cost Structure · 22% × (GMV − Discount) + Fee − Rider − ₹7 Pkg − Store Cost",
        "Night orders are variable-positive (+₹48.71) but fixed-negative (-₹21.52)",
        "Every night order covers its ₹58 rider and ₹7 packaging cost. Losses of <strong>-₹6,31,513</strong> come from spreading ₹20.61L in fixed store overhead across too few orders in Hyderabad and Gurugram while waiving ₹25/order delivery fees.",
    )

    night_band = next(b for b in data["unit_economics"]["by_hour_band"] if b["hour_band"] == "Night (00-04)")
    goods_margin = round(0.22 * (night_band["aov"] - night_band["disc_per_order"]), 2)

    c1, c2 = st.columns(2)
    with c1:
        with st.container(border=True):
            chart_header(
                "Night Order Margin Waterfall (₹ / Order)",
                f"Avg GMV ₹{night_band['aov']:.2f} − ₹{night_band['disc_per_order']:.2f} discount",
            )
            wf = go.Figure(
                go.Waterfall(
                    orientation="v",
                    measure=["relative", "relative", "total", "relative", "relative", "total", "relative", "total"],
                    x=["Goods Margin", "Delivery Fee", "Net Rev", "Rider Cost", "Packaging", "Var Margin", "Store Fixed", "Final CM"],
                    y=[goods_margin, night_band["fee_per_order"], 0, -night_band["rider_per_order"], -night_band["pkg_per_order"], 0, -night_band["store_cost_per_order"], 0],
                    text=[
                        fmt_signed_inr(goods_margin, 1),
                        fmt_signed_inr(night_band["fee_per_order"], 1),
                        fmt_inr(night_band["net_rev_per_order"], 1),
                        fmt_signed_inr(-night_band["rider_per_order"], 0),
                        fmt_signed_inr(-night_band["pkg_per_order"], 0),
                        fmt_signed_inr(night_band["var_margin_per_order"], 1),
                        fmt_signed_inr(-night_band["store_cost_per_order"], 1),
                        fmt_signed_inr(night_band["cm_per_order"], 2),
                    ],
                    textposition="outside",
                    increasing=dict(marker=dict(color=GREEN_600)),
                    decreasing=dict(marker=dict(color=RED_600)),
                    totals=dict(marker=dict(color=SLATE_900)),
                    connector=dict(line=dict(color=SLATE_300, width=1)),
                )
            )
            wf.update_layout(
                **base_layout(
                    height=340,
                    legend_below=False,
                    margin=dict(l=12, r=12, t=22, b=56),
                    yaxis=dict(tickprefix="₹", gridcolor=SLATE_100, range=[-40, 138]),
                    xaxis=dict(tickangle=-18, showgrid=False),
                )
            )
            st.plotly_chart(wf, use_container_width=True, config=PLOTLY_CONFIG)

    with c2:
        with st.container(border=True):
            chart_header(
                "Contribution Margin / Order by Hour (IST)",
                "Stores closed 04:00–06:00 IST. Rider cost: ₹58 (00–03), ₹42 (22–23), ₹34 (06–21).",
            )
            by_hr = pd.DataFrame(data["unit_economics"]["by_hour"])
            hr_fig = go.Figure(
                go.Bar(
                    x=by_hr["label"],
                    y=by_hr["cm_per_order"],
                    marker_color=[RED_600 if v < 0 else AMBER_600 if h >= 22 else GREEN_600 for h, v in zip(by_hr["hour"], by_hr["cm_per_order"])],
                    hovertemplate="%{x}: ₹%{y:,.2f}<extra>CM / Order</extra>",
                )
            )
            hr_fig.update_layout(
                **base_layout(
                    height=340,
                    legend_below=False,
                    margin=dict(l=12, r=12, t=22, b=56),
                    yaxis=dict(title=dict(text="CM / Order (₹)", font=dict(size=11.5, color=SLATE_500)), tickprefix="₹", gridcolor=SLATE_100, zeroline=True, zerolinecolor=SLATE_500),
                    xaxis=dict(showgrid=False, tickangle=-35),
                )
            )
            st.plotly_chart(hr_fig, use_container_width=True, config=PLOTLY_CONFIG)

    st.markdown("<div style='height:0.65rem'></div>", unsafe_allow_html=True)
    t1, t2 = st.columns([1, 1.35])
    with t1:
        with st.container(border=True):
            chart_header("Summary by Hour Band", "Since launch (W9–W16)")
            st.dataframe(
                pd.DataFrame(data["unit_economics"]["by_hour_band"])[["hour_band", "orders", "aov", "var_margin_per_order", "cm_per_order", "on_time_pct", "refund_pct"]],
                use_container_width=True,
                hide_index=True,
            )
    with t2:
        with st.container(border=True):
            chart_header("Night Unit Economics by City", "4 night-enabled stores per city; Hyderabad (-₹52.14) is worst")
            st.dataframe(
                pd.DataFrame(data["unit_economics"]["by_city_night"])[["city", "orders", "orders_per_store_night", "breakeven_orders_per_store_night", "store_cost_per_order", "cm_per_order", "cm_total"]],
                use_container_width=True,
                hide_index=True,
            )

    st.markdown("<div style='height:0.65rem'></div>", unsafe_allow_html=True)
    with st.container(border=True):
        chart_header(
            "Night Owl Turnaround Scenario Simulator (8-Week Projection)",
            "Defaults to the CFO recommendation: ₹25 night fee + Gurugram/Hyderabad consolidated from 4 → 2 stores each.",
        )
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
        cm_ord = total_cm / adj_orders
        annualized_cm = (total_cm / 8) * 52

        r1, r2, r3, r4 = st.columns(4)
        with r1:
            kpi_card("Projected 8-Wk CM", fmt_compact_inr(total_cm), "vs -₹6.32 L actual", tone="neg" if total_cm < 0 else "pos")
        with r2:
            kpi_card("Margin / Order", fmt_signed_inr(cm_ord, 2), f"VM: {fmt_signed_inr(vm_per_order, 2)}", tone="neg" if cm_ord < 0 else "pos")
        with r3:
            kpi_card("Active Night Stores", f"{total_stores} / 16", f"{adj_orders / (total_stores * 56):.1f} vs {2300 / vm_per_order:.1f} BE/SN")
        with r4:
            kpi_card("Annualized Run-Rate", fmt_compact_inr(annualized_cm), f"{int(round(adj_orders)):,} ord / 8 wks", tone="neg" if annualized_cm < 0 else "pos")


def render_experiment(data: dict[str, Any]) -> None:
    r = data["experiment"]["randomization"]
    m = data["experiment"]["metrics"]
    nw = pd.DataFrame(data["experiment"]["novelty_weeks"])

    page_header(
        "A/B Experiment Readout · Free Delivery (₹0) vs Control (₹25) · N = 42,000 Users · Weeks 9–16",
        "+14.85% order lift was a fading novelty effect — and destroyed ₹12.48/user in night margin",
        f"Randomization passed all diagnostics (SRM p = {r['srm_p_value']:.3f}, pre-launch A/A p = {r['pre_launch_orders_aa']['p_value']:.3f}). "
        f"Free delivery waived <strong>₹{m['fd_fee_forgone_total']:,.0f}</strong> in fees without lifting buyer conversion.",
    )

    d1, d2, d3, d4 = st.columns(4)
    with d1:
        kpi_card("Sample Ratio Mismatch", f"PASS · p={r['srm_p_value']:.3f}", f"{r['free_delivery_users']:,} FD vs {r['control_users']:,} CT", tone="pos")
    with d2:
        kpi_card("City Split Balance", f"PASS · p={r['city_p_value']:.3f}", "49.5%–50.5% FD across cities", tone="pos")
    with d3:
        kpi_card("Pre-Launch Orders A/A", f"PASS · p={r['pre_launch_orders_aa']['p_value']:.3f}", "W1–W8 baseline check", tone="pos")
    with d4:
        kpi_card("Pre-Launch GMV A/A", f"PASS · p={r['pre_launch_gmv_aa']['p_value']:.3f}", "W1–W8 baseline check", tone="pos")

    st.markdown("<div style='height:0.9rem'></div>", unsafe_allow_html=True)
    c1, c2 = st.columns([1.22, 1])
    with c1:
        with st.container(border=True):
            chart_header(
                "Novelty Decay: Weekly % Lift in Night Orders / User",
                "Blue = significant (p < 0.05) · Gray = not significant (W15 p = 0.062, W16 p = 0.994)",
            )
            bar = go.Figure(
                go.Bar(
                    x=nw["label"],
                    y=nw["lift_pct"],
                    marker_color=[BLUE_600 if p < 0.05 else "#94a3b8" for p in nw["p_value"]],
                    text=[f"{v:+.1f}%" for v in nw["lift_pct"]],
                    textposition="outside",
                    cliponaxis=False,
                    hovertemplate="%{x}: %{y:+.2f}%<extra>Weekly Lift</extra>",
                )
            )
            bar.update_layout(
                **base_layout(
                    height=340,
                    legend_below=False,
                    margin=dict(l=12, r=12, t=22, b=52),
                    yaxis=dict(title=dict(text="Lift %", font=dict(size=11.5, color=SLATE_500)), ticksuffix="%", zeroline=True, zerolinecolor=SLATE_500, gridcolor=SLATE_100, range=[-5, 44]),
                    xaxis=dict(showgrid=False, tickangle=-18),
                )
            )
            st.plotly_chart(bar, use_container_width=True, config=PLOTLY_CONFIG)

    with c2:
        with st.container(border=True):
            chart_header(
                "Free Delivery vs Control: Orders / User by Week",
                "Control holds steady (~0.080–0.085); Free Delivery decays down to match Control.",
            )
            line = go.Figure()
            line.add_trace(go.Scatter(x=nw["label"], y=nw["fd_opu"], name="Free Delivery", mode="lines+markers", line=dict(color=BLUE_600, width=2.5), marker=dict(size=6)))
            line.add_trace(go.Scatter(x=nw["label"], y=nw["ct_opu"], name="Control (₹25)", mode="lines+markers", line=dict(color=SLATE_900, width=2, dash="dash"), marker=dict(size=5)))
            line.update_layout(
                **base_layout(
                    height=340,
                    legend_below=True,
                    hovermode="x unified",
                    yaxis=dict(title=dict(text="Orders / User", font=dict(size=11.5, color=SLATE_500)), gridcolor=SLATE_100, range=[0.072, 0.116]),
                    xaxis=dict(showgrid=False, tickangle=-18),
                )
            )
            st.plotly_chart(line, use_container_width=True, config=PLOTLY_CONFIG)

    st.markdown("<div style='height:0.65rem'></div>", unsafe_allow_html=True)
    with st.container(border=True):
        chart_header("Welch Two-Sample t-Test Summary (95% CI)", "Primary and guardrail metrics across all 42,000 assigned users")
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

    st.markdown("<div style='height:0.65rem'></div>", unsafe_allow_html=True)
    with st.container(border=True):
        chart_header("Experiment Effect by City", "Every city lost variable margin per user under Free Delivery")
        st.dataframe(pd.DataFrame(data["experiment"]["by_city"]), use_container_width=True, hide_index=True)


def render_questions(data: dict[str, Any]) -> None:
    page_header(
        "Mandatory Answer Table · Night = 00:00–04:00 IST · Since Launch = ≥ 2026-09-28 00:00 IST",
        "The 12 Business Questions & Verified SQL Queries",
    )
    dl1, dl2, _ = st.columns([1.2, 1.2, 3])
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
    page_header(
        "Data Quality Audit · Source: zippto_night_owl_v1.1",
        "6 real-world data issues cleaned: 340,249 raw rows → 316,981 delivered orders",
        "Skipping timezone conversion hides <strong>8,769 true night orders (29.88%)</strong>. Naive exact-row deduplication misses <strong>2,569 cross-system duplicates</strong> whose city spelling or timezone differs.",
    )
    audit_md = load_text(REPORTS_DIR / "DATA_QUALITY_AUDIT.md")
    st.download_button("Download DATA_QUALITY_AUDIT.md", audit_md, file_name="DATA_QUALITY_AUDIT.md", mime="text/markdown")

    st.markdown("<div style='height:0.65rem'></div>", unsafe_allow_html=True)
    with st.container(border=True):
        chart_header("Row Reconciliation Funnel")
        st.dataframe(pd.DataFrame(dq["funnel"]), use_container_width=True, hide_index=True)

    st.markdown("<div style='height:0.65rem'></div>", unsafe_allow_html=True)
    c1, c2 = st.columns(2)
    with c1:
        with st.container(border=True):
            chart_header(
                "UTC vs IST Midnight Trap (legacy_pos)",
                "102,224 raw rows (30.04%) carry UTC ISO-8601 timestamps ending in 'Z'.",
            )
            u = dq["utc_impact"]
            u1, u2 = st.columns(2)
            with u1:
                kpi_card("Night Hidden as Day", f"{u['naive_night_misclassified_as_day']:,}", "29.88% of true night orders", tone="neg")
            with u2:
                kpi_card("Day Tagged as Night", f"{u['naive_day_misclassified_as_night']:,}", "18:30–22:29Z shifted out")
    with c2:
        with st.container(border=True):
            chart_header(
                "Refund Boundary Crossing Trap (Q9)",
                "4,303 refunds cross midnight; using refund timestamp inflates night rate by +0.99 pp.",
            )
            rb = dq["refund_boundary"]
            rf = pd.DataFrame([
                {"Method": "Night (Parent-linked ✓)", "Rate %": rb["night_rate_parent_linked_pct"]},
                {"Method": "Night (Refund timestamp ✗)", "Rate %": rb["night_rate_refund_timestamp_pct"]},
                {"Method": "Day (Parent-linked ✓)", "Rate %": rb["day_rate_parent_linked_pct"]},
                {"Method": "Day (Refund timestamp ✗)", "Rate %": rb["day_rate_refund_timestamp_pct"]},
            ])
            fig = go.Figure(
                go.Bar(
                    x=rf["Rate %"],
                    y=rf["Method"],
                    orientation="h",
                    marker_color=[GREEN_600, RED_600, SLATE_900, "#94a3b8"],
                    text=[f"{v:.2f}%" for v in rf["Rate %"]],
                    textposition="outside",
                    cliponaxis=False,
                )
            )
            fig.update_layout(
                **base_layout(
                    height=220,
                    legend_below=False,
                    margin=dict(l=12, r=48, t=12, b=28),
                    xaxis=dict(ticksuffix="%", gridcolor=SLATE_100, range=[0, 4.6]),
                    yaxis=dict(autorange="reversed", showgrid=False),
                )
            )
            st.plotly_chart(fig, use_container_width=True, config=PLOTLY_CONFIG)

    st.markdown("<div style='height:0.65rem'></div>", unsafe_allow_html=True)
    with st.container(border=True):
        chart_header("Complete Issue Register (Before & After)")
        st.dataframe(pd.DataFrame(dq["issues"])[["issue", "severity", "raw_affected", "before_count", "after_count", "detail", "fix"]], use_container_width=True, hide_index=True)

    st.markdown("<div style='height:0.65rem'></div>", unsafe_allow_html=True)
    with st.container(border=True):
        chart_header("City Spelling Standardization (13 Raw → 4 Canonical)")
        st.dataframe(pd.DataFrame(dq["raw_city_breakdown"]), use_container_width=True, hide_index=True)


def render_cfo_memo() -> None:
    page_header(
        "Mandatory Deliverables M6 & M7 · Executive Decision Brief & AI Judgment Log",
        "One-Page CFO Memo & AI Verification",
    )
    memo_md = load_text(REPORTS_DIR / "CFO_MEMO.md")
    full_md = load_text(REPORTS_DIR / "FULL_REPORT.md")
    d1, d2, _ = st.columns([1.2, 1.4, 3])
    with d1:
        st.download_button("Download CFO_MEMO.md", memo_md, file_name="CFO_MEMO.md", mime="text/markdown")
    with d2:
        if full_md:
            st.download_button("Download FULL_REPORT.md", full_md, file_name="FULL_REPORT.md", mime="text/markdown")
    with st.container(border=True):
        st.markdown(memo_md)


def render_bonus(data: dict[str, Any]) -> None:
    halo = data["bonus"]["halo"]
    fc = data["bonus"]["forecast"]
    page_header(
        "Bonus Analyses · Daytime Halo Check · 4-Week Demand Forecast · Ask the Data",
        "Spillover Check, 4-Week Forecast & Grounded Q&A",
    )

    c1, c2 = st.columns(2)
    with c1:
        with st.container(border=True):
            chart_header(
                "Bonus 1: Do Night Users Order More During the Day?",
                "Diff-in-diff on daytime orders (06–24h IST) before vs after Week 9 launch.",
            )
            b1, b2, b3 = st.columns(3)
            with b1:
                kpi_card("Night Buyers Δ", f"{halo['night_buyer_post_day_opu'] - halo['night_buyer_pre_day_opu']:+.3f}", f"{halo['night_buyer_pre_day_opu']} → {halo['night_buyer_post_day_opu']}")
            with b2:
                kpi_card("Non-Buyers Δ", f"{halo['non_buyer_post_day_opu'] - halo['non_buyer_pre_day_opu']:+.3f}", f"{halo['non_buyer_pre_day_opu']} → {halo['non_buyer_post_day_opu']}")
            with b3:
                kpi_card("DiD Effect", f"{halo['did_test']['diff']:.3f}", f"p = {fmt_pval(halo['did_test']['p_value'])} (NS)")
            bk = pd.DataFrame(halo["buckets"])
            fig = go.Figure()
            fig.add_bar(x=bk["bucket"], y=bk["pre_day_opu"], name="Pre-launch", marker_color=SLATE_300)
            fig.add_bar(x=bk["bucket"], y=bk["post_day_opu"], name="Post-launch", marker_color=BLUE_600)
            fig.update_layout(
                **base_layout(
                    height=290,
                    legend_below=True,
                    barmode="group",
                    yaxis=dict(title=dict(text="Day Orders / User", font=dict(size=11.5, color=SLATE_500)), range=[3.0, 3.6], gridcolor=SLATE_100),
                    xaxis=dict(showgrid=False),
                )
            )
            st.plotly_chart(fig, use_container_width=True, config=PLOTLY_CONFIG)

    with c2:
        with st.container(border=True):
            fc_city = st.selectbox("Forecast Scope", ["Total", "Bengaluru", "Mumbai", "Gurugram", "Hyderabad"])
            src = fc["total"] if fc_city == "Total" else fc["by_city"][fc_city]
            chart_header(
                "Bonus 2: 4-Week Night Demand Forecast (W17–W20)",
                f"OLS linear trend · slope: {src['slope_per_week']} ord/wk · R² = {src['r2']} · 95% prediction band",
            )
            hist_x = [f"W{h['week']}" for h in src["history"]]
            hist_y = [h["orders"] for h in src["history"]]
            pred_x = [hist_x[-1]] + [f"W{f['week']}" for f in src["forecast"]]
            pred_y = [hist_y[-1]] + [f["predicted"] for f in src["forecast"]]
            ci_x = [f"W{f['week']}" for f in src["forecast"]]
            fig2 = go.Figure()
            fig2.add_trace(go.Scatter(x=ci_x + ci_x[::-1], y=[f["ci95_high"] for f in src["forecast"]] + [f["ci95_low"] for f in reversed(src["forecast"])], fill="toself", fillcolor=BLUE_SOFT, line=dict(color="rgba(0,0,0,0)"), name="95% Prediction Band"))
            fig2.add_trace(go.Scatter(x=hist_x, y=hist_y, name="Actual", mode="lines+markers", line=dict(color=SLATE_900, width=2.5), marker=dict(size=6)))
            fig2.add_trace(go.Scatter(x=pred_x, y=pred_y, name="Forecast", mode="lines+markers", line=dict(color=BLUE_600, width=2, dash="dash"), marker=dict(size=6)))
            fig2.update_layout(
                **base_layout(
                    height=290,
                    legend_below=True,
                    hovermode="x unified",
                    yaxis=dict(title=dict(text="Night Orders", font=dict(size=11.5, color=SLATE_500)), gridcolor=SLATE_100),
                    xaxis=dict(showgrid=False),
                )
            )
            st.plotly_chart(fig2, use_container_width=True, config=PLOTLY_CONFIG)

    st.markdown("<div style='height:0.65rem'></div>", unsafe_allow_html=True)
    with st.container(border=True):
        chart_header("Bonus 3: Ask the Data (Grounded Q&A)", "Powered by Gemini when GEMINI_API_KEY is configured in Streamlit Secrets.")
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
                    # Pre-launch (W1-W8) vs Post-launch (W9-W16) summary by city and period
                    city_pre_vs_post: dict[str, dict[str, int]] = {}
                    for ct in ["Bengaluru", "Mumbai", "Gurugram", "Hyderabad"]:
                        city_pre_vs_post[ct] = {
                            "pre_launch_day_orders": sum(r["n"] for r in data["cube"] if r["c"] == ct and r["w"] < 9 and r["b"] != "Night (00-04)"),
                            "pre_launch_night_orders": sum(r["n"] for r in data["cube"] if r["c"] == ct and r["w"] < 9 and r["b"] == "Night (00-04)"),
                            "post_launch_day_orders": sum(r["n"] for r in data["cube"] if r["c"] == ct and r["w"] >= 9 and r["b"] != "Night (00-04)"),
                            "post_launch_night_orders": sum(r["n"] for r in data["cube"] if r["c"] == ct and r["w"] >= 9 and r["b"] == "Night (00-04)"),
                        }

                    compact_ctx = {
                        "meta": data["meta"],
                        "headline": data["headline"],
                        "questions": [{k: q[k] for k in ("id", "question", "answer", "note")} for q in data["questions"]],
                        "city_pre_vs_post": city_pre_vs_post,
                        "city_repeat": data["city_repeat"],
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
                        model=os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite"),
                        contents=f"{sys_prompt}\n\nQuestion: {prompt}",
                    )
                    reply = (resp.text or "No response generated.").strip()
                except Exception as exc:
                    reply = f"Could not query Gemini right now: {exc}"
                st.write(reply)
                st.session_state.chat_messages.append({"role": "assistant", "content": reply})


def main() -> None:
    inject_styles()
    data = load_analytics()
    st.sidebar.markdown("### Zippto Night Owl")
    st.sidebar.caption("Round 2 · Data Analyst Analytics Suite")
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
        label_visibility="collapsed",
    )
    st.sidebar.divider()
    st.sidebar.caption("Verified dataset: **316,981** clean delivered orders (`zippto_night_owl_v1.1`)")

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
