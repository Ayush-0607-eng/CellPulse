import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Contribution } from "../types/api";
import ChartFrame, { useTooltipStyle } from "./ChartFrame";
import { useChartTheme } from "./useChartTheme";

export default function ContributionChart({ contributions, unit, limit = 8 }: { contributions: Contribution[]; unit: string; limit?: number }) {
  const theme = useChartTheme();
  const tooltip = useTooltipStyle();
  const data = contributions.slice(0, limit).map((item) => ({ label: item.label, shap: Number(item.shap_value.toFixed(3)), value: item.value }));
  return (
    <ChartFrame label="SHAP feature contributions for this prediction" height={Math.max(220, data.length * 38 + 50)}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 4, left: 8 }}>
          <CartesianGrid stroke={theme.grid} strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" stroke={theme.axis} tick={{ fontSize: 12 }} label={{ value: `Contribution (${unit})`, position: "insideBottom", offset: -2, fill: theme.axis, fontSize: 11 }} />
          <YAxis type="category" dataKey="label" stroke={theme.axis} width={190} tick={{ fontSize: 11 }} />
          <Tooltip {...tooltip} cursor={{ fill: theme.grid, opacity: 0.2 }} formatter={(value: number) => [`${value > 0 ? "+" : ""}${value}`, "Contribution"]} />
          <ReferenceLine x={0} stroke={theme.axis} />
          <Bar dataKey="shap" radius={4} animationDuration={600}>
            {data.map((item) => (
              <Cell key={item.label} fill={item.shap >= 0 ? theme.positive : theme.negative} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
