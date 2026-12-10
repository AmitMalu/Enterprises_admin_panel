import { lazy } from "react";
import { Route } from "react-router-dom";

const MonitoringDashboardPage = lazy(() => import("../Pages/Monitoring/MonitoringDashboardPage"));
const MonitoringRulesPage = lazy(() => import("../Pages/Monitoring/MonitoringRulesPage"));

export const MonitoringRoutes = (
  <>
    <Route path="/monitoring" element={<MonitoringDashboardPage />} />
    <Route path="/monitoring/rules" element={<MonitoringRulesPage />} />
  </>
);
