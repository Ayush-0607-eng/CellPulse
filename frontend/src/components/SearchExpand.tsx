import { AnimatePresence, motion } from "framer-motion";
import { Search, X } from "lucide-react";
import { useRef, useState } from "react";

interface SearchExpandProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label: string;
}

export default function SearchExpand({ value, onChange, placeholder = "Search", label }: SearchExpandProps) {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const expanded = open || value !== "";

  const openField = () => {
    setOpen(true);
    window.setTimeout(() => input.current?.focus(), 30);
  };

  return (
    <motion.div
      layout
      animate={{ width: expanded ? 260 : 40 }}
      transition={{ type: "spring", stiffness: 380, damping: 32 }}
      className="relative flex h-10 max-w-full items-center overflow-hidden rounded-xl border border-line/70 bg-raised/60"
    >
      <button type="button" onClick={openField} aria-label={label} aria-expanded={expanded} className="flex h-10 w-10 shrink-0 items-center justify-center text-muted hover:text-ink">
        <Search className="h-4 w-4" aria-hidden />
      </button>
      <input
        ref={input}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            onChange("");
            setOpen(false);
            input.current?.blur();
          }
        }}
        placeholder={placeholder}
        aria-label={label}
        tabIndex={expanded ? 0 : -1}
        className="h-full min-w-0 flex-1 bg-transparent pr-8 text-sm outline-none placeholder:text-muted/70"
      />
      <AnimatePresence>
        {value && (
          <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => onChange("")} aria-label="Clear search" className="absolute right-2 text-muted hover:text-ink">
            <X className="h-4 w-4" />
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
