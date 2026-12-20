import { FlaskConical } from "lucide-react";
import type { ExampleRow } from "../types/api";

interface ExampleChipsProps {
  examples: ExampleRow[];
  activeId: string | null;
  onSelect: (example: ExampleRow) => void;
}

export default function ExampleChips({ examples, activeId, onSelect }: ExampleChipsProps) {
  if (examples.length === 0) return null;
  return (
    <div>
      <p className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted">
        <FlaskConical className="h-3.5 w-3.5" aria-hidden /> Load a real measurement summary
      </p>
      <div className="flex flex-wrap gap-2">
        {examples.map((example) => (
          <button
            key={example.id}
            type="button"
            onClick={() => onSelect(example)}
            aria-pressed={activeId === example.id}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${activeId === example.id ? "border-brand bg-brand/15 text-brand" : "border-line/70 text-muted hover:border-brand/60 hover:text-ink"}`}
          >
            {example.label.replace("B0007 (held-out cell), ", "B0007 · ")}
          </button>
        ))}
      </div>
    </div>
  );
}
