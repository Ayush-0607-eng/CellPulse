import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { HoldoutPredictions } from "../types/api";
import ChartFrame, { useTooltipStyle } from "./ChartFrame";
import { useChartTheme } from "./useChartTheme";

export default function ActualPredictedChart({ data, models, unit }: { data: HoldoutPredictions; models: string[]; unit: string }) {
  const theme = useChartTheme();
  const tooltip = useTooltipStyle();
  const rows = data.cycles.map((cycle, index) => {
    const row: Record<string, number> = { cycle, Actual: data.actual[index] };
    for (const model of models) row[model] = data.predictions[model]?.[index];
    return row;
  });
  return (
    <ChartFrame label={`Actual versus predicted ${unit} on the held-out battery ${data.battery_id}`} height={340}>
      <ResponsiveContainer>
        <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid stroke={theme.grid} strokeDasharray="3 3" />
          <XAxis dataKey="cycle" stroke={theme.axis} tick={{ fontSize: 12 }} />
          <YAxis stroke={theme.axis} tick={{ fontSize: 12 }} width={52} domain={["auto", "auto"]} />
          <Tooltip {...tooltip} />
          <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: 12 }} />
          <Line dataKey="Actual" stroke={theme.tooltipText} strokeWidth={2.6} dot={false} animationDuration={600} />
          {models.map((model, index) => (
            <Line key={model} dataKey={model} stroke={theme.series[index % theme.series.length]} strokeWidth={1.6} dot={false} animationDuration={600} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
