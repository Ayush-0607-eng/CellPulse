import { motion, useReducedMotion } from "framer-motion";
import { categoryTone } from "../utils/format";

const RADIUS = 70;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function SohGauge({ value, category }: { value: number; category: string }) {
  const reduceMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="relative mx-auto h-48 w-48" role="img" aria-label={`State of health ${value.toFixed(1)} percent, ${category}`}>
      <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90">
        <circle cx="90" cy="90" r={RADIUS} fill="none" stroke="rgb(var(--line))" strokeOpacity="0.5" strokeWidth="14" />
        <motion.circle
          cx="90"
          cy="90"
          r={RADIUS}
          fill="none"
          stroke="currentColor"
          className={categoryTone(category)}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          initial={{ strokeDashoffset: CIRCUMFERENCE }}
          animate={{ strokeDashoffset: CIRCUMFERENCE * (1 - clamped / 100) }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.9, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-semibold tabular-nums">{value.toFixed(1)}%</span>
        <span className={`text-sm font-medium ${categoryTone(category)}`}>{category}</span>
      </div>
    </div>
  );
}
