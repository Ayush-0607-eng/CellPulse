import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import type { ApiError } from "../services/api";

export function ErrorState({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  const unavailable = error.code === "models_unavailable";
  return (
    <div role="alert" className="glass flex flex-col items-start gap-3 p-6">
      <div className="flex items-center gap-2 text-bad">
        <AlertTriangle className="h-5 w-5" aria-hidden />
        <h3 className="font-semibold">{unavailable ? "Trained results are not available" : "Something went wrong"}</h3>
      </div>
      <p className="text-sm text-muted">{error.message}</p>
      {unavailable && <p className="text-sm text-muted">Run the training pipeline (see the README) to generate model artifacts and reports.</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-ghost">
          <RefreshCw className="h-4 w-4" aria-hidden /> Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line/70 p-8 text-center">
      <Inbox className="h-6 w-6 text-muted" aria-hidden />
      <p className="font-medium">{title}</p>
      {children && <div className="text-sm text-muted">{children}</div>}
    </div>
  );
}
