
import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router";

import Login from "./Login";
import Register from "./Register";
import Dashboard from "./Dashboard";

const JobListPage = lazy(() => import("./JobListPage"));
const ProgressPage = lazy(() => import("./ProgressPage"));
const AnalyticsPage = lazy(() => import("./AnalyticsPage"));

function PageLoader() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-slate-50">
      <img
        src="/trackly-logo.svg"
        alt="Trackly"
        className="w-56 max-w-[80vw] h-auto object-contain"
      />

      <div className="flex items-center gap-2 text-sm text-slate-500">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" />
        <span>Getting things ready...</span>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Suspense
        fallback={<PageLoader />}
>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/jobs" element={<JobListPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
