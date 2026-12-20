import { Activity, BarChart3, BrainCircuit, Database, Gauge, Info, LayoutDashboard, type LucideIcon } from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/health", label: "Battery Health", icon: Gauge },
  { to: "/rul", label: "Remaining Life", icon: Activity },
  { to: "/models", label: "Model Comparison", icon: BarChart3 },
  { to: "/explain", label: "Explainable AI", icon: BrainCircuit },
  { to: "/datasets", label: "Dataset Explorer", icon: Database },
  { to: "/about", label: "About", icon: Info },
];
