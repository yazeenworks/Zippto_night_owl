export interface AnalyticsPayload {
  meta: {
    dataset: string;
    date_range_ist: string;
    launch_date_ist: string;
    nights_since_launch: number;
    night_enabled_stores: number;
    total_stores: number;
    total_store_nights: number;
    active_store_nights: number;
    empty_store_nights: number;
    total_customers: number;
    raw_order_rows: number;
    clean_delivered_all_weeks: number;
    clean_delivered_since_launch: number;
    night_orders_since_launch: number;
    day_orders_since_launch: number;
    cost_sheet: {
      gross_margin_on_goods: number;
      packaging_cost_per_order: number;
      night_store_cost_per_store_per_night_inr: number;
      notes: string;
    };
    rider_cost_by_hour: Record<string, number>;
  };
  headline: {
    night_cm_per_order: number;
    night_cm_total: number;
    night_var_margin_per_order: number;
    night_store_cost_per_order: number;
    night_store_cost_total: number;
    day_cm_per_order: number;
    day_cm_total: number;
    night_share_pct: number;
    night_aov: number;
    day_aov: number;
    night_ot_pct: number;
    day_ot_pct: number;
    night_repeat_pct: number;
    night_refund_pct: number;
    day_refund_pct: number;
    net_gmv_since_launch: number;
    orders_per_store_night: number;
    breakeven_orders_blended: number;
    breakeven_orders_control: number;
  };
  data_quality: {
    funnel: Array<{ stage: string; rows: number; delta: number }>;
    issues: Array<{
      issue: string;
      severity: "Critical" | "High" | "Medium" | "Low";
      raw_affected: number;
      detail: string;
      fix: string;
      before_count: number;
      after_count: number;
      example_before: string;
      example_after: string;
    }>;
    raw_city_breakdown: Array<{ raw: string; canonical: string; count: number }>;
    utc_impact: {
      utc_raw_rows: number;
      utc_delivered_post_launch: number;
      utc_night_delivered_post_launch: number;
      naive_night_misclassified_as_day: number;
      naive_day_misclassified_as_night: number;
    };
    refund_boundary: {
      unique_refund_rows: number;
      cross_launch_boundary: number;
      cross_night_day_boundary: number;
      night_rate_parent_linked_pct: number;
      night_rate_refund_timestamp_pct: number;
      day_rate_parent_linked_pct: number;
      day_rate_refund_timestamp_pct: number;
    };
  };
  questions: Array<{
    id: number;
    question: string;
    answer: string;
    note: string;
    sql: string;
    numeric?: number;
    ranked_cities?: Array<{
      city: string;
      gmv: number;
      refund: number;
      net_gmv: number;
      orders: number;
      night_orders: number;
    }>;
  }>;
  unit_economics: {
    by_hour: HourlyUE[];
    by_hour_band: HourBandUE[];
    by_city_night: CityNightUE[];
    weekly_overview: WeeklyOverview[];
  };
  experiment: {
    randomization: {
      free_delivery_users: number;
      control_users: number;
      srm_chi2: number;
      srm_p_value: number;
      srm_pass: boolean;
      city_balance: Array<{
        city: string;
        free_delivery: number;
        control: number;
        fd_share_pct: number;
      }>;
      city_chi2: number;
      city_p_value: number;
      pre_launch_orders_aa: WelchResult;
      pre_launch_gmv_aa: WelchResult;
    };
    metrics: {
      night_conversion: WelchResult;
      night_orders_per_user: WelchResult;
      night_orders_per_buyer: WelchResult;
      night_aov: WelchResult;
      night_gmv_per_user: WelchResult;
      night_var_margin_per_order: WelchResult;
      night_var_margin_per_user: WelchResult;
      day_orders_per_user: WelchResult;
      day_var_margin_per_user: WelchResult;
      total_var_margin_per_user: WelchResult;
      fd_fee_forgone_total: number;
      fd_night_margin_total: number;
      ct_night_margin_total: number;
      fd_night_orders: number;
      ct_night_orders: number;
      fd_night_refund_pct: number;
      ct_night_refund_pct: number;
      fd_night_ot_pct: number;
      ct_night_ot_pct: number;
    };
    novelty_weeks: NoveltyWeek[];
    by_city: Array<{
      city: string;
      fd_opu: number;
      ct_opu: number;
      lift_pct: number;
      p_value: number;
      fd_vm_per_user: number;
      ct_vm_per_user: number;
      vm_diff_per_user: number;
      vm_p_value: number;
    }>;
  };
  bonus: {
    halo: {
      did_test: WelchResult;
      night_buyer_count: number;
      non_buyer_count: number;
      night_buyer_pre_day_opu: number;
      night_buyer_post_day_opu: number;
      non_buyer_pre_day_opu: number;
      non_buyer_post_day_opu: number;
      buckets: Array<{
        bucket: string;
        users: number;
        pre_day_opu: number;
        post_day_opu: number;
        delta_opu: number;
        pct_change: number;
      }>;
    };
    forecast: {
      total: ForecastSeries;
      by_city: Record<string, ForecastSeries>;
      breakeven_wk_blended: number;
      breakeven_wk_control: number;
      weekly_fixed_cost: number;
    };
  };
  cube: CubeCell[];
  store_drilldown: StoreRow[];
  city_repeat: Record<string, number>;
}

