export interface ColumnDetection {
  density_col: string;
  eaten_col: string;
  alive_col: string;
  class_col: string | null;
  all_class_cols: string[];
  all_columns: string[];
}

export interface UploadResponse {
  filename: string;
  total_rows: number;
  columns: string[];
  detection: ColumnDetection;
  preview: Record<string, any>[];
  raw_data: Record<string, any>[];
}

export interface Table1Item {
  class: string;
  response_type: string;
  description: string;
  mcfadden_r2: number | null;
  constant_estimate: number | null;
  constant_se: number | null;
  constant_z: number | null;
  constant_p: number | null;
  linear_estimate: number | null;
  linear_se: number | null;
  linear_z: number | null;
  linear_p: number | null;
  poly_mcfadden_r2?: number | null;
  poly_constant_estimate?: number | null;
  poly_constant_se?: number | null;
  poly_constant_z?: number | null;
  poly_constant_p?: number | null;
  poly_linear_estimate: number | null;
  poly_linear_se?: number | null;
  poly_linear_z?: number | null;
  poly_linear_p: number | null;
  poly_quad_estimate: number | null;
  poly_quad_se?: number | null;
  poly_quad_z?: number | null;
  poly_quad_p: number | null;
}

export interface ModelParamEstimate {
  name: string;
  estimate: number | null;
  se: number | null;
  z: number | null;
  p: number | null;
  ci_lower: number | null;
  ci_upper: number | null;
  ci_method: string;
}

export interface Table2AllModelItem {
  class: string;
  model: string;
  nobs: number;
  minus2logL: number | null;
  aic: number | null;
  bic: number | null;
  params: ModelParamEstimate[];
  max_feeding_rate: number | null;
  clearance_rate: number | null;
}

export interface PairwiseDeltaItem {
  param: string;
  estimate: number | null;
  se: number | null;
  z: number | null;
  p: number | null;
}

export interface Table3AllModelItem {
  comparison: string;
  class1: string;
  class2: string;
  model: string;
  deltas: PairwiseDeltaItem[];
}

export interface Table2Item {
  class: string;
  nobs: number;
  minus2logL: number | null;
  aic: number | null;
  a_estimate: number | null;
  a_se: number | null;
  a_p: number | null;
  a_ci_lower: number | null;
  a_ci_upper: number | null;
  h_estimate: number | null;
  h_se: number | null;
  h_p: number | null;
  h_ci_lower: number | null;
  h_ci_upper: number | null;
  max_feeding_rate: number | null;
  clearance_rate: number | null;
}

export interface Table3Item {
  comparison: string;
  class1: string;
  class2: string;
  Da_estimate: number | null;
  Da_se: number | null;
  Da_z: number | null;
  Da_p: number | null;
  Dh_estimate: number | null;
  Dh_se: number | null;
  Dh_z: number | null;
  Dh_p: number | null;
}

export interface Table4Item {
  class: string;
  rank: number;
  model: string;
  k_params: number;
  minus2logL: number;
  aic: number;
  delta_aic: number;
  akaike_weight: number;
}

export interface PlotData {
  raw_points: Record<string, {
    density: number[];
    eaten: number[];
    alive: number[];
    prop_eaten: number[];
  }>;
  rogers_curves: Record<string, {
    x: number[];
    y: number[];
  }>;
  logistic_trends: Record<string, {
    x: number[];
    y_prop: number[];
    y_prop_poly?: number[] | null;
  }>;
  bootstrap_bands: Record<string, {
    x: number[];
    median: number[];
    lower: number[];
    upper: number[];
  }>;
  multi_model_curves: Record<string, Record<string, {
    x: number[];
    y: number[];
    aic: number;
  }>>;
}

// =============================================================================
// ADVANCED SCIENTIFIC & DESCRIPTIVE ANALYSIS TYPES
// =============================================================================

export interface BasicDescriptiveSummaryRow {
  class: string;
  density: number;
  replicates: number;
  mean_eaten: number;
  median_eaten: number;
  sd_eaten: number;
  se_eaten: number;
  var_eaten: number;
  iqr_eaten: number;
  min_eaten: number;
  max_eaten: number;
  mean_prop_eaten: number;
  sd_prop_eaten: number;
}

export interface BasicDescriptiveResponse {
  supported: boolean;
  total_observations: number;
  total_offered: number;
  total_eaten: number;
  total_alive: number;
  global_consumption_ratio: number;
  is_balanced: boolean;
  min_replicates: number;
  max_replicates: number;
  balance_summary: string;
  replicate_matrix: Record<string, Record<string, number>>;
  densities: number[];
  classes: string[];
  summary_table: BasicDescriptiveSummaryRow[];
}

export interface OverdispersionRow {
  class: string;
  density: number;
  n: number;
  sample_var: number;
  binomial_var: number;
  dispersion_ratio_phi: number;
  diagnosis: string;
}

export interface MarginalConsumptionRow {
  class: string;
  density: number;
  mean_eaten: number;
  proportion_eaten: number;
  delta_density: number;
  delta_eaten: number;
  marginal_gain_slope: number;
  pct_drop_proportion: number;
}

export interface OutlierTrial {
  row_index: number;
  class: string;
  density: number;
  eaten: number;
  iqr_range: string;
  type: string;
}

export interface BoundaryViolation {
  row_index: number;
  class: string;
  density: number;
  eaten: number;
  alive: number;
  violation: string;
}

