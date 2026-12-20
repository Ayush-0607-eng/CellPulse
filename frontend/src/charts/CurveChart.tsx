import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CycleCurve } from "../types/api";
import ChartFrame, { useTooltipStyle } from "./ChartFrame";
import { useChartTheme } from "./useChartTheme";

export type Signal = "voltage_v" | "current_a" | "temperature_c";

export const SIGNAL_LABELS: Record<Signal, string> = {
  voltage_v: "Voltage (V)",
  current_a: "Current (A)",
  temperature_c: "Temperature (°C)",
};

export default function CurveChart({ curves, signal }: { curves: CycleCurve[]; signal: Signal }) {
  const theme = useChartTheme();
  const tooltip = useTooltipStyle();
  const longest = curves.reduce((best, curve) => (curve.time_s.length > best.time_s.length ? curve : best), curves[0]);
  const rows = longest.time_s.map((time, index) => {
    const row: Record<string, number> = { time };
    for (const curve of curves) row[`Cycle ${curve.cycle_number}`] = curve[signal][Math.min(index, curve[signal].length - 1)];
    return row;
  });
  return (
    <ChartFrame label={`${SIGNAL_LABELS[signal]} over time for selected cycles`} height={320}>
      <ResponsiveContainer>
        <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid stroke={theme.grid} strokeDasharray="3 3" />
          <XAxis dataKey="time" stroke={theme.axis} tick={{ fontSize: 12 }} label={{ value: "Time within cycle (s)", position: "insideBottom", offset: -4, fill: theme.axis, fontSize: 12 }} />
          <YAxis stroke={theme.axis} tick={{ fontSize: 12 }} domain={["auto", "auto"]} width={52} />
          <Tooltip {...tooltip} />
          <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: 12 }} />
          {curves.map((curve, index) => (
            <Line key={curve.cycle_number} dataKey={`Cycle ${curve.cycle_number}`} stroke={theme.series[index % theme.series.length]} dot={false} strokeWidth={2} animationDuration={600} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
