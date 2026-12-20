import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TrendsResponse } from "../types/api";
import ChartFrame, { useTooltipStyle } from "./ChartFrame";
import { useChartTheme } from "./useChartTheme";

export type TrendMetric = "soh_percent" | "capacity_ah" | "max_temperature" | "mean_voltage";

const METRIC_LABELS: Record<TrendMetric, string> = {
  soh_percent: "State of Health (%)",
  capacity_ah: "Capacity (Ah)",
  max_temperature: "Max discharge temperature (°C)",
  mean_voltage: "Mean discharge voltage (V)",
};

export function mergeTrends(trends: TrendsResponse, metric: TrendMetric): Record<string, number>[] {
  const rows = new Map<number, Record<string, number>>();
  for (const [battery, trend] of Object.entries(trends)) {
    trend.cycle.forEach((cycle, index) => {
      const row = rows.get(cycle) ?? { cycle };
      row[battery] = trend[metric][index];
      rows.set(cycle, row);
    });
  }
  return [...rows.values()].sort((a, b) => a.cycle - b.cycle);
}

export default function DegradationChart({ trends, metric, height = 320 }: { trends: TrendsResponse; metric: TrendMetric; height?: number }) {
  const theme = useChartTheme();
  const tooltip = useTooltipStyle();
  const data = mergeTrends(trends, metric);
  const batteries = Object.keys(trends);
  return (
    <ChartFrame label={`${METRIC_LABELS[metric]} versus discharge cycle for each battery`} height={height}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid stroke={theme.grid} strokeDasharray="3 3" />
          <XAxis dataKey="cycle" stroke={theme.axis} tick={{ fontSize: 12 }} label={{ value: "Discharge cycle", position: "insideBottom", offset: -4, fill: theme.axis, fontSize: 12 }} />
          <YAxis stroke={theme.axis} tick={{ fontSize: 12 }} domain={["auto", "auto"]} width={52} />
          <Tooltip {...tooltip} />
          <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: 12 }} />
          {metric === "soh_percent" && <ReferenceLine y={80} stroke={theme.threshold} strokeDasharray="6 4" label={{ value: "80% end of life", fill: theme.threshold, fontSize: 11, position: "insideTopRight" }} />}
          {batteries.map((battery, index) => (
            <Line key={battery} type="monotone" dataKey={battery} stroke={theme.series[index % theme.series.length]} dot={false} strokeWidth={2} animationDuration={700} connectNulls />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
