import { motion, useReducedMotion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { useTheme } from "../contexts/ThemeContext";

const TRACK_WIDTH = 64;
const THUMB_REST = 26;
const THUMB_PRESSED = 34;
const PADDING = 3;

export default function ToggleSquash() {
  const { theme, toggleTheme } = useTheme();
  const reduceMotion = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const isLight = theme === "light";
  const thumbWidth = pressed && !reduceMotion ? THUMB_PRESSED : THUMB_REST;
  const offset = isLight ? TRACK_WIDTH - PADDING * 2 - thumbWidth : 0;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isLight}
      aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
      onClick={toggleTheme}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      className="relative flex h-8 items-center rounded-full border border-line/70 bg-raised/70"
      style={{ width: TRACK_WIDTH, padding: PADDING }}
    >
      <Moon className="absolute left-2 h-3.5 w-3.5 text-muted" aria-hidden />
      <Sun className="absolute right-2 h-3.5 w-3.5 text-muted" aria-hidden />
      <motion.span
        className="relative z-10 flex h-6 items-center justify-center rounded-full bg-gradient-to-br from-brand to-accent text-white shadow"
        animate={{ x: offset, width: thumbWidth, scaleY: pressed && !reduceMotion ? 0.86 : 1 }}
        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 28 }}
      >
        {isLight ? <Sun className="h-3.5 w-3.5" aria-hidden /> : <Moon className="h-3.5 w-3.5" aria-hidden />}
      </motion.span>
    </button>
  );
}
