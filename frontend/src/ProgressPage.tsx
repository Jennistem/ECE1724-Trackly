
import { useEffect, useState } from "react";
import JobDetails from "./JobDetails";
import type { Job, StageEvent } from "./JobDetails";
import "./Trackly.css";
import Sidebar from "./Sidebar";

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


type CategoryAnalytics = {
  key: string;
  category: string;
  applicationCount: number;
  oaCount: number;
  interviewCount: number;
  offerCount: number;
  rejectionCount: number;
  pendingCount: number;
  oaRate: number;
  interviewRate: number;
  offerRate: number;
  adjustedInterviewRate: number;
  evidenceLevel: string;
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
  reachedOA: number;
  reachedInterview: number;
  reachedOffer: number;
  offerRate: number;
  rejectionRate: number;
  categories: CategoryAnalytics[];
  insights: string[];
  methodology: {
    name: string;
    priorStrength: number;
    baselineInterviewRate: number;
    description: string;
  };
};


type PendingStageChange = {
  jobId: number;
  company: string;
  title: string;
  fromStage: string;
  toStage: string;
};

type PendingHistoricalEvent = {
  jobId: number;
  stage: string;
  date: string;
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
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function validDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const parsed = new Date(`${date}T00:00:00Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date &&
date <= today()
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

// Rejected and custom stages have no fixed rank.
function isBackwardChange(
  currentStage: string,
  nextStage: string
) {
  const sequence = [
    "Planned",
    "Applied",
    "Online Assessment",
    "Interview",
    "First Interview",
    "Second Interview",
    "HR Interview",
    "Offer",
  ];

  const currentIndex = sequence.indexOf(currentStage);
  const nextIndex = sequence.indexOf(nextStage);

  return (
    currentIndex !== -1 &&
    nextIndex !== -1 &&
    nextIndex < currentIndex
  );
}

function latestTimelineEvent(job: Job) {
  return [...job.history].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      b.id - a.id
  )[0];
}

function ProgressPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [analytics, setAnalytics] =
    useState<Analytics | null>(null);

  const [selectedId, setSelectedId] =
    useState<number | null>(null);

  const [directJob, setDirectJob] =
    useState<Job | null>(null);

  // Read navigation parameters without setting state in an effect.
  const [navigation] = useState(() => {
    const params = new URLSearchParams(
      window.location.search
    );

    const rawJobId = params.get("jobId");
    const parsedId = rawJobId === null
      ? null
      : Number(rawJobId);

    const invalidJobId =
      rawJobId !== null &&
      (
        !rawJobId.trim() ||
        !Number.isSafeInteger(parsedId) ||
        parsedId === null ||
        parsedId <= 0
      );

    return {
      jobId: invalidJobId ? null : parsedId,
      invalidJobId,
      fromJobs: params.get("from") === "jobs",
    };
  });

  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [sort, setSort] = useState("default");

  const [draftNotes, setDraftNotes] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [pendingStageChange, setPendingStageChange] =
    useState<PendingStageChange | null>(null);

  const [pendingHistoricalEvent, setPendingHistoricalEvent] =
    useState<PendingHistoricalEvent | null>(null);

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

  // Fetch a specific job, including Planned jobs that
  // are not included in the Progress list.
  useEffect(() => {
    if (navigation.jobId === null) return;

    let cancelled = false;

    async function loadSelectedJob() {
      try {
        const result = await apiRequest<ApiJob>(
          `/api/progress/${navigation.jobId}`
        );

        if (cancelled) return;

        const job = mapJob(result);

        setDirectJob(job);
        setSelectedId(job.id);
        setDraftNotes(job.notes);
        setMessage("");
      } catch (error) {
        if (!cancelled) {
          setMessage(errorMessage(error));
        }
      }
    }

    void loadSelectedJob();

    return () => {
      cancelled = true;
    };
  }, [navigation.jobId]);

  const selectedJob =
    jobs.find((job) => job.id === selectedId) ??
    (directJob?.id === selectedId ? directJob : null);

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

    setDirectJob((previous) =>
      previous?.id === jobId
        ? { ...previous, ...changes }
        : previous
    );
  }

  function openDetails(job: Job) {
    setSelectedId(job.id);
    setDirectJob(job);
    setDraftNotes(job.notes);
    setMessage("");
  }

  function closeDetails() {
    if (navigation.fromJobs) {
      window.location.assign("/");
      return;
    }

    setSelectedId(null);
    setDirectJob(null);
    setMessage("");

    const url = new URL(window.location.href);
    url.searchParams.delete("jobId");
    url.searchParams.delete("from");

    window.history.replaceState(
      null,
      "",
      url.pathname + url.search + url.hash
    );
  }

  // Save a stage event after any required confirmation.
  async function saveStageChange(
    job: Job,
    newStage: string,
    date: string
  ) {
    if (busy) return;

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

      setMessage(
        result.stage === newStage
          ? "Application stage updated."
          : "Historical event added. Current stage unchanged."
      );
    } catch (error) {
      window.alert(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  // Keep the existing native date prompt.
  // Ask for confirmation when entering a historical event.
  async function recordStageChange(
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
        "Please enter a valid date that is not in the future (YYYY-MM-DD)."
      );
      return;
    }

    const latestEvent = latestTimelineEvent(job);

    if (latestEvent && date < latestEvent.date) {
      setPendingHistoricalEvent({
        jobId: job.id,
        stage: newStage,
        date,
      });
      return;
    }

    await saveStageChange(job, newStage, date);
  }

  // Preserve the existing backward-stage confirmation.
  function requestStageChange(
    job: Job,
    newStage: string
  ) {
    if (newStage === job.stage || busy) return;

    if (isBackwardChange(job.stage, newStage)) {
      setPendingStageChange({
        jobId: job.id,
        company: job.company,
        title: job.title,
        fromStage: job.stage,
        toStage: newStage,
      });
      return;
    }

    void recordStageChange(job, newStage);
  }

  function confirmRecordChange() {
    if (!pendingStageChange || busy) return;

    const job =
      jobs.find(
        (item) => item.id === pendingStageChange.jobId
      ) ??
      (directJob?.id === pendingStageChange.jobId
        ? directJob
        : null);

    const nextStage = pendingStageChange.toStage;
    setPendingStageChange(null);

    if (job) {
      void recordStageChange(job, nextStage);
    }
  }

  function confirmHistoricalEvent() {
    if (!pendingHistoricalEvent || busy) return;

    const pending = pendingHistoricalEvent;

    const job =
      jobs.find(
        (item) => item.id === pending.jobId
      ) ??
      (directJob?.id === pending.jobId
        ? directJob
        : null);

    setPendingHistoricalEvent(null);

    if (job) {
      void saveStageChange(
        job,
        pending.stage,
        pending.date
      );
    }
  }

  function correctStageMistake() {
    if (!pendingStageChange || busy) return;

    const job =
      jobs.find(
        (item) => item.id === pendingStageChange.jobId
      ) ??
      (directJob?.id === pendingStageChange.jobId
        ? directJob
        : null);

    setPendingStageChange(null);

    if (!job) return;

    openDetails(job);

    setMessage(
      "To correct a mistake, delete the incorrect " +
      "event from the Application timeline below."
    );

    window.setTimeout(() => {
      document
        .getElementById("application-timeline")
        ?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
    }, 100);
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
        "Please enter a valid date that is not in the future (YYYY-MM-DD)."
      );
      return;
    }

    const latestEvent = latestTimelineEvent(job);

    // Warn before creating the custom stage if it is historical.
    if (
      latestEvent &&
      date < latestEvent.date
    ) {
      const confirmed = window.confirm(
        "Add historical event?\n\n" +
        "The date you selected is earlier than your " +
        "current stage's date.\n\n" +
        "This will add a historical event to your " +
        "timeline without changing your current " +
        "application stage.\n\n" +
        "Do you want to continue?"
      );

      if (!confirmed) return;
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

      setMessage(
        result.stage === name
          ? "Custom stage added."
          : "Historical custom stage added. Current stage unchanged."
      );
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

  // Save application notes.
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

  // Edit an existing timeline date.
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
        "Please enter a valid date that is not in the future (YYYY-MM-DD)."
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
      await refreshApplications();

      setMessage("Timeline date updated.");
    } catch (error) {
      window.alert(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  // Delete one incorrect timeline event.
  async function deleteEvent(
    job: Job,
    event: StageEvent
  ) {
    if (busy) return;

    const latestEvent = latestTimelineEvent(job);
    const deletingLatest =
      event.id === latestEvent?.id;

    const warning = deletingLatest
      ? "This is the latest event by effective date. " +
        "Deleting it will restore the previous " +
        "chronological stage (or Planned if no " +
        "events remain)."
      : "This is an older timeline event. " +
        "Deleting it will not change the " +
        "current recruitment stage.";

    const confirmed = window.confirm(
      `Delete this timeline event?\n\n` +
        `${event.stage} — ${event.date}\n\n` +
        `${warning}\n\n` +
        `This action cannot be undone.`
    );

    if (!confirmed) return;

    setBusy(true);
    setMessage("");

    try {
      await apiRequest<{
        message: string;
        deletedEventId: number;
        restoredStage: boolean;
        job: ApiJob;
      }>(
        `/api/progress/${job.id}/events/${event.id}`,
        {
          method: "DELETE",
        }
      );

      const updated = await apiRequest<ApiJob>(
        `/api/progress/${job.id}`
      );

      updateJob(job.id, mapJob(updated));
      await refreshApplications();

      setMessage(
        "Timeline event deleted. " +
        "Application statistics have been updated."
      );
    } catch (error) {
      try {
        await refreshApplications();
      } catch {
        // Keep the original error visible.
      }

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
            requestStageChange(job, value);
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

  // Summary statistics and filtering.
  const submittedJobs = jobs.filter(
    (job) =>
      job.stage !== "Planned" ||
      job.history.length > 0
  );

  const interviewing = submittedJobs.filter(
    (job) => isInterview(job.stage)
  ).length;

  const assessment = submittedJobs.filter(
    (job) => job.stage === "Online Assessment"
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

  const stages = DEFAULT_STAGES;

  const filteredJobs = submittedJobs
    .filter((job) => {
      const matchesSearch = (
        job.company + " " + job.title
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
        return a.company.localeCompare(b.company);
      }

      if (sort === "deadline") {
        return (a.deadline || "9999").localeCompare(
          b.deadline || "9999"
        );
      }

      return a.id - b.id;
    });

  return (
    <div className="trackly-shell">
      <Sidebar currentPage="progress" />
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
          (message || navigation.invalidJobId) && (
            <div className="trackly-notice">
              {message || "Invalid job ID in URL."}
            </div>
          )}

        {selectedJob ? (
          <JobDetails
            job={selectedJob}
            draftNotes={draftNotes}
            message={message}
            busy={busy}
            onBack={closeDetails}
            backLabel={
              navigation.fromJobs
                ? "Back to Job List"
                : "Back to Application Progress"
            }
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
            onDeleteEvent={(event) =>
              void deleteEvent(
                selectedJob,
                event
              )
            }
            renderStageSelector={stageSelector}
            onJobSaved={refreshApplications}
          />
        ) : (
          <>
            <div className="trackly-heading">
              <div>
                <h1>Application Progress</h1>

                <p>
                  Follow your applications and
                  record every step of the process.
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
                      (job) => job.stage === "Applied"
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
                      (job) => job.stage === "Offer"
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
                      <th>Position / Company</th>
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
                    No applications match your filters.
                  </div>
                )}
              </div>
            </div>


            <div className="trackly-analytics">
  <h2>Application outcome analytics</h2>
  <p className="trackly-muted">
    Understand your application outcomes and identify
    patterns across job categories.
  </p>

  <div className="trackly-metrics">
    {[
      {
        label: "OA invitation rate",
        value: analytics?.oaInvitationRate ??
          (submittedJobs.length
            ? reachedOA / submittedJobs.length
            : 0),
        count: analytics?.reachedOA ?? reachedOA,
      },
      {
        label: "Interview invitation rate",
        value: analytics?.interviewInvitationRate ??
          (submittedJobs.length
            ? reachedInterview / submittedJobs.length
            : 0),
        count: analytics?.reachedInterview ??
          reachedInterview,
      },
      {
        label: "Offer rate",
        value: analytics?.offerRate ?? 0,
        count: analytics?.reachedOffer ?? 0,
      },
      {
        label: "Rejection rate",
        value: analytics?.rejectionRate ?? 0,
        count: analytics?.rejected ?? 0,
      },
    ].map((metric) => (
      <div key={metric.label}>
        <span>{metric.label}</span>
        <strong>
          {(metric.value * 100).toFixed(1)}%
        </strong>
        <small style={{ display: "block", marginTop: 6 }}>
          {metric.count} of{" "}
          {analytics?.totalSubmitted ??
            submittedJobs.length} applications
        </small>
      </div>
    ))}
  </div>

  <div style={{ marginTop: 30 }}>
    <h3>Interview outcomes by job category</h3>
    <p className="trackly-muted">
      Compare observed interview invitation rates
      with estimates adjusted for sample size.
    </p>

    {analytics?.categories?.length ? (
      <div style={{ display: "grid", gap: 18, marginTop: 20 }}>
        {analytics.categories.slice(0, 5).map((category) => (
          <div key={category.key}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                marginBottom: 8,
                flexWrap: "wrap",
              }}
            >
              <strong>{category.category}</strong>
              <span className="trackly-muted">
                {category.interviewCount} /{" "}
                {category.applicationCount} interviews
              </span>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "115px minmax(0, 1fr) 55px",
                gap: 10,
                alignItems: "center",
                marginBottom: 6,
              }}
            >
              <small>Observed</small>
              <div
                style={{
                  background: "#e5e7eb",
                  borderRadius: 6,
                  height: 12,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${category.interviewRate * 100}%`,
                    height: "100%",
                    background: "#64748b",
                  }}
                />
              </div>
              <small>
                {(category.interviewRate * 100).toFixed(1)}%
              </small>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "115px minmax(0, 1fr) 55px",
                gap: 10,
                alignItems: "center",
              }}
            >
              <small>Adjusted</small>
              <div
                style={{
                  background: "#e5e7eb",
                  borderRadius: 6,
                  height: 12,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${
                      category.adjustedInterviewRate * 100
                    }%`,
                    height: "100%",
                    background: "#6366f1",
                  }}
                />
              </div>
              <small>
                {(
                  category.adjustedInterviewRate * 100
                ).toFixed(1)}%
              </small>
            </div>

            <small
              className="trackly-muted"
              style={{ display: "block", marginTop: 6 }}
            >
              {category.applicationCount < 5
                ? "Very limited data — interpret cautiously."
                : category.applicationCount < 15
                  ? "Limited data — estimates may change."
                  : "More observations available."}
            </small>
          </div>
        ))}
      </div>
    ) : (
      <p className="trackly-muted">
        Add applications to see category comparisons.
      </p>
    )}

    {analytics && analytics.categories.length > 5 && (
      <p className="trackly-muted" style={{ marginTop: 16 }}>
        Showing the five largest categories out of{" "}
        {analytics.categories.length}.
      </p>
    )}
  </div>

  <div style={{ marginTop: 30 }}>
    <h3>What your results suggest</h3>
    {analytics?.insights?.length ? (
      <div style={{ display: "grid", gap: 12, marginTop: 14 }}>
        {analytics.insights.map((insight, index) => (
          <p
            key={index}
            style={{
              margin: 0,
              padding: "12px 16px",
              background: "rgba(99, 102, 241, 0.06)",
              borderRadius: 8,
              lineHeight: 1.6,
            }}
          >
            {insight}
          </p>
        ))}
      </div>
    ) : (
      <p className="trackly-muted">
        Your personalized insights will appear here
        as you track more applications.
      </p>
    )}
  </div>

  <details style={{ marginTop: 24 }}>
    <summary style={{ cursor: "pointer" }}>
      How are adjusted estimates calculated?
    </summary>
    <p className="trackly-muted" style={{ marginTop: 12 }}>
      {analytics?.methodology.description ??
        "Adjusted estimates account for differences in sample size."}
    </p>
    <p className="trackly-muted">
      An observed rate is the number of applications
      reaching an interview divided by the number of
      submitted applications. An adjusted estimate
      also considers the overall interview rate, so
      a category with only one or two applications
      does not automatically appear exceptionally
      successful or unsuccessful.
    </p>
    <p className="trackly-muted">
      These numbers describe recorded outcomes, not
      guaranteed future probabilities. Applications
      still in progress can lower the observed rates.
    </p>
  </details>
</div>

            <p className="trackly-hint">
              Summary statistics include all
              submitted applications. Filters only
              affect the table. Application data
              is stored in PostgreSQL.
            </p>
          </>
        )}
      </main>

      {/* Existing backward-stage correction dialog */}
      {pendingStageChange && (
        <div
          className="trackly-modal-overlay"
          role="presentation"
        >
          <div
            className="trackly-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="trackly-modal-title"
            aria-describedby="trackly-modal-description"
          >
            <h2 id="trackly-modal-title">
              Move to an earlier stage?
            </h2>

            <p className="trackly-muted">
              {pendingStageChange.company} ·{" "}
              {pendingStageChange.title}
            </p>

            <p id="trackly-modal-description">
              You're changing the stage from{" "}
              <strong>
                {pendingStageChange.fromStage}
              </strong>{" "}
              to{" "}
              <strong>
                {pendingStageChange.toStage}
              </strong>
              .
            </p>

            <div className="trackly-modal-options">
              <div>
                <strong>Record change</strong>
                <p>
                  Add a new timeline event. Previous
                  events remain in the history and
                  continue contributing to analytics.
                </p>
              </div>

              <div>
                <strong>Correct mistake</strong>
                <p>
                  Open Job Details to delete an
                  incorrect timeline event instead.
                  No new stage will be recorded.
                </p>
              </div>
            </div>

            <div className="trackly-modal-actions">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  setPendingStageChange(null)
                }
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={correctStageMistake}
              >
                Correct mistake
              </button>

              <button
                type="button"
                className="trackly-primary"
                disabled={busy}
                onClick={confirmRecordChange}
              >
                Record change
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Historical-event confirmation dialog */}
      {pendingHistoricalEvent && (
        <div
          className="trackly-modal-overlay"
          role="presentation"
        >
          <div
            className="trackly-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="historical-modal-title"
            aria-describedby="historical-modal-description"
          >
            <h2 id="historical-modal-title">
              Add historical event?
            </h2>

            <p id="historical-modal-description">
              The date you selected is earlier than
              your current stage's date.
            </p>

            <p>
              This will add a historical event to your
              timeline{" "}
              <strong>
                without changing your current
                application stage
              </strong>
              .
            </p>

            <p>
              Do you want to continue?
            </p>

            <div className="trackly-modal-actions">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  setPendingHistoricalEvent(null)
                }
              >
                Cancel
              </button>

              <button
                type="button"
                className="trackly-primary"
                disabled={busy}
                onClick={confirmHistoricalEvent}
              >
                Add Event
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ProgressPage;