export interface NormalityRow {
  class: string;
  density: number;
  n: number;
  shapiro_w: number;
  p_value: number;
  skewness: number;
  kurtosis: number;
  is_normal: boolean;
}

export interface ContrastPair {
  comparison: string;
  odds_ratio: number;
  ci_lower: number;
  ci_upper: number;
  p_value: number;
  significant: boolean;
}

export interface AdvancedDiagnosticsResponse {
  supported: boolean;
  mean_phi: number;
  dispersion_summary: string;
  overdispersion_table: OverdispersionRow[];
  marginal_consumption_table: MarginalConsumptionRow[];
  outliers_found: number;
  outlier_trials: OutlierTrial[];
  boundary_violations: BoundaryViolation[];
  normality_table: NormalityRow[];
  contrast_pairs: ContrastPair[];
}

export interface GlobalFTestResponse {
  supported: boolean;
  reason?: string;
  n_total?: number;
  k_groups?: number;
  classes?: string[];
  pooled_params?: {
    a: number;
    h: number;
    ss_resid: number;
    df: number;
    minus2ll: number;
    aic: number;
  };
  unpooled_total?: {
    ss_resid: number;
    df: number;
    minus2ll: number;
  };
  group_stats?: Array<{
    class: string;
    n: number;
    a_est: number;
    h_est: number;
    ss_resid: number;
    minus2logL: number;
  }>;
  f_test?: {
    f_statistic: number;
    df_num: number;
    df_denom: number;
    p_value: number;
    delta_ss: number;
    is_significant: boolean;
  };
  lrt?: {
    chi2_stat: number;
    df: number;
    p_value: number;
  };
  interpretation?: string;
  plot_data?: {
    pooled_curve: { x: number[]; y: number[] };
    unpooled_curves: Record<string, { x: number[]; y: number[] }>;
  };
}

export interface FactorialGLMAnovaRow {
  factor: string;
  deviance: number;
  df: number;
  p_value: number;
  significant: boolean;
}

export interface FactorialGLMCoefRow {
  term: string;
  estimate: number;
  std_error: number;
  z_value: number;
  p_value: number;
  odds_ratio: number;
  or_ci_lower: number;
  or_ci_upper: number;
  significant: boolean;
}

export interface FactorialGLMResponse {
  supported: boolean;
  reason?: string;
  has_class?: boolean;
  mcfadden_r2?: number;
  aic?: number;
  bic?: number;
  residual_deviance?: number;
  null_deviance?: number;
  anova_table?: FactorialGLMAnovaRow[];
  coefficients?: FactorialGLMCoefRow[];
  interpretation?: string;
  plot_data?: {
    interaction_curves: Record<string, { density: number[]; prob_eaten: number[] }>;
  };
}

export interface ThermalTPCDataPoint {
  temp: number;
  a: number;
  a_se: number;
  feed_rate: number;
  fitted_a: number;
  fitted_feed: number;
}

export interface ThermalTPCResponse {
  supported: boolean;
  reason?: string;
  temps?: number[];
  t_opt_a?: number;
  a_max?: number;
  r2_a?: number;
  t_opt_feed?: number;
  feed_max?: number;
  r2_feed?: number;
  interpretation?: string;
  data_points?: ThermalTPCDataPoint[];
  plot_data?: {
    t_grid: number[];
    curve_a: number[];
    curve_feed: number[];
  };
}

export interface FRRRankingItem {
  rank: number;
  class: string;
  a: number;
  a_se: number;
  h: number;
  h_se: number;
  frr: number;
  frr_se: number;
  ci_lower: number;
  ci_upper: number;
  feed_rate: number;
  relative_efficiency_pct: number;
}

export interface FRRResponse {
  supported: boolean;
  ranking_table: FRRRankingItem[];
  best_group: string;
  max_frr: number;
  interpretation: string;
}

export interface GoodnessOfFitDensityBreakdown {
  density: number;
  replicates: number;
  total_observed: number;
  mean_observed: number;
  total_expected: number;
  mean_expected: number;
  chi2_contribution: number;
  pct_residual: number;
}

export interface GoodnessOfFitClassResult {
  class: string;
  chi2_stat: number;
  df: number;
  p_value: number;
  is_valid_fit: boolean;
  r2: number;
  rmse: number;
  mae: number;
  density_breakdown: GoodnessOfFitDensityBreakdown[];
}

export interface GoodnessOfFitResponse {
  supported: boolean;
  overall_chi2: number;
  overall_df: number;
  overall_p: number;
  is_valid_fit: boolean;
  results_by_class: Record<string, GoodnessOfFitClassResult>;
  interpretation: string;
}

export interface AnalysisResponse {
  status: string;
  classes: string[];
  total_observations: number;
  table1_logistic: Table1Item[];
  table2_parameters: Table2Item[];
  table2_all_models?: Table2AllModelItem[];
  table3_pairwise: Table3Item[];
  table3_all_models?: Table3AllModelItem[];
  table4_models: Table4Item[];
  plot_data: PlotData;
  basic_descriptive?: BasicDescriptiveResponse;
  advanced_diagnostics?: AdvancedDiagnosticsResponse;
  global_f_test?: GlobalFTestResponse;
  factorial_glm?: FactorialGLMResponse;
  thermal_tpc?: ThermalTPCResponse;
  frr_analysis?: FRRResponse;
  goodness_of_fit?: GoodnessOfFitResponse;
}
