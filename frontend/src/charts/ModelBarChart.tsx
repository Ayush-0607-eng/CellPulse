import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ComparisonEntry } from "../types/api";
import ChartFrame, { useTooltipStyle } from "./ChartFrame";
import { useChartTheme } from "./useChartTheme";

export type BarMetric = "cv" | "test";

export default function ModelBarChart({ entries, metric, unit }: { entries: ComparisonEntry[]; metric: BarMetric; unit: string }) {
  const theme = useChartTheme();
  const tooltip = useTooltipStyle();
  const data = entries.map((entry) => ({
    model: entry.model.replace(" Regression", "").replace(" (reference)", ""),
    Baseline: Number((metric === "cv" ? entry.baseline_cv_rmse : entry.baseline_test.rmse).toFixed(3)),
    Tuned: Number((metric === "cv" ? entry.tuned_cv_rmse : entry.tuned_test.rmse).toFixed(3)),
  }));
  return (
    <ChartFrame label={`Baseline versus tuned ${metric === "cv" ? "cross-validation" : "held-out"} RMSE per model`} height={320}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 16, bottom: 28, left: 0 }}>
          <CartesianGrid stroke={theme.grid} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="model" stroke={theme.axis} tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={56} />
          <YAxis stroke={theme.axis} tick={{ fontSize: 12 }} width={52} label={{ value: `RMSE (${unit})`, angle: -90, position: "insideLeft", fill: theme.axis, fontSize: 11 }} />
          <Tooltip {...tooltip} cursor={{ fill: theme.grid, opacity: 0.25 }} />
          <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="Baseline" fill={theme.series[6]} radius={[4, 4, 0, 0]} animationDuration={600} />
          <Bar dataKey="Tuned" fill={theme.series[0]} radius={[4, 4, 0, 0]} animationDuration={600} />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
