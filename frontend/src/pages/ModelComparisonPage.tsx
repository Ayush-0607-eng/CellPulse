import { useState } from "react";
import ActualPredictedChart from "../charts/ActualPredictedChart";
import ModelBarChart, { type BarMetric } from "../charts/ModelBarChart";
import { Badge, Card, FigureImage, PageHeader, Segmented } from "../components/Primitives";
import SkeletonHandoff, { SkeletonBlock } from "../components/SkeletonHandoff";
import { ErrorState } from "../components/States";
import { useResource } from "../hooks/useResource";
import { api } from "../services/api";
import type { TaskName } from "../types/api";
import { fixed } from "../utils/format";

function TaskView({ task }: { task: TaskName }) {
  const metrics = useResource(api.metrics);
  const predictions = useResource(() => api.holdoutPredictions(task));
  const [barMetric, setBarMetric] = useState<BarMetric>("test");
  const [chosen, setChosen] = useState<string[] | null>(null);

  if (metrics.error) return <ErrorState error={metrics.error} onRetry={metrics.reload} />;
  const info = metrics.data?.tasks[task];
  const unit = info?.metric_unit ?? "";
  const selected = chosen ?? (info ? [info.selected_model] : []);

  const toggleModel = (model: string) => {
    const base = chosen ?? selected;
    setChosen(base.includes(model) ? base.filter((item) => item !== model) : [...base, model]);
  };

  return (
    <SkeletonHandoff loading={metrics.loading} skeleton={<SkeletonBlock className="h-96" />}>
      {info && (
        <div className="space-y-6">
          <Card title="Evaluation protocol">
            <p className="text-sm text-muted">
              Trained on cells {info.train_batteries.join(", ")} ({info.train_rows} rows), tested on unseen cell {info.holdout_battery} ({info.test_rows} rows). Hyperparameters were tuned with grouped cross-validation (one fold per cell) on training cells only. Selected model: <Badge>{info.selected_model}</Badge>
            </p>
            <p className="mt-2 text-xs text-muted">{info.selection_rule}</p>
          </Card>

          <Card title="Model comparison" subtitle={`Held-out errors are in ${unit}. The mean predictor is a reference, not one of the six algorithms.`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="text-xs uppercase text-muted">
                  <tr>
                    <th className="table-cell">Model</th>
                    <th className="table-cell">CV RMSE (base → tuned)</th>
                    <th className="table-cell">Test MAE</th>
                    <th className="table-cell">Test MSE</th>
                    <th className="table-cell">Test RMSE (base → tuned)</th>
                    <th className="table-cell">Test R²</th>
                    <th className="table-cell">Train RMSE</th>
                  </tr>
                </thead>
                <tbody>
                  {info.comparison.map((entry) => (
                    <tr key={entry.model} className={`border-t border-line/40 ${entry.model === info.selected_model ? "bg-brand/10" : ""}`}>
                      <td className="table-cell font-medium">
                        {entry.model} {entry.model === info.selected_model && <Badge tone="good">selected</Badge>}
                      </td>
                      <td className="table-cell tabular-nums">
                        {fixed(entry.baseline_cv_rmse)} → {fixed(entry.tuned_cv_rmse)}
                      </td>
                      <td className="table-cell tabular-nums">{fixed(entry.tuned_test.mae)}</td>
                      <td className="table-cell tabular-nums">{fixed(entry.tuned_test.mse)}</td>
                      <td className="table-cell tabular-nums">
                        {fixed(entry.baseline_test.rmse)} → {fixed(entry.tuned_test.rmse)}
                      </td>
                      <td className="table-cell tabular-nums">{fixed(entry.tuned_test.r2, 3)}</td>
                      <td className="table-cell tabular-nums">{fixed(entry.tuned_train.rmse)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted">A large gap between train and test RMSE indicates overfitting, which is expected with only three training cells.</p>
          </Card>

          <Card title="Baseline versus optimised" action={<Segmented label="Metric" value={barMetric} onChange={setBarMetric} options={[{ value: "test", label: "Held-out" }, { value: "cv", label: "Grouped CV" }]} />}>
            <ModelBarChart entries={info.comparison} metric={barMetric} unit={unit} />
          </Card>

          <Card title="Actual versus predicted on the held-out cell" subtitle="Toggle models to compare them.">
            <div className="mb-4 flex flex-wrap gap-2">
              {info.comparison.map((entry) => (
                <button key={entry.model} type="button" aria-pressed={selected.includes(entry.model)} onClick={() => toggleModel(entry.model)} className={`rounded-full border px-3 py-1 text-xs font-medium ${selected.includes(entry.model) ? "border-brand bg-brand/15 text-brand" : "border-line/70 text-muted hover:text-ink"}`}>
                  {entry.model}
                </button>
              ))}
            </div>
            {predictions.error ? (
              <ErrorState error={predictions.error} onRetry={predictions.reload} />
            ) : (
              <SkeletonHandoff loading={predictions.loading} skeleton={<SkeletonBlock className="h-80" />}>
                {predictions.data && <ActualPredictedChart data={predictions.data} models={selected} unit={info.unit} />}
              </SkeletonHandoff>
            )}
          </Card>

          <Card title="Hyperparameter search and robustness" subtitle="Best configuration per model and leave-one-cell-out RMSE (hyperparameters were tuned on the three training cells, so the training-cell columns are slightly optimistic).">
            <div className="space-y-3">
              {info.comparison
                .filter((entry) => entry.top_configurations.length > 0)
                .map((entry) => (
                  <details key={entry.model} className="rounded-xl border border-line/50 p-3">
                    <summary className="cursor-pointer text-sm font-medium">
                      {entry.model} · best CV RMSE {fixed(entry.tuned_cv_rmse)} · overfitting gap {fixed(entry.overfitting_gap_rmse)}
                    </summary>
                    <div className="mt-3 grid gap-3 text-xs md:grid-cols-2">
                      <div>
                        <p className="mb-1 font-semibold">Best parameters</p>
                        <pre className="overflow-x-auto rounded-lg bg-raised/60 p-2">{JSON.stringify(entry.best_params, null, 2)}</pre>
                      </div>
                      <div>
                        <p className="mb-1 font-semibold">Leave-one-cell-out RMSE</p>
                        <ul className="space-y-0.5">
                          {Object.entries(entry.leave_one_battery_out_rmse ?? {}).map(([cell, value]) => (
                            <li key={cell} className="flex justify-between border-b border-line/30">
                              <span>{cell}</span>
                              <span className="tabular-nums">{fixed(value)}</span>
                            </li>
                          ))}
                        </ul>
                        <p className="mb-1 mt-3 font-semibold">Top configurations (CV vs train RMSE)</p>
                        <ul className="space-y-0.5">
                          {entry.top_configurations.map((config) => (
                            <li key={config.rank} className="flex justify-between border-b border-line/30">
                              <span>#{config.rank}</span>
                              <span className="tabular-nums">
                                {fixed(config.cv_rmse)} / {fixed(config.train_rmse)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </details>
                ))}
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <FigureImage src={api.figureUrl(`${task.toLowerCase()}_actual_vs_predicted.png`)} alt={`${task} actual versus predicted for all models`} caption="Actual vs predicted (generated by the training pipeline)" />
            <FigureImage src={api.figureUrl(`${task.toLowerCase()}_residuals.png`)} alt={`${task} residual plots per model`} caption="Residual plots (generated by the training pipeline)" />
          </div>
        </div>
      )}
    </SkeletonHandoff>
  );
}

export default function ModelComparisonPage() {
  const [task, setTask] = useState<TaskName>("SOH");
  return (
    <>
      <PageHeader title="Model Comparison" description="Six regression algorithms per task, each with a default baseline and a tuned version, evaluated on a battery cell the models never saw." actions={<Segmented label="Task" value={task} onChange={setTask} options={[{ value: "SOH", label: "State of Health" }, { value: "RUL", label: "Remaining Life" }]} />} />
      <TaskView key={task} task={task} />
    </>
  );
}
