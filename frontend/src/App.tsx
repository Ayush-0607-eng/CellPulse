import { MotionConfig } from "framer-motion";
import { Route, Routes } from "react-router-dom";
import AppLayout from "./layouts/AppLayout";
import AboutPage from "./pages/AboutPage";
import DatasetExplorerPage from "./pages/DatasetExplorerPage";
import ExplainabilityPage from "./pages/ExplainabilityPage";
import HealthPredictionPage from "./pages/HealthPredictionPage";
import ModelComparisonPage from "./pages/ModelComparisonPage";
import OverviewPage from "./pages/OverviewPage";
import RulPredictionPage from "./pages/RulPredictionPage";
import { EmptyState } from "./components/States";

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<OverviewPage />} />
          <Route path="health" element={<HealthPredictionPage />} />
          <Route path="rul" element={<RulPredictionPage />} />
          <Route path="models" element={<ModelComparisonPage />} />
          <Route path="explain" element={<ExplainabilityPage />} />
          <Route path="datasets" element={<DatasetExplorerPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="*" element={<EmptyState title="Page not found">Use the navigation to return to a valid page.</EmptyState>} />
        </Route>
      </Routes>
    </MotionConfig>
  );
}
