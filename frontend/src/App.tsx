import { lazy, Suspense } from "react";

const JobListPage = lazy(() => import("./JobListPage"));
const ProgressPage = lazy(() => import("./ProgressPage"));
const AnalyticsPage = lazy(() => import("./AnalyticsPage"));

function App() {
  const pathname = window.location.pathname;

  return (
    <Suspense fallback={<p>Loading…</p>}>
      {pathname === "/analytics" ? (
        <AnalyticsPage />
      ) : pathname === "/progress" ? (
        <ProgressPage />
      ) : (
        <JobListPage />
      )}
    </Suspense>
  );
}

export default App;