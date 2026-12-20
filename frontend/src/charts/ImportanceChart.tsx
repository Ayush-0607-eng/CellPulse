import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ImportanceItem } from "../types/api";
import ChartFrame, { useTooltipStyle } from "./ChartFrame";
import { useChartTheme } from "./useChartTheme";

export default function ImportanceChart({ items, unit }: { items: ImportanceItem[]; unit: string }) {
  const theme = useChartTheme();
  const tooltip = useTooltipStyle();
  const data = items.map((item) => ({ label: item.label, importance: Number(item.mean_abs_shap.toFixed(3)) }));
  return (
    <ChartFrame label="Global SHAP feature importance" height={Math.max(260, data.length * 34 + 50)}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 4, left: 8 }}>
          <CartesianGrid stroke={theme.grid} strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" stroke={theme.axis} tick={{ fontSize: 12 }} label={{ value: `Mean |SHAP| (${unit})`, position: "insideBottom", offset: -2, fill: theme.axis, fontSize: 11 }} />
          <YAxis type="category" dataKey="label" stroke={theme.axis} width={190} tick={{ fontSize: 11 }} />
          <Tooltip {...tooltip} cursor={{ fill: theme.grid, opacity: 0.2 }} />
          <Bar dataKey="importance" fill={theme.series[0]} radius={4} animationDuration={600} />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
