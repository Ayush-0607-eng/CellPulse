import { motion } from "framer-motion";
import type { ReactNode } from "react";

export function PageHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">{description}</p>
      </div>
      {actions}
    </header>
  );
}

export function Card({ title, subtitle, children, className = "", action }: { title?: string; subtitle?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={`glass p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            {title && <h2 className="font-semibold">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="glass h-full p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Badge({ children, tone = "brand" }: { children: ReactNode; tone?: "brand" | "good" | "warn" | "bad" | "muted" }) {
  const tones = {
    brand: "bg-brand/15 text-brand",
    good: "bg-good/15 text-good",
    warn: "bg-warn/15 text-warn",
    bad: "bg-bad/15 text-bad",
    muted: "bg-line/40 text-muted",
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

interface SegmentedProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

export function Segmented<T extends string>({ options, value, onChange, label }: SegmentedProps<T>) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex rounded-xl border border-line/70 bg-raised/50 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className="relative rounded-lg px-4 py-1.5 text-sm font-medium transition-colors"
        >
          {value === option.value && <motion.span layoutId={`segment-${label}`} className="absolute inset-0 rounded-lg bg-brand/20" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
          <span className={`relative ${value === option.value ? "text-brand" : "text-muted"}`}>{option.label}</span>
        </button>
      ))}
    </div>
  );
}

export function FigureImage({ src, alt, caption }: { src: string; alt: string; caption?: string }) {
  return (
    <figure className="overflow-hidden rounded-xl border border-line/60 bg-white">
      <img src={src} alt={alt} loading="lazy" className="h-auto w-full" />
      {caption && <figcaption className="bg-surface px-3 py-2 text-xs text-muted">{caption}</figcaption>}
    </figure>
  );
}

export function NumberInputField({
  id,
  label,
  unit,
  hint,
  value,
  onChange,
  error,
  step,
}: {
  id: string;
  label: string;
  unit: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  step: number;
}) {
  const describedBy = `${id}-hint${error ? ` ${id}-error` : ""}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1 flex items-baseline justify-between gap-2 text-sm font-medium">
        <span>{label}</span>
        {unit && <span className="text-xs text-muted">{unit}</span>}
      </label>
      <input
        id={id}
        name={id}
        type="number"
        inputMode="decimal"
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`input-base ${error ? "!border-bad" : ""}`}
      />
      <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
        {hint}
      </p>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-0.5 text-xs font-medium text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
