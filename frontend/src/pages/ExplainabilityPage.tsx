import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import ContributionChart from "../charts/ContributionChart";
import ImportanceChart from "../charts/ImportanceChart";
import ExampleChips from "../components/ExampleChips";
import { Card, FigureImage, PageHeader, Segmented } from "../components/Primitives";
import SkeletonHandoff, { SkeletonBlock } from "../components/SkeletonHandoff";
import { EmptyState, ErrorState } from "../components/States";
import { useExamples } from "../hooks/useExamples";
import { useResource } from "../hooks/useResource";
import { ApiError, api } from "../services/api";
import type { ExampleRow, ExplainResponse, TaskName } from "../types/api";
import { fixed } from "../utils/format";

export default function ExplainabilityPage() {
  const [task, setTask] = useState<TaskName>("SOH");
  const metrics = useResource(api.metrics);
  const examples = useExamples();
  const [example, setExample] = useState<ExampleRow | null>(null);
  const [explanation, setExplanation] = useState<ExplainResponse | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!example && examples.length > 0) setExample(examples[Math.min(2, examples.length - 1)]);
  }, [examples, example]);

  useEffect(() => {
    if (!example) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .explain(task, task === "SOH" ? example.soh_input : example.rul_input)
      .then((value) => !cancelled && setExplanation(value))
      .catch((failure: unknown) => !cancelled && setError(failure instanceof ApiError ? failure : new ApiError(0, "unknown", "Explanation failed.")))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [task, example]);

  const info = metrics.data?.tasks[task];
  const unit = info?.metric_unit ?? "";

  return (
    <>
      <PageHeader
        title="Explainable AI"
        description="SHAP values show how much each input pushed a prediction above or below the model's average output. They describe the model's behaviour, not physical causation."
        actions={<Segmented label="Task" value={task} onChange={setTask} options={[{ value: "SOH", label: "State of Health" }, { value: "RUL", label: "Remaining Life" }]} />}
      />
      <div className="space-y-6">
        <Card title="Global feature importance" subtitle={`Mean absolute SHAP value on held-out cell data (${unit}) for the selected ${task} model${info ? `: ${info.selected_model}` : ""}.`}>
          {metrics.error ? (
            <ErrorState error={metrics.error} onRetry={metrics.reload} />
          ) : (
            <SkeletonHandoff loading={metrics.loading} skeleton={<SkeletonBlock className="h-72" />}>
              {info && <ImportanceChart items={info.global_shap_importance} unit={unit} />}
            </SkeletonHandoff>
          )}
        </Card>

        <Card title="Individual prediction explanation" subtitle="Choose a real cycle; the API computes SHAP values for the deployed model.">
          <ExampleChips examples={examples} activeId={example?.id ?? null} onSelect={setExample} />
          <div className="mt-5" aria-live="polite">
            {error ? (
              <ErrorState error={error} />
            ) : !example ? (
              <EmptyState title="No example cycles available">Run the training pipeline to generate real example cycles.</EmptyState>
            ) : (
              <SkeletonHandoff loading={loading} skeleton={<SkeletonBlock className="h-72" />}>
                {explanation && (
                  <div data-testid="explanation-result">
                    <p className="mb-3 flex flex-wrap items-center gap-2 text-sm">
                      <Sparkles className="h-4 w-4 text-brand" aria-hidden />
                      Average output {fixed(explanation.base_value, 2)} → prediction {fixed(explanation.prediction, 2)} {unit} ({explanation.model_name}, {explanation.method})
                    </p>
                    <ContributionChart contributions={explanation.contributions} unit={unit} limit={12} />
                    <p className="mt-2 text-xs text-muted">Green bars raise the prediction, red bars lower it.</p>
                  </div>
                )}
              </SkeletonHandoff>
            )}
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <FigureImage src={api.figureUrl(`${task.toLowerCase()}_shap_summary.png`)} alt={`${task} SHAP summary beeswarm plot`} caption="SHAP summary plot on the held-out cell" />
          <FigureImage src={api.figureUrl(`${task.toLowerCase()}_shap_importance.png`)} alt={`${task} SHAP importance bar plot`} caption="Global importance bar plot" />
        </div>
      </div>
    </>
  );
}
