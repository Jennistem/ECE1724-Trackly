import { lazy, Suspense } from "react";

const JobListPage = lazy(() => import("./JobListPage"));
const ProgressPage = lazy(() => import("./ProgressPage"));

function App() {
    const isProgressPage = window.location.pathname === "/progress";

    return (
        <Suspense fallback={<p>Loading…</p>}>
            {isProgressPage ? <ProgressPage /> : <JobListPage />}
        </Suspense>
    );
}

export default App;