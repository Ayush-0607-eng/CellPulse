import type { ReactNode } from "react";
import { useChartTheme } from "./useChartTheme";

export function useTooltipStyle() {
  const theme = useChartTheme();
  return {
    contentStyle: { background: theme.tooltipBackground, border: `1px solid ${theme.tooltipBorder}`, borderRadius: 12, color: theme.tooltipText, fontSize: 12 },
    labelStyle: { color: theme.tooltipText, fontWeight: 600 },
    itemStyle: { color: theme.tooltipText },
  };
}

export default function ChartFrame({ label, children, height = 320 }: { label: string; children: ReactNode; height?: number }) {
  return (
    <div role="img" aria-label={label} style={{ height }} className="w-full">
      {children}
    </div>
  );
}
