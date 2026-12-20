import { useMemo, useState } from "react";
import CurveChart, { SIGNAL_LABELS, type Signal } from "../charts/CurveChart";
import DegradationChart, { type TrendMetric } from "../charts/DegradationChart";
import { Badge, Card, FigureImage, PageHeader, Segmented } from "../components/Primitives";
import SearchExpand from "../components/SearchExpand";
import SkeletonHandoff, { SkeletonBlock } from "../components/SkeletonHandoff";
import { EmptyState, ErrorState } from "../components/States";
import { useResource } from "../hooks/useResource";
import { api } from "../services/api";
import { fixed, formatNumber } from "../utils/format";

export default function DatasetExplorerPage() {
  const datasets = useResource(api.datasets);
  const eda = useResource(api.eda);
  const trends = useResource(api.trends);
  const curves = useResource(api.curves);
  const anomalies = useResource(api.anomalies);
  const [search, setSearch] = useState("");
  const [metric, setMetric] = useState<TrendMetric>("capacity_ah");
  const [battery, setBattery] = useState("B0005");
  const [kind, setKind] = useState<"discharge" | "charge">("discharge");
  const [signal, setSignal] = useState<Signal>("voltage_v");
  const [anomalyCell, setAnomalyCell] = useState("all");

  const rows = useMemo(() => {
    const stats = eda.data?.descriptive_statistics ?? {};
    const needle = search.trim().toLowerCase();
    return Object.entries(stats).filter(([name]) => name.toLowerCase().includes(needle));
  }, [eda.data, search]);

  const dataset = datasets.data?.primary_dataset;
  const flagged = (anomalies.data?.flagged ?? []).filter((item) => anomalyCell === "all" || item.battery_id === anomalyCell);
  const cells = dataset?.cells_used ?? [];

  return (
    <>
      <PageHeader title="Dataset Explorer" description="Inspect the NASA battery aging data: cell metadata, cleaning results, feature statistics, raw cycle curves, degradation trends and flagged anomalies." />
      <div className="space-y-6">
        <Card title="Dataset information" subtitle={dataset ? `${dataset.name}. Raw files are read from data/raw/nasa; cycles are discharges at 2 A, 24 °C.` : undefined}>
          {datasets.error ? (
            <ErrorState error={datasets.error} onRetry={datasets.reload} />
          ) : (
            <SkeletonHandoff loading={datasets.loading} skeleton={<SkeletonBlock className="h-48" />}>
              {dataset && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="text-xs uppercase text-muted">
                      <tr>
                        {["Cell", "Discharges", "Charges", "Impedance", "Reference Ah", "Final Ah", "EOL cycle (80%)", "Rows removed"].map((heading) => (
                          <th key={heading} className="table-cell">
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {Object.values(dataset.per_battery).map((cell) => (
                        <tr key={cell.battery_id} className="border-t border-line/40">
                          <td className="table-cell font-medium">
                            {cell.battery_id} {cell.battery_id === dataset.holdout_cell && <Badge tone="warn">test</Badge>}
                          </td>
                          <td className="table-cell tabular-nums">{cell.discharge_cycles}</td>
                          <td className="table-cell tabular-nums">{cell.charge_cycles}</td>
                          <td className="table-cell tabular-nums">{cell.impedance_cycles}</td>
                          <td className="table-cell tabular-nums">{fixed(cell.reference_capacity_ah, 3)}</td>
                          <td className="table-cell tabular-nums">{fixed(cell.final_capacity_ah, 3)}</td>
                          <td className="table-cell tabular-nums">{cell.end_of_life_cycle ?? "not reached"}</td>
                          <td className="table-cell tabular-nums">{cell.cleaning.rows_in - cell.cleaning.rows_out}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-3 text-xs text-muted">Rows removed are sample-level readings that were missing or physically impossible (for example a cell voltage near 8 V). Legitimate extreme readings are kept.</p>
                </div>
              )}
            </SkeletonHandoff>
          )}
        </Card>

        <Card title="Columns and descriptive statistics" action={<SearchExpand value={search} onChange={setSearch} label="Search columns" placeholder="Filter columns…" />}>
          {eda.error ? (
            <ErrorState error={eda.error} onRetry={eda.reload} />
          ) : (
            <SkeletonHandoff loading={eda.loading} skeleton={<SkeletonBlock className="h-64" />}>
              {rows.length === 0 ? (
                <EmptyState title="No columns match your search">Try a different keyword.</EmptyState>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="text-xs uppercase text-muted">
                      <tr>
                        {["Column", "Count", "Mean", "Std", "Min", "Median", "Max", "IQR outliers", "|z|>3", "Corr. with SOH"].map((heading) => (
                          <th key={heading} className="table-cell">
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(([name, row]) => (
                        <tr key={name} className="border-t border-line/40">
                          <td className="table-cell font-mono text-xs">{name}</td>
                          <td className="table-cell tabular-nums">{formatNumber(row.count, 0)}</td>
                          <td className="table-cell tabular-nums">{fixed(row.mean, 3)}</td>
                          <td className="table-cell tabular-nums">{fixed(row.std, 3)}</td>
                          <td className="table-cell tabular-nums">{fixed(row.min, 3)}</td>
                          <td className="table-cell tabular-nums">{fixed(row["50%"], 3)}</td>
                          <td className="table-cell tabular-nums">{fixed(row.max, 3)}</td>
                          <td className="table-cell tabular-nums">{eda.data?.outlier_analysis[name]?.iqr_outliers ?? "—"}</td>
                          <td className="table-cell tabular-nums">{eda.data?.outlier_analysis[name]?.z_score_outliers ?? "—"}</td>
                          <td className="table-cell tabular-nums">{fixed(eda.data?.correlation_with_soh[name], 2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-3 text-xs text-muted">Outliers are reported, not deleted: extreme values in aged cells are real behaviour. Missing values in the cycle table: {Object.keys(eda.data?.missing_values ?? {}).length === 0 ? "none" : JSON.stringify(eda.data?.missing_values)}.</p>
                </div>
              )}
            </SkeletonHandoff>
          )}
        </Card>

        <Card title="Degradation trends" action={<Segmented label="Trend metric" value={metric} onChange={setMetric} options={[{ value: "capacity_ah", label: "Capacity" }, { value: "soh_percent", label: "SOH" }, { value: "max_temperature", label: "Max temp" }, { value: "mean_voltage", label: "Mean volt." }]} />}>
          {trends.error ? (
            <ErrorState error={trends.error} onRetry={trends.reload} />
          ) : (
            <SkeletonHandoff loading={trends.loading} skeleton={<SkeletonBlock className="h-80" />}>
              {trends.data && <DegradationChart trends={trends.data} metric={metric} />}
            </SkeletonHandoff>
          )}
        </Card>

        <Card
          title="Cycle curves"
          subtitle="Sampled cycles from the start to the end of each cell's life (downsampled for display)."
          action={
            <div className="flex flex-wrap gap-2">
              <select aria-label="Battery cell" value={battery} onChange={(event) => setBattery(event.target.value)} className="input-base !w-auto">
                {(cells.length ? cells : ["B0005"]).map((cell) => (
                  <option key={cell} value={cell}>
                    {cell}
                  </option>
                ))}
              </select>
              <Segmented label="Cycle type" value={kind} onChange={setKind} options={[{ value: "discharge", label: "Discharge" }, { value: "charge", label: "Charge" }]} />
              <select aria-label="Signal" value={signal} onChange={(event) => setSignal(event.target.value as Signal)} className="input-base !w-auto">
                {(Object.keys(SIGNAL_LABELS) as Signal[]).map((item) => (
                  <option key={item} value={item}>
                    {SIGNAL_LABELS[item]}
                  </option>
                ))}
              </select>
            </div>
          }
        >
          {curves.error ? (
            <ErrorState error={curves.error} onRetry={curves.reload} />
          ) : (
            <SkeletonHandoff loading={curves.loading} skeleton={<SkeletonBlock className="h-80" />}>
              {curves.data?.[battery]?.[kind]?.length ? <CurveChart curves={curves.data[battery][kind]} signal={signal} /> : <EmptyState title="No curves available" />}
            </SkeletonHandoff>
          )}
        </Card>

        <Card
          title="Flagged anomalies (Isolation Forest)"
          subtitle={anomalies.data?.caveat}
          action={
            <select aria-label="Filter anomalies by cell" value={anomalyCell} onChange={(event) => setAnomalyCell(event.target.value)} className="input-base !w-auto">
              <option value="all">All cells</option>
              {cells.map((cell) => (
                <option key={cell} value={cell}>
                  {cell}
                </option>
              ))}
            </select>
          }
        >
          {anomalies.error ? (
            <ErrorState error={anomalies.error} onRetry={anomalies.reload} />
          ) : (
            <SkeletonHandoff loading={anomalies.loading} skeleton={<SkeletonBlock className="h-48" />}>
              {anomalies.data && (
                <>
                  <p className="mb-3 text-sm text-muted">
                    {anomalies.data.flagged_cycles} of {anomalies.data.total_cycles} cycles flagged ({Object.entries(anomalies.data.flagged_by_battery).map(([cell, count]) => `${cell}: ${count}`).join(", ")}). Cells use different discharge cut-off voltages, which strongly influences what looks unusual.
                  </p>
                  {flagged.length === 0 ? (
                    <EmptyState title="No flagged cycles for this selection" />
                  ) : (
                    <div className="max-h-80 overflow-auto">
                      <table className="w-full text-left">
                        <thead className="sticky top-0 bg-surface text-xs uppercase text-muted">
                          <tr>
                            <th className="table-cell">Cell</th>
                            <th className="table-cell">Cycle</th>
                            <th className="table-cell">Score</th>
                            <th className="table-cell">SOH %</th>
                            <th className="table-cell">Most unusual features (robust z)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {flagged.map((item) => (
                            <tr key={`${item.battery_id}-${item.cycle_number}`} className="border-t border-line/40">
                              <td className="table-cell">{item.battery_id}</td>
                              <td className="table-cell tabular-nums">{item.cycle_number}</td>
                              <td className="table-cell tabular-nums">{fixed(item.anomaly_score, 3)}</td>
                              <td className="table-cell tabular-nums">{fixed(item.soh_percent, 1)}</td>
                              <td className="table-cell text-xs">{item.top_deviations.map((dev) => `${dev.feature} (${fixed(dev.robust_z_score, 1)})`).join(", ")}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </SkeletonHandoff>
          )}
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <FigureImage src={api.figureUrl("correlation_heatmap.png")} alt="Correlation heatmap of engineered features, capacity and SOH" caption="Correlation heatmap" />
          <FigureImage src={api.figureUrl("feature_distributions.png")} alt="Feature distribution histograms per cell" caption="Feature distributions per cell" />
          <FigureImage src={api.figureUrl("voltage_current_temperature_curves.png")} alt="Voltage, current and temperature curves for selected cycles" caption="Charge and discharge behaviour (B0005)" />
          <FigureImage src={api.figureUrl("temperature_voltage_charge_trends.png")} alt="Temperature, voltage and charge duration trends across cycles" caption="Temperature, voltage and charge-duration trends" />
        </div>
      </div>
    </>
  );
}