export interface HourlyUE {
  hour: number;
  label: string;
  hour_band: string;
  is_night: boolean;
  orders: number;
  gmv: number;
  aov: number;
  disc_per_order: number;
  fee_per_order: number;
  net_rev_per_order: number;
  rider_per_order: number;
  pkg_per_order: number;
  store_cost_per_order: number;
  var_margin_per_order: number;
  cm_per_order: number;
  cm_total: number;
  on_time_pct: number;
  refund_pct: number;
}

export interface HourBandUE {
  hour_band: string;
  orders: number;
  share_pct: number;
  gmv: number;
  aov: number;
  disc_per_order: number;
  fee_per_order: number;
  net_rev_per_order: number;
  rider_per_order: number;
  pkg_per_order: number;
  store_cost_per_order: number;
  var_margin_per_order: number;
  cm_per_order: number;
  cm_total: number;
  on_time_pct: number;
  refund_pct: number;
}

export interface CityNightUE {
  city: string;
  orders: number;
  night_stores: number;
  store_nights: number;
  orders_per_store_night: number;
  breakeven_orders_per_store_night: number | null;
  aov: number;
  disc_per_order: number;
  fee_per_order: number;
  net_rev_per_order: number;
  rider_per_order: number;
  pkg_per_order: number;
  var_margin_per_order: number;
  store_cost_per_order: number;
  cm_per_order: number;
  cm_total: number;
  fixed_cost_total: number;
  on_time_pct: number;
  refund_pct: number;
}

export interface WeeklyOverview {
  week: number;
  label: string;
  date_label: string;
  is_post_launch: boolean;
  day_orders: number;
  night_orders: number;
  total_orders: number;
  day_gmv: number;
  night_gmv: number;
  day_cm_per_order: number;
  night_cm_per_order: number | null;
  day_ot_pct: number;
  night_ot_pct: number | null;
}

export interface WelchResult {
  treatment_mean: number;
  control_mean: number;
  diff: number;
  se: number;
  ci_low: number;
  ci_high: number;
  lift_pct: number;
  z_stat: number;
  p_value: number;
  significant: boolean;
  n_treatment: number;
  n_control: number;
}

export interface NoveltyWeek {
  week: number;
  label: string;
  fd_orders: number;
  ct_orders: number;
  total_orders: number;
  fd_opu: number;
  ct_opu: number;
  lift_pct: number;
  diff: number;
  ci_low: number;
  ci_high: number;
  p_value: number;
  fd_conv_pct: number;
  ct_conv_pct: number;
  total_cm_inr: number;
  cm_per_order: number;
  orders_per_store_night: number;
}

export interface ForecastSeries {
  slope_per_week: number;
  r2: number;
  history: Array<{ week: number; orders: number }>;
  forecast: Array<{
    week: number;
    label: string;
    predicted: number;
    ci80_low: number;
    ci80_high: number;
    ci95_low: number;
    ci95_high: number;
  }>;
}

export interface CubeCell {
  w: number;
  c: string;
  b: string;
  e: string;
  n: number;
  gmv: number;
  ref: number;
  disc: number;
  fee: number;
  nr: number;
  rc: number;
  pkg: number;
  ot: number;
  u: number;
  rep: number;
}

export interface StoreRow {
  store_id: string;
  city: string;
  night_enabled: boolean;
  period: "Night" | "Day";
  orders: number;
  orders_per_night: number | null;
  gmv: number;
  aov: number;
  net_rev: number;
  var_margin_per_order: number;
  fixed_cost: number;
  cm_total: number;
  cm_per_order: number;
  on_time_pct: number;
  avg_delivery_min: number;
  refund_pct: number;
}

export type ViewId =
  | "dashboard"
  | "unit-economics"
  | "experiment"
  | "questions"
  | "data-quality"
  | "cfo-memo"
  | "bonus";
