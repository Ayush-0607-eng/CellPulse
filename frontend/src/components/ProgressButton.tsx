import { AnimatePresence, motion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

type Phase = "idle" | "working" | "done";

interface ProgressButtonProps {
  onAction: () => Promise<boolean | void>;
  children: ReactNode;
  workingLabel?: string;
  doneLabel?: string;
  disabled?: boolean;
  className?: string;
}

const DONE_VISIBLE_MS = 1100;

export default function ProgressButton({ onAction, children, workingLabel = "Working", doneLabel = "Done", disabled, className = "" }: ProgressButtonProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const timer = useRef<number | null>(null);
  const resetTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearInterval(timer.current);
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
    },
    [],
  );

  const run = async () => {
    if (phase === "working") return;
    setPhase("working");
    setProgress(8);
    timer.current = window.setInterval(() => setProgress((value) => Math.min(value + (92 - value) * 0.18, 92)), 120);
    let succeeded = true;
    try {
      const result = await onAction();
      succeeded = result !== false;
    } catch {
      succeeded = false;
    }
    if (timer.current) window.clearInterval(timer.current);
    if (succeeded) {
      setProgress(100);
      setPhase("done");
      resetTimer.current = window.setTimeout(() => setPhase("idle"), DONE_VISIBLE_MS);
    } else {
      setPhase("idle");
      setProgress(0);
    }
  };

  return (
    <button type="button" onClick={run} disabled={disabled || phase === "working"} aria-busy={phase === "working"} className={`btn-primary min-w-[9.5rem] ${className}`}>
      <motion.span aria-hidden className="absolute inset-y-0 left-0 bg-white/25" animate={{ width: phase === "idle" ? "0%" : `${progress}%` }} transition={{ duration: 0.25, ease: "easeOut" }} />
      <span className="relative flex items-center gap-2">
        <AnimatePresence mode="wait" initial={false}>
          {phase === "working" ? (
            <motion.span key="working" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {workingLabel}
            </motion.span>
          ) : phase === "done" ? (
            <motion.span key="done" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="flex items-center gap-2">
              <Check className="h-4 w-4" aria-hidden />
              {doneLabel}
            </motion.span>
          ) : (
            <motion.span key="idle" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="flex items-center gap-2">
              {children}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </button>
  );
}
