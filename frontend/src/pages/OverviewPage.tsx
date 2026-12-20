import { ArrowRight, CheckCircle2, CircleSlash } from "lucide-react";
import { Link } from "react-router-dom";
import DegradationChart from "../charts/DegradationChart";
import Magnetic from "../components/Magnetic";
import { Badge, Card, FigureImage, PageHeader, StatTile } from "../components/Primitives";
import SkeletonHandoff, { SkeletonBlock } from "../components/SkeletonHandoff";
import { ErrorState } from "../components/States";
import VelocityTilt from "../components/VelocityTilt";
import { useResource } from "../hooks/useResource";
import { api } from "../services/api";
import { fixed, formatNumber } from "../utils/format";

function StatsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" role="status" aria-label="Loading statistics">
      {[0, 1, 2, 3].map((item) => (
        <SkeletonBlock key={item} className="h-24" />
      ))}
    </div>
  );
}

export default function OverviewPage() {
  const datasets = useResource(api.datasets);
  const metrics = useResource(api.metrics);
  const trends = useResource(api.trends);
  const models = useResource(api.models);

  const dataset = datasets.data?.primary_dataset;
  const secondary = datasets.data?.secondary_dataset;

  return (
    <>
      <PageHeader
        title="EV Battery Intelligence"
        description="Machine Learning-Based Battery Health and Remaining Useful Life Prediction System. Every number on this dashboard is read from processed NASA data and saved evaluation results."
        actions={
          <Magnetic>
            <Link to="/health" className="btn-primary">
              Try a prediction <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Magnetic>
        }
      />

      <section aria-label="Key statistics" className="mb-6">
        {datasets.error ? (
          <ErrorState error={datasets.error} onRetry={datasets.reload} />
        ) : (
          <SkeletonHandoff loading={datasets.loading || metrics.loading} skeleton={<StatsSkeleton />}>
            {dataset && metrics.data && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <VelocityTilt>
                  <StatTile label="Battery cells evaluated" value={String(dataset.cells_used.length)} hint={`${dataset.cells_used.join(", ")}; ${dataset.holdout_cell} held out for testing`} />
                </VelocityTilt>
                <VelocityTilt>
                  <StatTile label="Discharge cycles" value={formatNumber(dataset.total_discharge_cycles, 0)} hint="Cycle-level records after cleaning" />
                </VelocityTilt>
                <VelocityTilt>
                  <StatTile label="SOH error (held-out cell)" value={`${fixed(metrics.data.tasks.SOH.holdout_rmse_of_selected, 2)} pp`} hint={`RMSE, ${metrics.data.tasks.SOH.selected_model}`} />
                </VelocityTilt>
                <VelocityTilt>
                  <StatTile label="RUL error (held-out cell)" value={`${fixed(metrics.data.tasks.RUL.holdout_rmse_of_selected, 1)} cycles`} hint={`RMSE, ${metrics.data.tasks.RUL.selected_model}`} />
                </VelocityTilt>
              </div>
            )}
          </SkeletonHandoff>
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card title="Battery degradation trends" subtitle="State of Health by discharge cycle; the dashed line marks the 80% end-of-life threshold.">
          {trends.error ? (
            <ErrorState error={trends.error} onRetry={trends.reload} />
          ) : (
            <SkeletonHandoff loading={trends.loading} skeleton={<SkeletonBlock className="h-80" />}>
              {trends.data && <DegradationChart trends={trends.data} metric="soh_percent" />}
            </SkeletonHandoff>
          )}
        </Card>

        <Card title="Available datasets">
          {datasets.error ? (
            <p className="text-sm text-muted">Dataset information unavailable.</p>
          ) : (
            <SkeletonHandoff loading={datasets.loading} skeleton={<SkeletonBlock className="h-56" />}>
              {dataset && secondary && (
                <ul className="space-y-4 text-sm">
                  <li className="flex gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-good" aria-hidden />
                    <div>
                      <p className="font-medium">{dataset.name}</p>
                      <p className="text-muted">Primary dataset · {dataset.cells_used.length} cells · in use</p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <CircleSlash className="mt-0.5 h-5 w-5 shrink-0 text-warn" aria-hidden />
                    <div>
                      <p className="font-medium">{secondary.name}</p>
                      <p className="text-muted">Secondary dataset · {secondary.acquired ? "files present" : "not acquired"} · not used for reported results</p>
                    </div>
                  </li>
                </ul>
              )}
            </SkeletonHandoff>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Trained models" subtitle="Selected by grouped cross-validation, evaluated on an unseen battery.">
          {metrics.error ? (
            <ErrorState error={metrics.error} onRetry={metrics.reload} />
          ) : (
            <SkeletonHandoff loading={metrics.loading || models.loading} skeleton={<SkeletonBlock className="h-40" />}>
              {metrics.data && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="text-xs uppercase text-muted">
                      <tr>
                        <th className="table-cell">Task</th>
                        <th className="table-cell">Selected model</th>
                        <th className="table-cell">MAE</th>
                        <th className="table-cell">RMSE</th>
                        <th className="table-cell">R²</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(["SOH", "RUL"] as const).map((task) => {
                        const info = metrics.data!.tasks[task];
                        const entry = info.comparison.find((item) => item.model === info.selected_model)!;
                        return (
                          <tr key={task} className="border-t border-line/40">
                            <td className="table-cell font-medium">{task}</td>
                            <td className="table-cell">{info.selected_model}</td>
                            <td className="table-cell tabular-nums">{fixed(entry.tuned_test.mae, 2)}</td>
                            <td className="table-cell tabular-nums">{fixed(entry.tuned_test.rmse, 2)}</td>
                            <td className="table-cell tabular-nums">{fixed(entry.tuned_test.r2, 3)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <Badge tone="muted">6 algorithms per task</Badge> Linear, Ridge, Lasso, Random Forest, SVR, XGBoost + isolation-forest anomaly detector.
                  </p>
                </div>
              )}
            </SkeletonHandoff>
          )}
        </Card>

        <Card title="Anomaly detection overview">
          <FigureImage src={api.figureUrl("anomaly_detection.png")} alt="Capacity, voltage and temperature scatter plots with Isolation Forest flagged cycles highlighted" caption="Isolation Forest flags statistically unusual cycles; it does not diagnose failures." />
        </Card>
      </div>

      <div className="mt-6">
        <Card title="Capacity degradation across cells">
          <FigureImage src={api.figureUrl("capacity_degradation.png")} alt="Discharge capacity and State of Health versus cycle for all four cells" />
        </Card>
      </div>
    </>
  );
}
