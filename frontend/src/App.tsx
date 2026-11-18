
import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router";

import Login from "./Login";
import Register from "./Register";
import Dashboard from "./Dashboard";

const JobListPage = lazy(() => import("./JobListPage"));
const ProgressPage = lazy(() => import("./ProgressPage"));
const AnalyticsPage = lazy(() => import("./AnalyticsPage"));

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<p>Loading...</p>}>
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
