import type {
  AnomalyPrediction,
  AnomalyReport,
  CurvesResponse,
  DatasetsResponse,
  EdaResponse,
  ExampleRow,
  ExplainResponse,
  HealthResponse,
  HoldoutPredictions,
  MetricsResponse,
  ModelsResponse,
  RulPrediction,
  SohPrediction,
  TaskName,
  TrendsResponse,
} from "../types/api";

const BASE_URL: string = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";

export interface FieldIssue {
  field: string;
  message: string;
}

export class ApiError extends Error {
  status: number;
  code: string;
  issues: FieldIssue[];

  constructor(status: number, code: string, message: string, issues: FieldIssue[] = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.issues = issues;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, init);
  } catch {
    throw new ApiError(0, "network_error", "Cannot reach the API. Check that the backend is running.");
  }
  if (!response.ok) {
    let code = "http_error";
    let message = `Request failed with status ${response.status}`;
    let issues: FieldIssue[] = [];
    try {
      const body = await response.json();
      code = body?.error?.code ?? code;
      message = body?.error?.message ?? message;
      if (Array.isArray(body?.error?.details)) issues = body.error.details as FieldIssue[];
    } catch {
      issues = [];
    }
    throw new ApiError(response.status, code, message, issues);
  }
  return (await response.json()) as T;
}

const post = <T>(path: string, body: unknown) =>
  request<T>(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const api = {
  health: () => request<HealthResponse>("/api/health"),
  models: () => request<ModelsResponse>("/api/models"),
  datasets: () => request<DatasetsResponse>("/api/datasets"),
  trends: () => request<TrendsResponse>("/api/datasets/trends"),
  eda: () => request<EdaResponse>("/api/datasets/eda"),
  curves: () => request<CurvesResponse>("/api/datasets/curves"),
  metrics: () => request<MetricsResponse>("/api/metrics"),
  holdoutPredictions: (task: TaskName) => request<HoldoutPredictions>(`/api/metrics/predictions/${task.toLowerCase()}`),
  anomalies: () => request<AnomalyReport>("/api/anomalies"),
  examples: () => request<{ examples: ExampleRow[] }>("/api/examples"),
  predictSoh: (payload: Record<string, number>) => post<SohPrediction>("/api/predict/soh", payload),
  predictRul: (payload: Record<string, number>) => post<RulPrediction>("/api/predict/rul", payload),
  predictAnomaly: (payload: Record<string, number>) => post<AnomalyPrediction>("/api/predict/anomaly", payload),
  explain: (task: TaskName, input: Record<string, number>) =>
    post<ExplainResponse>("/api/explain", task === "SOH" ? { task, soh_input: input } : { task, rul_input: input }),
  figureUrl: (name: string) => `${BASE_URL}/api/figures/${name}`,
};
