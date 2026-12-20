import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NavLink } from "react-router-dom";
import type { NavItem } from "../layouts/navigation";

export default function OriginMenu({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const trigger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const reduceMotion = useReducedMotion();

  const openMenu = () => {
    const rect = trigger.current?.getBoundingClientRect();
    if (rect) setOrigin({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    setOpen(true);
  };

  const closeMenu = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMenu();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const hidden = reduceMotion ? { opacity: 0 } : { clipPath: `circle(0px at ${origin.x}px ${origin.y}px)` };
  const shown = reduceMotion ? { opacity: 1 } : { clipPath: `circle(160vmax at ${origin.x}px ${origin.y}px)` };

  return (
    <>
      <button ref={trigger} type="button" onClick={openMenu} aria-label="Open navigation menu" aria-expanded={open} aria-controls="mobile-navigation" className="btn-ghost h-10 w-10 !p-0 lg:hidden">
        <Menu className="h-5 w-5" aria-hidden />
      </button>
      {createPortal(
      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-navigation"
            aria-label="Mobile navigation"
            initial={hidden}
            animate={shown}
            exit={hidden}
            transition={{ duration: reduceMotion ? 0.15 : 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-50 flex flex-col bg-canvas/95 p-6 backdrop-blur-xl lg:hidden"
          >
            <div className="mb-6 flex items-center justify-between">
              <span className="text-lg font-semibold">Menu</span>
              <button ref={closeButton} type="button" onClick={closeMenu} aria-label="Close navigation menu" className="btn-ghost h-10 w-10 !p-0">
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <ul className="flex flex-col gap-2">
              {items.map((item, index) => (
                <motion.li key={item.to} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: reduceMotion ? 0 : 0.12 + index * 0.04 }}>
                  <NavLink
                    to={item.to}
                    end={item.to === "/"}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) => `flex items-center gap-3 rounded-xl px-4 py-3 text-base font-medium ${isActive ? "bg-brand/15 text-brand" : "text-ink hover:bg-raised"}`}
                  >
                    <item.icon className="h-5 w-5" aria-hidden />
                    {item.label}
                  </NavLink>
                </motion.li>
              ))}
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>,
      document.body,
      )}
    </>
  );
}
