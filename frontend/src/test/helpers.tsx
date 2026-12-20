import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import App from "../App";
import { ThemeProvider } from "../contexts/ThemeContext";
import { ToastProvider } from "../contexts/ToastContext";

type Handler = (init?: RequestInit) => { status?: number; body: unknown };

export function mockApi(routes: Record<string, Handler>) {
  const calls: { path: string; init?: RequestInit }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input);
    calls.push({ path, init });
    const handler = routes[path];
    if (!handler) return new Response(JSON.stringify({ error: { code: "not_found", message: "Unmocked route" } }), { status: 404 });
    const { status = 200, body } = handler(init);
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

export function renderApp(route = "/") {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={[route]}>
          <App />
        </MemoryRouter>
      </ToastProvider>
    </ThemeProvider>,
  );
}

const metrics = { mae: 1, mse: 2, rmse: 1.5, r2: 0.9 };
const entry = (model: string) => ({
  model,
  baseline_cv_rmse: 5,
  tuned_cv_rmse: 4,
  baseline_train: metrics,
  baseline_test: metrics,
  tuned_train: metrics,
  tuned_test: metrics,
  best_params: {},
  top_configurations: [],
});
const taskMetrics = (task: string, model: string) => ({
  task,
  unit: task === "SOH" ? "SOH (%)" : "RUL (cycles)",
  metric_unit: task === "SOH" ? "percentage points" : "cycles",
  selected_model: model,
  selection_rule: "rule",
  features: [],
  feature_labels: {},
  train_batteries: ["B0005"],
  holdout_battery: "B0007",
  train_rows: 10,
  test_rows: 5,
  comparison: [entry(model)],
  global_shap_importance: [{ feature: "a", label: "Feature A", mean_abs_shap: 1.2 }],
  shap_base_value: 80,
  holdout_rmse_of_selected: 1.5,
});

export const fixtures = {
  datasets: {
    primary_dataset: {
      name: "NASA Test Dataset",
      source_page: "https://example.org",
      cells_used: ["B0005", "B0007"],
      total_discharge_cycles: 336,
      holdout_cell: "B0007",
      end_of_life_soh_percent: 80,
      per_battery: {},
      cycle_table_validation: {},
    },
    secondary_dataset: { name: "Severson", portal: "", expected_files: [], files_present: [], acquired: false, ingestion_implemented: false, note: "not acquired" },
    acquisition: { status: "already_present", source: "local" },
    columns: [],
  },
  metrics: { tasks: { SOH: taskMetrics("SOH", "Ridge Regression"), RUL: taskMetrics("RUL", "Support Vector Regression") } },
  trends: { B0005: { cycle: [1, 2], capacity_ah: [1.8, 1.7], soh_percent: [100, 94], max_temperature: [35, 36], mean_voltage: [3.5, 3.5] } },
  models: { generated_at: "", library_versions: {}, end_of_life_soh_percent: 80, tasks: {}, anomaly_detector: null },
  example: {
    id: "ex-1",
    label: "B0007 (held-out cell), cycle 90",
    source: "real",
    actual_soh_percent: 89.8,
    actual_rul_cycles: 35,
    soh_input: {
      cycle_number: 90, discharge_duration_s: 3000, mean_voltage: 3.5, min_voltage: 2.2, voltage_std: 0.27, mean_current: -2, mean_temperature: 32,
      max_temperature: 38, temperature_rise: 14, charge_duration_s: 9000, charge_mean_temperature: 24, charge_max_temperature: 25,
    },
    rul_input: {
      cycle_number: 90, current_capacity_ah: 1.7, reference_capacity_ah: 1.9, previous_capacity_ah: 1.71, rolling_mean_capacity_ah: 1.72,
      capacity_five_cycles_ago_ah: 1.75, mean_temperature: 32, max_temperature: 38, discharge_duration_s: 3000,
    },
    anomaly_input: {},
  },
  sohPrediction: {
    predicted_soh_percent: 84.04,
    health_category: "Good",
    category_description: "Moderate capacity fade.",
    inputs: {},
    model_name: "Ridge Regression",
    holdout_rmse_percentage_points: 3.97,
    explanation: [{ feature: "mean_voltage", label: "Mean discharge voltage (V)", value: 3.5, shap_value: 3.2 }],
    warnings: ["Voltage lies outside the training range."],
  },
  rulPrediction: {
    predicted_remaining_cycles: 18,
    raw_model_output: 17.9,
    current_soh_percent: 89.5,
    end_of_life_threshold_percent: 80,
    degradation_rate_percent_per_cycle: 0.5,
    indicative_range_cycles: [0, 40],
    model_name: "Support Vector Regression",
    holdout_rmse_cycles: 22.3,
    limitations: ["An estimate, not a failure date."],
    warnings: [],
  },
};

export const overviewRoutes = (): Record<string, Handler> => ({
  "/api/datasets": () => ({ body: fixtures.datasets }),
  "/api/metrics": () => ({ body: fixtures.metrics }),
  "/api/datasets/trends": () => ({ body: fixtures.trends }),
  "/api/models": () => ({ body: fixtures.models }),
});
