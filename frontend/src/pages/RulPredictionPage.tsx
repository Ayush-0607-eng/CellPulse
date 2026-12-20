import { AnimatePresence, motion } from "framer-motion";
import { Hourglass, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import ExampleChips from "../components/ExampleChips";
import HoldToConfirm from "../components/HoldToConfirm";
import PredictionForm from "../components/PredictionForm";
import { Badge, Card, PageHeader } from "../components/Primitives";
import ProgressButton from "../components/ProgressButton";
import Warnings from "../components/Warnings";
import { useToast } from "../contexts/ToastContext";
import { useExamples } from "../hooks/useExamples";
import { ApiError, api } from "../services/api";
import type { ExampleRow, RulPrediction } from "../types/api";
import { fixed } from "../utils/format";
import { RUL_FIELDS, emptyValues, toPayload, validateValues, valuesFromExample, type FormValues } from "../utils/formSchemas";

function RangeBar({ result }: { result: RulPrediction }) {
  const [low, high] = result.indicative_range_cycles;
  const scale = Math.max(high * 1.25, result.predicted_remaining_cycles + 10, 20);
  const percent = (value: number) => `${Math.min(100, (value / scale) * 100)}%`;
  return (
    <div>
      <div className="relative h-3 rounded-full bg-line/40" role="img" aria-label={`Indicative range ${low} to ${high} cycles, point estimate ${result.predicted_remaining_cycles}`}>
        <motion.div className="absolute inset-y-0 rounded-full bg-brand/40" initial={{ width: 0 }} animate={{ left: percent(low), width: `${((high - low) / scale) * 100}%` }} transition={{ duration: 0.7 }} />
        <motion.div className="absolute top-1/2 h-5 w-1.5 -translate-y-1/2 rounded bg-brand" initial={{ left: 0 }} animate={{ left: percent(result.predicted_remaining_cycles) }} transition={{ duration: 0.7 }} />
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        <span>0</span>
        <span>{Math.round(scale)} cycles</span>
      </div>
    </div>
  );
}

export default function RulPredictionPage() {
  const examples = useExamples();
  const { notify } = useToast();
  const [values, setValues] = useState<FormValues>(emptyValues(RUL_FIELDS));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [activeExample, setActiveExample] = useState<ExampleRow | null>(null);
  const [result, setResult] = useState<RulPrediction | null>(null);
  const prefilled = useRef(false);

  const applyExample = (example: ExampleRow) => {
    setValues(valuesFromExample(example.rul_input, RUL_FIELDS));
    setActiveExample(example);
    setErrors({});
  };

  useEffect(() => {
    if (examples.length > 0 && !prefilled.current) {
      prefilled.current = true;
      applyExample(examples[Math.min(2, examples.length - 1)]);
    }
  }, [examples]);

  const edit = (name: string, value: string) => {
    setValues((current) => ({ ...current, [name]: value }));
    setActiveExample(null);
    setErrors((current) => {
      const { [name]: _removed, ...rest } = current;
      return rest;
    });
  };

  const predict = async (): Promise<boolean> => {
    const found = validateValues(values, RUL_FIELDS);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      notify("error", "Please correct the highlighted fields.");
      return false;
    }
    try {
      const prediction = await api.predictRul(toPayload(values, RUL_FIELDS));
      setResult(prediction);
      notify("success", `Estimated ${prediction.predicted_remaining_cycles} remaining cycles`);
      return true;
    } catch (failure) {
      if (failure instanceof ApiError && failure.issues.length > 0) {
        setErrors(Object.fromEntries(failure.issues.map((issue) => [issue.field, issue.message])));
      }
      notify("error", failure instanceof ApiError ? failure.message : "Prediction failed.");
      return false;
    }
  };

  const reset = () => {
    setValues(emptyValues(RUL_FIELDS));
    setErrors({});
    setResult(null);
    setActiveExample(null);
    notify("info", "Form cleared.");
  };

  return (
    <>
      <PageHeader title="Remaining Useful Life" description="Estimate how many more discharge cycles remain before the cell reaches the 80% State of Health end-of-life threshold." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Card title="Capacity history and conditions" subtitle="State of Health and degradation rate are derived on the server from these capacities.">
          <div className="space-y-5">
            <ExampleChips examples={examples} activeId={activeExample?.id ?? null} onSelect={applyExample} />
            <PredictionForm fields={RUL_FIELDS} values={values} errors={errors} onChange={edit} idPrefix="rul" />
            <div className="flex flex-wrap items-center gap-3">
              <ProgressButton onAction={predict} workingLabel="Estimating" doneLabel="Estimated">
                <Hourglass className="h-4 w-4" aria-hidden /> Estimate RUL
              </ProgressButton>
              <HoldToConfirm onConfirm={reset} label="Clear form">
                <RotateCcw className="h-4 w-4" aria-hidden /> Hold to clear
              </HoldToConfirm>
            </div>
          </div>
        </Card>

        <div className="space-y-6">
          <AnimatePresence mode="wait">
            {result ? (
              <motion.div key="result" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6" data-testid="rul-result">
                <Card title="Estimated remaining cycles">
                  <p className="text-5xl font-semibold tabular-nums">
                    {result.predicted_remaining_cycles}
                    <span className="ml-2 text-base font-normal text-muted">cycles (approx.)</span>
                  </p>
                  <p className="mt-2 text-sm text-muted">
                    Indicative range {result.indicative_range_cycles[0]}–{result.indicative_range_cycles[1]} cycles (point estimate ± the held-out RMSE of {fixed(result.holdout_rmse_cycles, 1)} cycles). This is a rough statistical range, not a confidence interval and not a failure date.
                  </p>
                  <div className="mt-4">
                    <RangeBar result={result} />
                  </div>
                  {activeExample?.actual_rul_cycles != null && (
                    <p className="mt-4 rounded-xl bg-raised/50 p-3 text-sm">
                      Actual remaining cycles for this real cell: <strong>{activeExample.actual_rul_cycles}</strong>
                    </p>
                  )}
                </Card>
                <Card title="Degradation information">
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-xl bg-raised/50 p-3">
                      <dt className="text-xs text-muted">Current SOH</dt>
                      <dd className="text-lg font-medium">{fixed(result.current_soh_percent, 1)}%</dd>
                    </div>
                    <div className="rounded-xl bg-raised/50 p-3">
                      <dt className="text-xs text-muted">End-of-life threshold</dt>
                      <dd className="text-lg font-medium">{fixed(result.end_of_life_threshold_percent, 0)}% SOH</dd>
                    </div>
                    <div className="rounded-xl bg-raised/50 p-3">
                      <dt className="text-xs text-muted">Degradation rate (5-cycle)</dt>
                      <dd className="text-lg font-medium">{fixed(result.degradation_rate_percent_per_cycle, 3)} %/cycle</dd>
                    </div>
                    <div className="rounded-xl bg-raised/50 p-3">
                      <dt className="text-xs text-muted">Model</dt>
                      <dd className="text-lg font-medium">{result.model_name}</dd>
                    </div>
                  </dl>
                </Card>
                <Warnings items={result.warnings} />
                <Card title="Prediction limitations" action={<Badge tone="warn">Read before use</Badge>}>
                  <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
                    {result.limitations.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </Card>
              </motion.div>
            ) : (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Card title="Result">
                  <div className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted">
                    <Hourglass className="h-6 w-6" aria-hidden />
                    <p>No estimate yet. Fill in the capacity history and choose “Estimate RUL”.</p>
                  </div>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </>
  );
}
