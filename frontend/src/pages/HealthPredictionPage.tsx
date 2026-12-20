import { AnimatePresence, motion } from "framer-motion";
import { RotateCcw, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import ContributionChart from "../charts/ContributionChart";
import ExampleChips from "../components/ExampleChips";
import HoldToConfirm from "../components/HoldToConfirm";
import PredictionForm from "../components/PredictionForm";
import { Badge, Card, PageHeader } from "../components/Primitives";
import ProgressButton from "../components/ProgressButton";
import SohGauge from "../components/SohGauge";
import Warnings from "../components/Warnings";
import { useToast } from "../contexts/ToastContext";
import { useExamples } from "../hooks/useExamples";
import { ApiError, api } from "../services/api";
import type { AnomalyPrediction, ExampleRow, SohPrediction } from "../types/api";
import { fixed } from "../utils/format";
import { SOH_FIELDS, emptyValues, toPayload, validateValues, valuesFromExample, type FormValues } from "../utils/formSchemas";

export default function HealthPredictionPage() {
  const examples = useExamples();
  const { notify } = useToast();
  const [values, setValues] = useState<FormValues>(emptyValues(SOH_FIELDS));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [activeExample, setActiveExample] = useState<ExampleRow | null>(null);
  const [result, setResult] = useState<SohPrediction | null>(null);
  const [anomaly, setAnomaly] = useState<AnomalyPrediction | null>(null);
  const prefilled = useRef(false);

  const applyExample = (example: ExampleRow) => {
    setValues(valuesFromExample(example.soh_input, SOH_FIELDS));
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
    const found = validateValues(values, SOH_FIELDS);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      notify("error", "Please correct the highlighted fields.");
      return false;
    }
    const payload = toPayload(values, SOH_FIELDS);
    try {
      const prediction = await api.predictSoh(payload);
      setResult(prediction);
      const anomalyPayload = Object.fromEntries(
        ["mean_voltage", "min_voltage", "voltage_std", "mean_temperature", "max_temperature", "temperature_rise", "discharge_duration_s", "charge_duration_s"].map((name) => [name, payload[name]]),
      );
      setAnomaly(await api.predictAnomaly(anomalyPayload).catch(() => null));
      notify("success", `Predicted SOH ${prediction.predicted_soh_percent.toFixed(1)}%`);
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
    setValues(emptyValues(SOH_FIELDS));
    setErrors({});
    setResult(null);
    setAnomaly(null);
    setActiveExample(null);
    notify("info", "Form cleared.");
  };

  return (
    <>
      <PageHeader title="Battery Health Prediction" description="Enter the measurement summary of one discharge cycle (and the charge before it) to estimate the State of Health from the trained model." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Card title="Cycle measurements" subtitle="All values are validated in the browser and again on the server.">
          <div className="space-y-5">
            <ExampleChips examples={examples} activeId={activeExample?.id ?? null} onSelect={applyExample} />
            <PredictionForm fields={SOH_FIELDS} values={values} errors={errors} onChange={edit} idPrefix="soh" />
            <div className="flex flex-wrap items-center gap-3">
              <ProgressButton onAction={predict} workingLabel="Predicting" doneLabel="Predicted">
                <Zap className="h-4 w-4" aria-hidden /> Predict SOH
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
              <motion.div key="result" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6" data-testid="soh-result">
                <Card title="Predicted State of Health">
                  <SohGauge value={result.predicted_soh_percent} category={result.health_category} />
                  <p className="mt-3 text-center text-sm text-muted">{result.category_description}</p>
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-xl bg-raised/50 p-3">
                      <dt className="text-xs text-muted">Model</dt>
                      <dd className="font-medium">{result.model_name}</dd>
                    </div>
                    <div className="rounded-xl bg-raised/50 p-3">
                      <dt className="text-xs text-muted">Typical held-out error</dt>
                      <dd className="font-medium">±{fixed(result.holdout_rmse_percentage_points, 2)} pp (RMSE)</dd>
                    </div>
                    {activeExample && (
                      <div className="col-span-2 rounded-xl bg-raised/50 p-3">
                        <dt className="text-xs text-muted">Measured SOH for this real cycle (from capacity)</dt>
                        <dd className="font-medium">{fixed(activeExample.actual_soh_percent, 2)}%</dd>
                      </div>
                    )}
                  </dl>
                </Card>
                <Warnings items={result.warnings} />
                <Card title="Why this prediction?" subtitle="Top SHAP contributions in percentage points relative to the average prediction.">
                  <ContributionChart contributions={result.explanation} unit="SOH points" limit={5} />
                </Card>
                {anomaly && (
                  <Card title="Anomaly check" action={<Badge tone={anomaly.is_anomalous ? "warn" : "good"}>{anomaly.is_anomalous ? "Unusual pattern" : "Typical pattern"}</Badge>}>
                    <p className="text-sm">{anomaly.interpretation}</p>
                    <ul className="mt-3 space-y-1 text-sm text-muted">
                      {anomaly.top_deviations.map((item) => (
                        <li key={item.feature}>
                          {item.label}: {fixed(item.value, 3)} ({item.robust_z_score >= 0 ? "+" : ""}
                          {fixed(item.robust_z_score, 1)} robust σ)
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs text-muted">{anomaly.caveat}</p>
                  </Card>
                )}
                <Card title="Input measurements">
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    {SOH_FIELDS.map((field) => (
                      <div key={field.name} className="flex justify-between gap-2 border-b border-line/30 py-1">
                        <dt className="text-muted">{field.label}</dt>
                        <dd className="tabular-nums">
                          {fixed(result.inputs[field.name], 3)} {field.unit}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </Card>
              </motion.div>
            ) : (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Card title="Result">
                  <div className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted">
                    <Zap className="h-6 w-6" aria-hidden />
                    <p>No prediction yet. Fill in the measurements and choose “Predict SOH”.</p>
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
