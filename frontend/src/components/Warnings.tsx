import { AlertTriangle } from "lucide-react";

export default function Warnings({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="space-y-2" aria-label="Warnings">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" aria-hidden />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
