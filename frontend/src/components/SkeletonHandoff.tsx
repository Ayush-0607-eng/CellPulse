import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";

export function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-xl bg-line/40 ${className}`} />;
}

export function CardSkeleton({ height = "h-64" }: { height?: string }) {
  return (
    <div className="glass space-y-3 p-5" role="status" aria-label="Loading">
      <SkeletonBlock className="h-4 w-1/3" />
      <SkeletonBlock className={`${height} w-full`} />
    </div>
  );
}

interface SkeletonHandoffProps {
  loading: boolean;
  skeleton: ReactNode;
  children: ReactNode;
}

export default function SkeletonHandoff({ loading, skeleton, children }: SkeletonHandoffProps) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      {loading ? (
        <motion.div key="skeleton" initial={{ opacity: 1 }} exit={{ opacity: 0, filter: "blur(4px)" }} transition={{ duration: 0.18 }}>
          {skeleton}
        </motion.div>
      ) : (
        <motion.div key="content" initial={{ opacity: 0, y: 8, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 0.35, ease: "easeOut" }}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
