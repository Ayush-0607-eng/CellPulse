import { AnimatePresence, motion } from "framer-motion";
import { BatteryCharging } from "lucide-react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import OriginMenu from "../components/OriginMenu";
import ToggleSquash from "../components/ToggleSquash";
import { NAV_ITEMS } from "./navigation";

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-accent text-white shadow-lg shadow-brand/30">
        <BatteryCharging className="h-5 w-5" aria-hidden />
      </span>
      <div className="leading-tight">
        <p className="text-sm font-semibold">EV Battery Intelligence</p>
        <p className="text-[11px] text-muted">SOH &amp; RUL prediction</p>
      </div>
    </div>
  );
}

export default function AppLayout() {
  const location = useLocation();
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[17rem_1fr]">
      <a href="#main-content" className="sr-only z-[200] rounded-lg bg-brand px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to main content
      </a>
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line/50 bg-surface/50 p-5 backdrop-blur-xl lg:flex">
        <Brand />
        <nav aria-label="Primary" className="mt-8 flex-1">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === "/"}
                  className={({ isActive }) => `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? "bg-brand/15 text-brand" : "text-muted hover:bg-raised hover:text-ink"}`}
                >
                  <item.icon className="h-4 w-4" aria-hidden />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center justify-between border-t border-line/50 pt-4">
          <span className="text-xs text-muted">Appearance</span>
          <ToggleSquash />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-line/50 bg-canvas/70 px-4 py-3 backdrop-blur-xl lg:hidden">
          <Brand />
          <div className="flex items-center gap-2">
            <ToggleSquash />
            <OriginMenu items={NAV_ITEMS} />
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={location.pathname} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25, ease: "easeOut" }}>
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
        <footer className="border-t border-line/40 px-6 py-4 text-center text-xs text-muted">
          Classical machine learning on the NASA Li-ion battery aging dataset. Predictions are research estimates, not safety guarantees.
        </footer>
      </div>
    </div>
  );
}
