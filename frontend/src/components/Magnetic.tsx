import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { useRef, type ReactNode } from "react";

const PULL_STRENGTH = 0.32;
const MAX_OFFSET = 14;

const clamp = (value: number) => Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, value));

export default function Magnetic({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();
  const container = useRef<HTMLDivElement>(null);
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 16, mass: 0.4 });
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 16, mass: 0.4 });

  const handleMove = (event: React.PointerEvent) => {
    if (reduceMotion || !container.current) return;
    const rect = container.current.getBoundingClientRect();
    x.set(clamp((event.clientX - (rect.left + rect.width / 2)) * PULL_STRENGTH));
    y.set(clamp((event.clientY - (rect.top + rect.height / 2)) * PULL_STRENGTH));
  };

  const release = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <div ref={container} onPointerMove={handleMove} onPointerLeave={release} className={`inline-block p-3 -m-3 ${className}`}>
      <motion.div style={{ x, y }}>{children}</motion.div>
    </div>
  );
}
