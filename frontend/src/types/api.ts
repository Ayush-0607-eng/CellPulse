export type TaskName = "SOH" | "RUL";

export interface HealthResponse {
  status: string;
  version: string;
  models_loaded: boolean;
  anomaly_detector_loaded: boolean;
  issues: string[];
}

export interface FeatureRange {
  min: number;
  max: number;
  median: number;
}

export interface ModelsTaskInfo {
  selected_model: string;
  selection_rule: string;
  features: string[];
  feature_labels: Record<string, string>;
  feature_ranges: Record<string, FeatureRange>;
  train_batteries: string[];
  holdout_battery: string;
  holdout_rmse_of_selected: number;
  unit: string;
  metric_unit: string;
  models: string[];
}

export interface ModelsResponse {
  generated_at: string;
  library_versions: Record<string, string>;
  end_of_life_soh_percent: number;
  tasks: Record<TaskName, ModelsTaskInfo>;
  anomaly_detector: { file: string; flagged_cycles: number; total_cycles: number } | null;
}

export interface RegressionMetrics {
  mae: number;
  mse: number;
  rmse: number;
  r2: number;
}

export interface TopConfiguration {
  rank: number;
  params: Record<string, string | number | null>;
  cv_rmse: number;
  train_rmse: number;
}

export interface ComparisonEntry {
  model: string;
  baseline_cv_rmse: number;
  tuned_cv_rmse: number;
  baseline_train: RegressionMetrics;
  baseline_test: RegressionMetrics;
  tuned_train: RegressionMetrics;
  tuned_test: RegressionMetrics;
  best_params: Record<string, string | number | null>;
  top_configurations: TopConfiguration[];
  leave_one_battery_out_rmse?: Record<string, number>;
  overfitting_gap_rmse?: number;
}

export interface ImportanceItem {
  feature: string;
  label: string;
  mean_abs_shap: number;
}

export interface TaskMetrics {
  task: TaskName;
  unit: string;
  metric_unit: string;
  selected_model: string;
  selection_rule: string;
  features: string[];
  feature_labels: Record<string, string>;
  train_batteries: string[];
  holdout_battery: string;
  train_rows: number;
  test_rows: number;
  comparison: ComparisonEntry[];
  global_shap_importance: ImportanceItem[];
  shap_base_value: number;
  holdout_rmse_of_selected: number;
}

export interface MetricsResponse {
  tasks: Record<TaskName, TaskMetrics>;
}

export interface HoldoutPredictions {
  battery_id: string;
  cycles: number[];
  actual: number[];
  predictions: Record<string, number[]>;
}

export interface BatterySummary {
  battery_id: string;
  total_records: number;
  charge_cycles: number;
  discharge_cycles: number;
  impedance_cycles: number;
  initial_capacity_ah: number;
  final_capacity_ah: number;
  min_capacity_ah: number;
  reference_capacity_ah: number;
  end_of_life_cycle: number | null;
  censored: boolean;
  observed_cycles: number;
  ambient_temperature_c: number[];
  median_sampling_interval_s: number;
  cleaning: { rows_in: number; missing_values: number; duplicate_rows: number; invalid_measurements: number; rows_out: number };
}

export interface SecondaryDataset {
  name: string;
  portal: string;
  expected_files: string[];
  files_present: string[];
  acquired: boolean;
  ingestion_implemented: boolean;
  note: string;
}

export interface DatasetsResponse {
  primary_dataset: {
    name: string;
    source_page: string;
    cells_used: string[];
    total_discharge_cycles: number;
    holdout_cell: string;
    end_of_life_soh_percent: number;
    per_battery: Record<string, BatterySummary>;
    cycle_table_validation: Record<string, number | boolean>;
  };
  secondary_dataset: SecondaryDataset;
  acquisition: { status: string; source: string };
  columns: string[];
}

export interface BatteryTrend {
  cycle: number[];
  capacity_ah: number[];
  soh_percent: number[];
  max_temperature: number[];
  mean_voltage: number[];
}

export type TrendsResponse = Record<string, BatteryTrend>;

export interface DescriptiveRow {
  count: number | null;
  mean: number | null;
  std: number | null;
  min: number | null;
  "25%": number | null;
  "50%": number | null;
  "75%": number | null;
  max: number | null;
}

export interface EdaResponse {
  descriptive_statistics: Record<string, DescriptiveRow>;
  outlier_analysis: Record<string, { iqr_outliers: number; z_score_outliers: number }>;
  missing_values: Record<string, number>;
  correlation_with_soh: Record<string, number>;
}

export interface CycleCurve {
  cycle_number: number;
  time_s: number[];
  voltage_v: number[];
  current_a: number[];
  temperature_c: number[];
}

export type CurvesResponse = Record<string, { discharge: CycleCurve[]; charge: CycleCurve[] }>;

export interface AnomalyReport {
  method: string;
  contamination: number;
  total_cycles: number;
  flagged_cycles: number;
  flagged_by_battery: Record<string, number>;
  caveat: string;
  flagged: {
    battery_id: string;
    cycle_number: number;
    anomaly_score: number;
    soh_percent: number;
    top_deviations: { feature: string; value: number; robust_z_score: number }[];
  }[];
}

export interface ExampleRow {
  id: string;
  label: string;
  source: string;
  actual_soh_percent: number;
  actual_rul_cycles: number | null;
  soh_input: Record<string, number>;
  rul_input: Record<string, number>;
  anomaly_input: Record<string, number>;
}

export interface Contribution {
  feature: string;
  label: string;
  value: number;
  shap_value: number;
}

export interface SohPrediction {
  predicted_soh_percent: number;
  health_category: string;
  category_description: string;
  inputs: Record<string, number>;
  model_name: string;
  holdout_rmse_percentage_points: number;
  explanation: Contribution[];
  warnings: string[];
}

export interface RulPrediction {
  predicted_remaining_cycles: number;
  raw_model_output: number;
  current_soh_percent: number;
  end_of_life_threshold_percent: number;
  degradation_rate_percent_per_cycle: number;
  indicative_range_cycles: [number, number];
  model_name: string;
  holdout_rmse_cycles: number;
  limitations: string[];
  warnings: string[];
}

export interface AnomalyPrediction {
  is_anomalous: boolean;
  anomaly_score: number;
  interpretation: string;
  top_deviations: { feature: string; label: string; value: number; robust_z_score: number }[];
  caveat: string;
}

export interface ExplainResponse {
  task: TaskName;
  model_name: string;
  prediction: number;
  base_value: number;
  contributions: Contribution[];
  method: string;
}
