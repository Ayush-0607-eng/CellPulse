import { motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";

interface HoldToConfirmProps {
  onConfirm: () => void;
  children: ReactNode;
  label: string;
  holdMs?: number;
  className?: string;
}

export default function HoldToConfirm({ onConfirm, children, label, holdMs = 900, className = "" }: HoldToConfirmProps) {
  const [holding, setHolding] = useState(false);
  const timeout = useRef<number | null>(null);

  const cancel = () => {
    if (timeout.current) window.clearTimeout(timeout.current);
    timeout.current = null;
    setHolding(false);
  };

  const start = () => {
    if (timeout.current) return;
    setHolding(true);
    timeout.current = window.setTimeout(() => {
      timeout.current = null;
      setHolding(false);
      onConfirm();
    }, holdMs);
  };

  useEffect(() => cancel, []);

  return (
    <button
      type="button"
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={(event) => {
        if ((event.key === " " || event.key === "Enter") && !event.repeat) {
          event.preventDefault();
          start();
        }
      }}
      onKeyUp={(event) => {
        if (event.key === " " || event.key === "Enter") cancel();
      }}
      onBlur={cancel}
      aria-label={`${label}. Press and hold to confirm.`}
      className={`btn-ghost relative overflow-hidden select-none ${className}`}
    >
      <motion.span aria-hidden className="absolute inset-y-0 left-0 bg-bad/30" initial={false} animate={{ width: holding ? "100%" : "0%" }} transition={{ duration: holding ? holdMs / 1000 : 0.2, ease: "linear" }} />
      <span className="relative flex items-center gap-2">{children}</span>
    </button>
  );
}
