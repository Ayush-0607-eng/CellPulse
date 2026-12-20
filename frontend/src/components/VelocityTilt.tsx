import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { useRef, type ReactNode } from "react";

const TILT_GAIN = 5;
const TILT_LIMIT = 9;

const clamp = (value: number) => Math.max(-TILT_LIMIT, Math.min(TILT_LIMIT, value));

export default function VelocityTilt({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();
  const last = useRef<{ x: number; y: number; time: number } | null>(null);
  const rotateY = useSpring(useMotionValue(0), { stiffness: 160, damping: 14 });
  const rotateX = useSpring(useMotionValue(0), { stiffness: 160, damping: 14 });

  const handleMove = (event: React.PointerEvent) => {
    if (reduceMotion) return;
    const now = performance.now();
    if (last.current) {
      const elapsed = Math.max(now - last.current.time, 1);
      rotateY.set(clamp(((event.clientX - last.current.x) / elapsed) * TILT_GAIN));
      rotateX.set(clamp((-(event.clientY - last.current.y) / elapsed) * TILT_GAIN));
    }
    last.current = { x: event.clientX, y: event.clientY, time: now };
  };

  const settle = () => {
    last.current = null;
    rotateX.set(0);
    rotateY.set(0);
  };

  return (
    <div style={{ perspective: 900 }} className={className}>
      <motion.div onPointerMove={handleMove} onPointerLeave={settle} onPointerUp={settle} style={{ rotateX, rotateY, transformStyle: "preserve-3d" }} className="h-full">
        {children}
      </motion.div>
    </div>
  );
}
