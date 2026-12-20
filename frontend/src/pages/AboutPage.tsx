import { Card, PageHeader } from "../components/Primitives";
import { useResource } from "../hooks/useResource";
import { api } from "../services/api";

const OBJECTIVES = [
  "Predict State of Health (SOH) from cycle-level voltage, current, temperature and timing measurements.",
  "Predict Remaining Useful Life (RUL) in cycles until the 80% SOH end-of-life threshold.",
  "Study degradation patterns across cells and flag statistically unusual cycles.",
  "Explain every prediction with SHAP and report honest, leakage-safe evaluation results.",
];

const ALGORITHMS = ["Linear Regression", "Ridge Regression", "Lasso Regression", "Random Forest Regressor", "Support Vector Regression", "XGBoost Regressor", "Isolation Forest (anomaly detection)"];

const STACK = [
  ["Frontend", "React, TypeScript, Vite, Tailwind CSS, Framer Motion, Lucide React, Recharts"],
  ["Backend", "Python, FastAPI, Pydantic"],
  ["Machine learning", "Pandas, NumPy, scikit-learn, XGBoost, SHAP, Matplotlib, Seaborn, Plotly"],
  ["Infrastructure", "Docker, Docker Compose, Nginx, Git"],
  ["Testing", "Pytest, HTTPX, Vitest, React Testing Library"],
];

const LIMITATIONS = [
  "Only four NASA cells (B0005, B0006, B0007, B0018), all cycled at 24 °C with a 2 A discharge, are used. Models cannot be expected to generalise to other chemistries, temperatures or drive cycles.",
  "Three cells train the models and one is held out, so test metrics rest on a single cell and have wide uncertainty. Leave-one-cell-out results are shown as a robustness check.",
  "The SOH model uses discharge duration, which is physically tied to capacity under constant-current discharge. It is a legitimate measured feature but makes SOH easier than a sensor-only setting.",
  "RUL errors are large relative to the cell lifetime; the indicative range is the held-out RMSE and is not a statistical confidence interval.",
  "Discharge cut-off voltages differ between cells, which affects voltage features and the anomaly detector.",
  "Capacity regeneration spikes in the NASA data can make the first 80% crossing earlier than the long-term trend.",
  "The MIT/Stanford Severson dataset was not downloadable in the build environment and is not used for any reported result.",
];

const FUTURE = [
  "Add the Severson dataset (ingestion and cross-dataset validation).",
  "Evaluate sequence-aware classical features, such as incremental-capacity curve statistics.",
  "Calibrated uncertainty for RUL, for example quantile regression or conformal prediction.",
  "Optional persistence and user accounts if multi-user history is ever required.",
];

function List({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export default function AboutPage() {
  const datasets = useResource(api.datasets);
  const secondary = datasets.data?.secondary_dataset;
  const primary = datasets.data?.primary_dataset;
  return (
    <>
      <PageHeader title="About the project" description="Machine Learning-Based Battery Health and Remaining Useful Life Prediction System: a classical machine-learning project with no language models or paid services." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Problem statement" className="lg:col-span-2">
          <p className="text-sm text-muted">Lithium-ion batteries lose capacity through repeated charge and discharge cycles. Predicting State of Health and Remaining Useful Life supports maintenance, replacement planning and lifecycle management. This system learns those relationships from historical laboratory measurements.</p>
        </Card>
        <Card title="Objectives">
          <List items={OBJECTIVES} />
        </Card>
        <Card title="Dataset sources">
          <ul className="space-y-3 text-sm text-muted">
            <li>
              <strong className="text-ink">NASA Li-ion Battery Aging Dataset</strong> (primary, used). Official page:{" "}
              <a className="text-brand underline" href={primary?.source_page ?? "https://www.nasa.gov/intelligent-systems-division/discovery-and-systems-health/pcoe/pcoe-data-set-repository/"} target="_blank" rel="noreferrer">
                NASA PCoE repository
              </a>
              . Check the repository terms before redistribution.
            </li>
            <li>
              <strong className="text-ink">MIT/Stanford Severson Battery Lifetime Dataset</strong> (secondary, {secondary?.acquired ? "present" : "not acquired"}):{" "}
              <a className="text-brand underline" href="https://data.matr.io/1/" target="_blank" rel="noreferrer">
                data.matr.io
              </a>
              . {secondary?.note}
            </li>
          </ul>
        </Card>
        <Card title="Machine-learning methodology">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted">
            <li>Parse raw cycle records and remove missing, duplicated or physically impossible samples.</li>
            <li>Summarise each discharge cycle (and the charge before it) into engineered features.</li>
            <li>SOH = capacity ÷ reference capacity × 100, using the median of each cell's first three discharges.</li>
            <li>RUL = cycles until SOH first falls below 80%, computed per cell; censored cells would never get invented labels.</li>
            <li>Preprocess inside scikit-learn pipelines (median imputation, scaling, feature selection) so no information leaks across folds.</li>
            <li>Tune with grouped cross-validation (whole cells in each fold) and test on an unseen cell.</li>
          </ol>
        </Card>
        <Card title="Algorithms">
          <List items={ALGORITHMS} />
          <p className="mt-3 text-sm text-muted">Evaluation uses MAE, MSE, RMSE and R². Hyperparameters are searched with GridSearchCV or RandomizedSearchCV on training cells only.</p>
        </Card>
        <Card title="Technology stack">
          <dl className="space-y-2 text-sm">
            {STACK.map(([name, value]) => (
              <div key={name}>
                <dt className="font-medium">{name}</dt>
                <dd className="text-muted">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card title="Limitations">
          <List items={LIMITATIONS} />
        </Card>
        <Card title="Future improvements">
          <List items={FUTURE} />
        </Card>
      </div>
    </>
  );
}
