import { useTheme } from "../contexts/ThemeContext";

export function useChartTheme() {
  const { theme } = useTheme();
  const dark = theme === "dark";
  return {
    grid: dark ? "#273449" : "#d5dde8",
    axis: dark ? "#94a3b8" : "#475569",
    tooltipBackground: dark ? "#0f172a" : "#ffffff",
    tooltipBorder: dark ? "#334155" : "#cbd5e1",
    tooltipText: dark ? "#e2e8f0" : "#0f172a",
    series: dark ? ["#38bdf8", "#818cf8", "#34d399", "#fbbf24", "#f87171", "#c084fc", "#94a3b8"] : ["#0284c7", "#4f46e5", "#059669", "#b45309", "#dc2626", "#9333ea", "#64748b"],
    positive: dark ? "#34d399" : "#059669",
    negative: dark ? "#f87171" : "#dc2626",
    threshold: dark ? "#f87171" : "#dc2626",
  };
}
