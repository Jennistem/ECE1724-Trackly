
import { useEffect, useState } from "react";
import JobDetails from "./JobDetails";
import type { Job, StageEvent } from "./JobDetails";
import "./Trackly.css";

type ApiStageEvent = {
  id: number;
  stage: string;
  date: string;
};

type ApiStageDefinition = {
  id: number;
  name: string;
  jobId: number | null;
};

type ApiJob = {
  id: number;
  company: string;
  title: string;
  location: string | null;
  category: string | null;
  industry: string | null;
  salary: string | null;
  deadline: string | null;
  applicationUrl: string | null;
  description: string | null;
  stage: string;
  notes: string;
  stageEvents: ApiStageEvent[];
  stageDefinitions: ApiStageDefinition[];
};

type Analytics = {
  totalSubmitted: number;
  awaitingResponse: number;
  onlineAssessment: number;
  interviewing: number;
  offers: number;
  rejected: number;
  oaInvitationRate: number;
  interviewInvitationRate: number;
};

const DEFAULT_STAGES = [
  "Planned",
  "Applied",
  "Online Assessment",
  "Interview",
  "First Interview",
  "Second Interview",
  "HR Interview",
  "Offer",
  "Rejected",
];

function mapJob(job: ApiJob): Job {
  return {
    id: job.id,
    company: job.company,
    title: job.title,
    location: job.location ?? "",
    category: job.category ?? "",
    industry: job.industry ?? undefined,
    salary: job.salary ?? undefined,
    deadline: job.deadline?.slice(0, 10),
    applicationUrl: job.applicationUrl ?? undefined,
    description: job.description ?? undefined,
    stage: job.stage,
    notes: job.notes ?? "",
    customStages: job.stageDefinitions.map(
      (definition) => definition.name
    ),
    history: job.stageEvents.map((event) => ({
      id: event.id,
      stage: event.stage,
      date: event.date.slice(0, 10),
    })),
  };
}

async function apiRequest<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(
      result?.error ??
        `Request failed with status ${response.status}`
    );
  }

  return response.json() as Promise<T>;
}

function today() {
  return new Date().toLocaleDateString("en-CA");
}

function validDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const parsed = new Date(`${date}T00:00:00Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
}

function isInterview(stage: string) {
  return stage.toLowerCase().includes("interview");
}

function stageColor(stage: string) {
  if (stage === "Offer") return "offer";
  if (stage === "Rejected") return "rejected";
  if (isInterview(stage)) return "interview";
  if (!DEFAULT_STAGES.includes(stage)) return "custom";
  return "";
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "An unexpected error occurred.";
}

function ProgressPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [analytics, setAnalytics] =
    useState<Analytics | null>(null);

  const [selectedId, setSelectedId] =
    useState<number | null>(null);

  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [sort, setSort] = useState("default");

  const [draftNotes, setDraftNotes] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Load applications from PostgreSQL.
  useEffect(() => {
    let cancelled = false;

    async function loadApplications() {
      try {
        const [jobData, analyticsData] =
          await Promise.all([
            apiRequest<ApiJob[]>("/api/progress"),
            apiRequest<Analytics>(
              "/api/progress/analytics"
            ),
          ]);

        if (!cancelled) {
          setJobs(jobData.map(mapJob));
          setAnalytics(analyticsData);
        }
      } catch (error) {
        if (!cancelled) {
          setMessage(errorMessage(error));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadApplications();

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedJob = jobs.find(
    (job) => job.id === selectedId
  );

  async function refreshApplications() {
    const [jobData, analyticsData] =
      await Promise.all([
        apiRequest<ApiJob[]>("/api/progress"),
        apiRequest<Analytics>(
          "/api/progress/analytics"
        ),
      ]);

    setJobs(jobData.map(mapJob));
    setAnalytics(analyticsData);
  }

  function updateJob(
    jobId: number,
    changes: Partial<Job>
  ) {
    setJobs((previous) =>
      previous.map((job) =>
        job.id === jobId
          ? { ...job, ...changes }
          : job
      )
    );
  }

  function openDetails(job: Job) {
    setSelectedId(job.id);
    setDraftNotes(job.notes);
    setMessage("");
  }

  function closeDetails() {
    setSelectedId(null);
    setMessage("");
  }

  // Change recruitment stage.
  async function changeStage(
    job: Job,
    newStage: string
  ) {
    if (newStage === job.stage || busy) return;

    const date = window.prompt(
      "Effective date (YYYY-MM-DD):",
      today()
    );

    if (date === null) return;

    if (!validDate(date)) {
      window.alert(
        "Please enter a valid YYYY-MM-DD date."
      );
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const result = await apiRequest<ApiJob>(
        `/api/progress/${job.id}/stage`,
        {
          method: "PATCH",
          body: JSON.stringify({
            stage: newStage,
            date,
          }),
        }
      );

      updateJob(job.id, mapJob(result));
      await refreshApplications();
      setMessage("Application stage updated.");
    } catch (error) {
      window.alert(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  // Create a job-specific recruitment stage.
  async function addCustomStage(job: Job) {
    if (busy) return;

    const name = window.prompt(
      "Enter a custom recruitment stage:"
    )?.trim();

    if (!name) return;

    const existing = [
      ...DEFAULT_STAGES,
      ...job.customStages,
    ].some(
      (stage) =>
        stage.toLowerCase() ===
        name.toLowerCase()
    );

    if (existing) {
      window.alert("This stage already exists.");
      return;
    }

    const date = window.prompt(
      "Effective date (YYYY-MM-DD):",
      today()
    );

    if (date === null) return;

    if (!validDate(date)) {
      window.alert(
        "Please enter a valid YYYY-MM-DD date."
      );
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      await apiRequest<ApiStageDefinition>(
        `/api/progress/${job.id}/stages`,
        {
          method: "POST",
          body: JSON.stringify({ name }),
        }
      );

      const result = await apiRequest<ApiJob>(
        `/api/progress/${job.id}/stage`,
        {
          method: "PATCH",
          body: JSON.stringify({
            stage: name,
            date,
          }),
        }
      );

      updateJob(job.id, mapJob(result));
      await refreshApplications();
      setMessage("Custom stage added.");
    } catch (error) {
      try {
        await refreshApplications();
      } catch {
        // Preserve existing state if refresh fails.
      }

      window.alert(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  // Persist application notes.
  async function saveNotes(job: Job) {
    if (busy) return;

    setBusy(true);
    setMessage("");

    try {
      await apiRequest<ApiJob>(
        `/api/progress/${job.id}/notes`,
        {
          method: "PATCH",
          body: JSON.stringify({
            notes: draftNotes,
          }),
        }
      );

      updateJob(job.id, {
        notes: draftNotes,
      });

      setMessage("Notes saved.");
    } catch (error) {
      window.alert(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  // Edit a recorded timeline date.
  async function editEventDate(
    job: Job,
    event: StageEvent
  ) {
    if (busy) return;

    const date = window.prompt(
      `Edit date for ${event.stage} (YYYY-MM-DD):`,
      event.date
    );

    if (date === null || date === event.date) {
      return;
    }

    if (!validDate(date)) {
      window.alert(
        "Please enter a valid YYYY-MM-DD date."
      );
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      await apiRequest<ApiStageEvent>(
        `/api/progress/${job.id}/events/${event.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ date }),
        }
      );

      const updated = await apiRequest<ApiJob>(
        `/api/progress/${job.id}`
      );

      updateJob(job.id, mapJob(updated));
      setMessage("Timeline date updated.");
    } catch (error) {
      window.alert(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  function stageSelector(job: Job) {
    return (
      <select
        className={`trackly-stage ${stageColor(
          job.stage
        )}`}
        aria-label={`Stage for ${job.company}`}
        value={job.stage}
        disabled={busy}
        onChange={(event) => {
          const value = event.target.value;

          if (value === "__custom__") {
            void addCustomStage(job);
          } else {
            void changeStage(job, value);
          }
        }}
      >
        {[
          ...new Set([
            ...DEFAULT_STAGES,
            ...job.customStages,
            job.stage,
          ]),
        ].map((stage) => (
          <option key={stage} value={stage}>
            {stage}
          </option>
        ))}

        <option value="__custom__">
          + Add custom stage...
        </option>
      </select>
    );
  }

  // Application statistics.
  const submittedJobs = jobs.filter(
    (job) =>
      job.stage !== "Planned" ||
      job.history.length > 0
  );

  const interviewing = submittedJobs.filter(
    (job) => isInterview(job.stage)
  ).length;

  const assessment = submittedJobs.filter(
    (job) =>
      job.stage === "Online Assessment"
  ).length;

  const reachedOA = submittedJobs.filter(
    (job) =>
      job.history.some(
        (event) =>
          event.stage === "Online Assessment"
      )
  ).length;

  const reachedInterview = submittedJobs.filter(
    (job) =>
      job.history.some((event) =>
        isInterview(event.stage)
      )
  ).length;

  const rate = (count: number) =>
    submittedJobs.length
      ? `${(
          (count / submittedJobs.length) *
          100
        ).toFixed(1)}%`
      : "0.0%";

  const locations = [
    ...new Set(
      submittedJobs.map((job) => job.location)
    ),
  ].sort();

  const stages = [
    ...new Set(
      submittedJobs.map((job) => job.stage)
    ),
  ];

  const filteredJobs = submittedJobs
    .filter((job) => {
      const matchesSearch = (
        job.company +
        " " +
        job.title
      )
        .toLowerCase()
        .includes(search.toLowerCase());

      return (
        matchesSearch &&
        (!locationFilter ||
          job.location === locationFilter) &&
        (!stageFilter ||
          job.stage === stageFilter)
      );
    })
    .sort((a, b) => {
      if (sort === "company") {
        return a.company.localeCompare(
          b.company
        );
      }

      if (sort === "deadline") {
        return (
          a.deadline || "9999"
        ).localeCompare(
          b.deadline || "9999"
        );
      }

      return a.id - b.id;
    });

  return (
    <div className="trackly-shell">
      <aside className="trackly-sidebar">
        <div className="trackly-brand">
          ◇ Job Tracker
          <small>APPLICATION TRACKER</small>
        </div>

        <nav className="trackly-navigation">
          <div className="trackly-nav-muted">
            ▤　Job List
          </div>

          <div className="trackly-nav-active">
            ◷　Application Progress
          </div>
        </nav>

        <div className="trackly-sidebar-footer">
          Personal workspace
          <br />
          Demo user · Alex
        </div>
      </aside>

      <main className="trackly-main">
        <div className="trackly-topline">
          <span>
            Personal application workspace
          </span>

          <span className="trackly-demo-label">
            Connected to PostgreSQL
          </span>
        </div>

        {loading && (
          <div className="trackly-notice">
            Loading applications...
          </div>
        )}

        {!loading &&
          selectedId === null &&
          message && (
            <div className="trackly-notice">
              {message}
            </div>
          )}

        {selectedJob ? (
          <JobDetails
            job={selectedJob}
            draftNotes={draftNotes}
            message={message}
            busy={busy}
            onBack={closeDetails}
            onNotesChange={setDraftNotes}
            onSaveNotes={() =>
              void saveNotes(selectedJob)
            }
            onEditEventDate={(event) =>
              void editEventDate(
                selectedJob,
                event
              )
            }
            renderStageSelector={stageSelector}
          />
        ) : (
          <>
            <div className="trackly-heading">
              <div>
                <h1>
                  Application Progress
                </h1>

                <p>
                  Follow your applications
                  and record every step of
                  the process.
                </p>
              </div>
            </div>

            <div className="trackly-stats">
              {[
                [
                  "Total applied",
                  analytics?.totalSubmitted ??
                    submittedJobs.length,
                ],
                [
                  "Awaiting response",
                  analytics?.awaitingResponse ??
                    submittedJobs.filter(
                      (job) =>
                        job.stage === "Applied"
                    ).length,
                ],
                [
                  "In assessment",
                  analytics?.onlineAssessment ??
                    assessment,
                ],
                [
                  "Interviewing",
                  analytics?.interviewing ??
                    interviewing,
                ],
                [
                  "Offer",
                  analytics?.offers ??
                    submittedJobs.filter(
                      (job) =>
                        job.stage === "Offer"
                    ).length,
                ],
              ].map(([label, value]) => (
                <div
                  className="trackly-stat"
                  key={label}
                >
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>

            <div className="trackly-card">
              <div className="trackly-filters">
                <input
                  type="search"
                  aria-label="Search applications"
                  placeholder="Search jobs or companies..."
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                />

                <select
                  aria-label="Filter by location"
                  value={locationFilter}
                  onChange={(event) =>
                    setLocationFilter(
                      event.target.value
                    )
                  }
                >
                  <option value="">
                    All locations
                  </option>

                  {locations.map((location) => (
                    <option
                      key={location}
                      value={location}
                    >
                      {location}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by stage"
                  value={stageFilter}
                  onChange={(event) =>
                    setStageFilter(
                      event.target.value
                    )
                  }
                >
                  <option value="">
                    All stages
                  </option>

                  {stages.map((stage) => (
                    <option
                      key={stage}
                      value={stage}
                    >
                      {stage}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Sort applications"
                  value={sort}
                  onChange={(event) =>
                    setSort(event.target.value)
                  }
                >
                  <option value="default">
                    Default order
                  </option>

                  <option value="deadline">
                    Deadline first
                  </option>

                  <option value="company">
                    Company name
                  </option>
                </select>
              </div>

              <div className="trackly-section-header">
                <h2>
                  My applications
                  <span className="trackly-count">
                    {filteredJobs.length} jobs
                  </span>
                </h2>
              </div>

              <div className="trackly-table-wrap">
                <table className="trackly-table">
                  <thead>
                    <tr>
                      <th>
                        Position / Company
                      </th>
                      <th>Location</th>
                      <th>Category</th>
                      <th>Deadline</th>
                      <th>Current stage</th>
                      <th></th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredJobs.map((job) => (
                      <tr key={job.id}>
                        <td>
                          <button
                            className="trackly-role-link"
                            onClick={() =>
                              openDetails(job)
                            }
                          >
                            {job.title}
                          </button>
                          <small>
                            {job.company}
                          </small>
                        </td>

                        <td>
                          {job.location || "—"}
                        </td>

                        <td>
                          {job.category || "—"}
                        </td>

                        <td>
                          {job.deadline || "—"}
                        </td>

                        <td>
                          {stageSelector(job)}
                        </td>

                        <td>
                          <button
                            className="trackly-detail-link"
                            onClick={() =>
                              openDetails(job)
                            }
                          >
                            View details →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {filteredJobs.length === 0 && (
                  <div className="trackly-empty">
                    {loading
                      ? "Loading applications..."
                      : "No applications match your filters."}
                  </div>
                )}
              </div>
            </div>

            <div className="trackly-analytics">
              <h2>
                Application outcome analytics
              </h2>

              <p className="trackly-muted">
                Calculated from recorded
                stage history.
              </p>

              <div className="trackly-metrics">
                <div>
                  <span>
                    OA invitation rate
                  </span>

                  <strong>
                    {analytics
                      ? `${(
                          analytics.oaInvitationRate *
                          100
                        ).toFixed(1)}%`
                      : rate(reachedOA)}
                  </strong>
                </div>

                <div>
                  <span>
                    Interview invitation rate
                  </span>

                  <strong>
                    {analytics
                      ? `${(
                          analytics.interviewInvitationRate *
                          100
                        ).toFixed(1)}%`
                      : rate(reachedInterview)}
                  </strong>
                </div>
              </div>
            </div>

            <p className="trackly-hint">
              Summary statistics include
              all submitted applications.
              Filters only affect the table.
              Application data is stored
              in PostgreSQL.
            </p>
          </>
        )}
      </main>
    </div>
  );
}

export default ProgressPage;

