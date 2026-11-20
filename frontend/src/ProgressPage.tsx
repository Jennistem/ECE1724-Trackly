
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
  "Interview Invitation",
  "Interview",
  "Offer",
  "Rejected",
];

const COMPLETED_STAGES = ["Offer", "Rejected"];

function isCompleted(stage: string) {
  return COMPLETED_STAGES.includes(stage);
}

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

function isBackwardChange(
  currentStage: string,
  nextStage: string
) {
  const sequence = [
    "Planned",
    "Applied",
    "Online Assessment",
    "Interview Invitation",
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

function sortedTimeline(job: Job) {
  return [...job.history].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      b.id - a.id
  );
}

function latestTimelineEvent(job: Job) {
  return sortedTimeline(job)[0];
}

function ProgressPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [analytics, setAnalytics] =
    useState<Analytics | null>(null);

  const [selectedId, setSelectedId] =
    useState<number | null>(null);

  const [directJob, setDirectJob] =
    useState<Job | null>(null);

  const [navigation] = useState(() => {
    const params = new URLSearchParams(
      window.location.search
    );

    const rawJobId = params.get("jobId");
    const parsedId =
      rawJobId === null ? null : Number(rawJobId);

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
  const [locationFilter, setLocationFilter] =
    useState("");
  const [stageFilter, setStageFilter] =
    useState("");
  const [sort, setSort] = useState("default");
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [activePage, setActivePage] = useState(1);
  const [completedPage, setCompletedPage] = useState(1);
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedBulkIds, setSelectedBulkIds] = useState<number[]>([]);
  const [bulkStage, setBulkStage] = useState("");
  const [bulkDate, setBulkDate] = useState(today());
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);


  // Filtering and sorting change which records belong to each page.
  useEffect(() => {
    setActivePage(1);
    setCompletedPage(1);
  }, [search, locationFilter, stageFilter, sort, rowsPerPage]);

  const [draftNotes, setDraftNotes] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [pendingStageChange, setPendingStageChange] =
    useState<PendingStageChange | null>(null);

  const [
    pendingHistoricalEvent,
    setPendingHistoricalEvent,
  ] = useState<PendingHistoricalEvent | null>(null);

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

  // Support direct navigation from Job List,
  // including Planned jobs.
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

    const updatedJobs = jobData.map(mapJob);

    setJobs(updatedJobs);
    setAnalytics(analyticsData);

    // Also refresh a directly opened job from Job List.
    if (directJob) {
      const matchingJob = updatedJobs.find(
        (job) => job.id === directJob.id
      );

      if (matchingJob) {
        setDirectJob(matchingJob);
      } else {
        const result = await apiRequest<ApiJob>(
          `/api/progress/${directJob.id}`
        );
        setDirectJob(mapJob(result));
      }
    }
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

  async function addCustomStage(job: Job) {
    if (busy || isCompleted(job.stage)) return;

    const name = window.prompt(
      "Enter a custom recruitment stage:"
    )?.trim();

    if (!name) return;

    const existing = [
      ...DEFAULT_STAGES,
      ...job.customStages,
    ].some(
      (stage) =>
        stage.toLowerCase() === name.toLowerCase()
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

  // NEW: Return a completed application to its
  // previous active recruitment stage.
  async function returnToActive(job: Job) {
    if (busy || !isCompleted(job.stage)) return;

    const timeline = sortedTimeline(job);
    const latestEvent = timeline[0];
    const previousEvent = timeline[1];

    // The current terminal outcome must be the
    // latest chronological event.
    if (
      !latestEvent ||
      latestEvent.stage !== job.stage
    ) {
      window.alert(
        "Could not identify the latest completed-stage " +
        "event. Please review the Application timeline " +
        "in Job Details before making changes."
      );
      return;
    }

    // Do not silently restore another terminal stage
    // or move a submitted job back to Planned.
    if (
      !previousEvent ||
      isCompleted(previousEvent.stage) ||
      previousEvent.stage === "Planned"
    ) {
      window.alert(
        "There is no previous active application " +
        "stage to restore.\n\n" +
        "Please review the Application timeline " +
        "in Job Details to correct the history."
      );
      return;
    }

    const confirmed = window.confirm(
      `Return this application to active?\n\n` +
      `${job.title} at ${job.company}\n\n` +
      `Current outcome: ${job.stage}\n` +
      `Restore stage: ${previousEvent.stage}\n\n` +
      `This will delete the latest ${job.stage} ` +
      `event from the timeline and restore ` +
      `${previousEvent.stage}.\n\n` +
      `The deleted event will no longer contribute ` +
      `to your analytics. This cannot be undone.`
    );

    if (!confirmed) return;

    setBusy(true);
    setMessage("");

    try {
      const result = await apiRequest<{
        message: string;
        deletedEventId: number;
        restoredStage: boolean;
        job: ApiJob;
      }>(
        `/api/progress/${job.id}/events/${latestEvent.id}`,
        {
          method: "DELETE",
        }
      );

      updateJob(job.id, mapJob(result.job));
      await refreshApplications();

      if (result.job.stage !== previousEvent.stage) {
        setMessage(
          "The timeline was updated, but the restored " +
          "stage was unexpected. Please review Job Details."
        );
      } else {
        setMessage(
          `Application returned to active at ` +
          `${previousEvent.stage}.`
        );
      }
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

  // Completed applications use a limited workflow.
  // Active applications keep the regular stage selector.
  function stageSelector(job: Job) {
    if (isCompleted(job.stage)) {
      return (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            flexWrap: "nowrap",
          }}
        >
          <span
            className={`trackly-stage ${stageColor(
              job.stage
            )}`}
            style={{
              display: "inline-block",
              padding: "7px 10px",
              borderRadius: "6px",
            }}
          >
            {job.stage}
          </span>

          <button
            type="button"
            disabled={busy}
            onClick={() => void returnToActive(job)}
            title="Restore the previous active stage"
            style={{
              padding: "7px 10px",
              border: "1px solid #cbd5e1",
              borderRadius: "6px",
              background: "transparent",
              color: "inherit",
              cursor: busy ? "wait" : "pointer",
              fontSize: "12px",
              whiteSpace: "nowrap",
            }}
          >
            Return to active
          </button>
        </div>
      );
    }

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

  // Summary statistics include all submitted jobs,
  // regardless of whether they are active or completed.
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


  // Only active applications determine available location filters.
  const locations = [
    ...new Set(
      submittedJobs
        .filter((job) => !isCompleted(job.stage))
        .map((job) => job.location)
        .filter((location) => location.trim() !== "")
    ),
  ].sort();

  // Stage filter intentionally shows default stages only.
  const stages = DEFAULT_STAGES;

  // Filters and sorting apply to active applications only.
  const activeJobs = submittedJobs
    .filter((job) => !isCompleted(job.stage))
    .filter((job) => {
      const matchesSearch = (
        job.company + " " + job.title
      )
        .toLowerCase()
        .includes(search.toLowerCase());

      return (
        matchesSearch &&
        (!locationFilter || job.location === locationFilter) &&
        (!stageFilter ||
          (stageFilter === "Interview"
            ? isInterview(job.stage) &&
              job.stage.trim().toLowerCase() !== "interview invitation"
            : job.stage === stageFilter))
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

  // The completed archive remains independent of active filters.
  const completedJobs = submittedJobs.filter(
    (job) => isCompleted(job.stage)
  );

  const activePageCount = Math.max(1, Math.ceil(activeJobs.length / rowsPerPage));
  const completedPageCount = Math.max(1, Math.ceil(completedJobs.length / rowsPerPage));
  const safeActivePage = Math.min(activePage, activePageCount);
  const safeCompletedPage = Math.min(completedPage, completedPageCount);
  const pagedActiveJobs = activeJobs.slice(
    (safeActivePage - 1) * rowsPerPage,
    safeActivePage * rowsPerPage
  );
  const pagedCompletedJobs = completedJobs.slice(
    (safeCompletedPage - 1) * rowsPerPage,
    safeCompletedPage * rowsPerPage
  );

  // Selection persists across pages. Completed applications cannot be bulk-edited.
  const selectedActiveIds = selectedBulkIds.filter((id) =>
    submittedJobs.some((job) => job.id === id && !isCompleted(job.stage))
  );
  const selectedActiveJobs = submittedJobs.filter((job) =>
    selectedActiveIds.includes(job.id)
  );
  const selectedOnPage = pagedActiveJobs.filter((job) =>
    selectedActiveIds.includes(job.id)
  ).length;
  const allOnPageSelected = pagedActiveJobs.length > 0 &&
    selectedOnPage === pagedActiveJobs.length;
  const filteredActiveSelected = activeJobs.length > 0 &&
    activeJobs.every((job) => selectedActiveIds.includes(job.id));

  function toggleBulkJob(id: number, checked: boolean) {
    setSelectedBulkIds((previous) => checked
      ? [...new Set([...previous, id])]
      : previous.filter((item) => item !== id));
  }

  function toggleBulkPage(checked: boolean) {
    const pageIds = new Set(pagedActiveJobs.map((job) => job.id));
    setSelectedBulkIds((previous) => checked
      ? [...new Set([...previous, ...pageIds])]
      : previous.filter((id) => !pageIds.has(id)));
  }

  function toggleAllFiltered(checked: boolean) {
    const filteredIds = new Set(activeJobs.map((job) => job.id));
    setSelectedBulkIds((previous) => checked
      ? [...new Set([...previous, ...filteredIds])]
      : previous.filter((id) => !filteredIds.has(id)));
  }

  function prepareBulkUpdate() {
    if (busy || bulkSaving || selectedActiveJobs.length === 0 || !bulkStage) return;
    if (!validDate(bulkDate)) {
      window.alert("Choose a valid effective date that is not in the future.");
      return;
    }
    const backward = selectedActiveJobs.filter((job) =>
      isBackwardChange(job.stage, bulkStage)
    );
    if (backward.length) {
      window.alert(`${backward.length} selected application(s) would move backwards. ` +
        "Use their individual stage controls to review those changes.");
      return;
    }
    const historical = selectedActiveJobs.filter((job) => {
      const latest = latestTimelineEvent(job);
      return latest && bulkDate < latest.date;
    });
    if (historical.length) {
      window.alert(`${historical.length} selected application(s) have a later timeline event. ` +
        "Choose a newer date or edit those applications individually.");
      return;
    }
    const alreadyAtStage = selectedActiveJobs.filter((job) => job.stage === bulkStage);
    if (alreadyAtStage.length === selectedActiveJobs.length) {
      window.alert("All selected applications are already at this stage.");
      return;
    }
    setBulkConfirmOpen(true);
  }

  async function applyBulkUpdate() {
    if (busy || bulkSaving || !bulkConfirmOpen) return;
    const targets = selectedActiveJobs.filter((job) => job.stage !== bulkStage);
    if (!targets.length) {
      setBulkConfirmOpen(false);
      return;
    }
    setBulkSaving(true);
    setBusy(true);
    setMessage("");
    const successfulIds: number[] = [];
    const failures: string[] = [];
    try {
      // Reuse the existing timeline-preserving stage endpoint for each job.
      for (const job of targets) {
        try {
          await apiRequest<ApiJob>(`/api/progress/${job.id}/stage`, {
            method: "PATCH",
            body: JSON.stringify({ stage: bulkStage, date: bulkDate }),
          });
          successfulIds.push(job.id);
        } catch (error) {
          failures.push(`${job.company} — ${job.title}: ${errorMessage(error)}`);
        }
      }
      try {
        await refreshApplications();
      } catch (error) {
        failures.push(`Refresh failed: ${errorMessage(error)}`);
      }
      setSelectedBulkIds((previous) => previous.filter((id) => !successfulIds.includes(id)));
      setBulkConfirmOpen(false);
      setMessage(`${successfulIds.length} application(s) updated.` +
        (failures.length ? ` ${failures.length} error(s); see details in the alert.` : ""));
      if (failures.length) {
        window.alert("Some updates could not be completed:\n\n" + failures.join("\n"));
      }
    } finally {
      setBulkSaving(false);
      setBusy(false);
    }
  }

  function renderPagination(
    total: number,
    currentPage: number,
    setPage: (page: number) => void,
    label: string
  ) {
    const pageCount = Math.max(1, Math.ceil(total / rowsPerPage));
    const start = total === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1;
    const end = Math.min(total, currentPage * rowsPerPage);

    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", padding: "12px 4px" }}>
        <span className="trackly-muted" aria-live="polite">
          {label}: {start}–{end} of {total}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <label className="trackly-muted" htmlFor={`rows-${label.replace(/\s/g, "-")}`}>
            Rows per page
          </label>
          <select
            id={`rows-${label.replace(/\s/g, "-")}`}
            aria-label="Rows per page"
            value={rowsPerPage}
            onChange={(event) => setRowsPerPage(Number(event.target.value))}
          >
            {[5, 8, 10, 20].map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
          <button
            type="button"
            aria-label={`Previous ${label.toLowerCase()} page`}
            disabled={currentPage <= 1}
            onClick={() => setPage(Math.max(1, currentPage - 1))}
            style={{
              display: "inline-flex", alignItems: "center", justifyContent: "center",
              gap: 7, minHeight: 36, padding: "7px 13px", borderRadius: 10,
              border: `1px solid ${currentPage <= 1 ? "#e5e7eb" : "#c7d2fe"}`,
              background: currentPage <= 1 ? "#f8fafc" : "#eef2ff",
              color: currentPage <= 1 ? "#94a3b8" : "#4338ca",
              fontSize: 13, fontWeight: 600,
              cursor: currentPage <= 1 ? "not-allowed" : "pointer",
              transition: "background 150ms ease, border-color 150ms ease",
            }}
          >
            <span aria-hidden="true" style={{ fontSize: 17, lineHeight: 1 }}>‹</span>
            Previous
          </button>
          <span
            aria-label={`${label} page ${currentPage} of ${pageCount}`}
            style={{ minWidth: 58, textAlign: "center", fontSize: 13, fontWeight: 600, color: "#475569" }}
          >
            {currentPage} / {pageCount}
          </span>
          <button
            type="button"
            aria-label={`Next ${label.toLowerCase()} page`}
            disabled={currentPage >= pageCount}
            onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
            style={{
              display: "inline-flex", alignItems: "center", justifyContent: "center",
              gap: 7, minHeight: 36, padding: "7px 13px", borderRadius: 10,
              border: `1px solid ${currentPage >= pageCount ? "#e5e7eb" : "#c7d2fe"}`,
              background: currentPage >= pageCount ? "#f8fafc" : "#eef2ff",
              color: currentPage >= pageCount ? "#94a3b8" : "#4338ca",
              fontSize: 13, fontWeight: 600,
              cursor: currentPage >= pageCount ? "not-allowed" : "pointer",
              transition: "background 150ms ease, border-color 150ms ease",
            }}
          >
            Next
            <span aria-hidden="true" style={{ fontSize: 17, lineHeight: 1 }}>›</span>
          </button>
        </div>
      </div>
    );
  }

  // Reuse the same table layout for both sections.
  function renderJobTable(
    displayedJobs: Job[],
    emptyMessage: string,
    selectable = false
  ) {
    return (
      <div className="trackly-table-wrap">
        <table className="trackly-table">
          <thead>
            <tr>
              {selectable && (
                <th style={{ width: 42 }}>
                  <input type="checkbox" aria-label="Select all applications on this page"
                    checked={allOnPageSelected}
                    ref={(element) => { if (element) element.indeterminate = selectedOnPage > 0 && !allOnPageSelected; }}
                    disabled={busy || bulkSaving || displayedJobs.length === 0}
                    onChange={(event) => toggleBulkPage(event.target.checked)} />
                </th>
              )}
              <th>Position / Company</th>
              <th>Location</th>
              <th>Category</th>
              <th>Deadline</th>
              <th>Current stage</th>
              <th></th>
            </tr>
          </thead>

          <tbody>
            {displayedJobs.map((job) => (
              <tr key={job.id}>
                {selectable && (
                  <td>
                    <input type="checkbox" aria-label={`Select ${job.title} at ${job.company}`}
                      checked={selectedActiveIds.includes(job.id)}
                      disabled={busy || bulkSaving}
                      onChange={(event) => toggleBulkJob(job.id, event.target.checked)} />
                  </td>
                )}
                <td>
                  <button
                    type="button"
                    className="trackly-role-link"
                    onClick={() => openDetails(job)}
                  >
                    {job.title}
                  </button>

                  <small>{job.company}</small>
                </td>

                <td>{job.location || "—"}</td>

                <td>{job.category || "—"}</td>

                <td>{job.deadline || "—"}</td>

                <td>{stageSelector(job)}</td>

                <td>
                  <button
                    type="button"
                    className="trackly-detail-link"
                    onClick={() => openDetails(job)}
                  >
                    View details →
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {displayedJobs.length === 0 && (
          <div className="trackly-empty">
            {emptyMessage}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="trackly-shell">
      <Sidebar currentPage="progress" />

      <main className="trackly-main min-w-0 w-full max-w-[1300px] mx-auto px-[18px] py-[22px] min-[701px]:px-[38px] min-[701px]:pt-[26px] min-[701px]:pb-[60px]">
        <div className="trackly-topline">
          <span>Personal application workspace</span>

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
              void editEventDate(selectedJob, event)
            }
            onDeleteEvent={(event) =>
              void deleteEvent(selectedJob, event)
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
                  Follow your applications and record
                  every step of the process.
                </p>
              </div>
            </div>

            <div className="trackly-stats grid grid-cols-2 min-[701px]:grid-cols-3 min-[1001px]:grid-cols-5 gap-3 mb-[22px]">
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
  className="trackly-stat bg-white border border-[#e0e4e9] rounded-[7px] px-5 py-4"
  key={label}
>
  <span className="block text-xs text-[#89929c]">
    {label}
  </span>
  <strong className="block text-[27px] font-[550] mt-[5px]">
    {value}
  </strong>
</div>
              ))}
            </div>

            <div className="trackly-card">
            <div className="trackly-filters flex flex-wrap gap-[10px] p-4">
                <input
                  className="flex-1 min-w-[200px] max-[400px]:min-w-0 max-[400px]:w-full"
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

              {/* Active applications remain visible. */}
              <div className="trackly-section-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "nowrap" }}>
                <h2 style={{ margin: 0, minWidth: 0 }}> 
                  Active applications
                  <span className="trackly-count">
                    {activeJobs.length}{" "}
                    {activeJobs.length === 1
                      ? "job"
                      : "jobs"}
                  </span>
                </h2>
                <button type="button" disabled={busy || bulkSaving}
                  onClick={() => {
                    if (bulkMode) {
                      setSelectedBulkIds([]);
                      setBulkStage("");
                      setBulkConfirmOpen(false);
                    }
                    setBulkMode(!bulkMode);
                  }}
                  style={{ marginLeft: "auto", flexShrink: 0, whiteSpace: "nowrap", border: "1px solid #c7d2fe", borderRadius: 8,
                    background: bulkMode ? "#eef2ff" : "#fff", color: "#4338ca",
                    padding: "7px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                  {bulkMode ? "✕ Done editing" : "☑ Bulk update"}
                </button>
              </div>

              {bulkMode && (
                <div style={{ margin: "10px 0 14px", padding: "10px 12px", border: "1px solid #e0e7ff",
                  borderRadius: 10, background: "#f8faff", display: "flex", flexWrap: "wrap",
                  gap: 10, alignItems: "center" }}>
                  <strong style={{ color: "#4338ca", fontSize: 12, whiteSpace: "nowrap" }}>
                    {selectedActiveIds.length} selected
                  </strong>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                  <input type="checkbox" checked={filteredActiveSelected}
                    disabled={busy || bulkSaving || activeJobs.length === 0}
                    onChange={(event) => toggleAllFiltered(event.target.checked)} />
                  Select all {activeJobs.length} filtered active jobs
                </label>
                <select aria-label="Bulk target stage" value={bulkStage}
                  disabled={busy || bulkSaving}
                  onChange={(event) => setBulkStage(event.target.value)}>
                  <option value="">Change stage to...</option>
                  {DEFAULT_STAGES.filter((stage) => stage !== "Planned").map((stage) => (
                    <option key={stage} value={stage}>{stage}</option>
                  ))}
                </select>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                  Effective date
                  <input type="date" value={bulkDate} max={today()}
                    disabled={busy || bulkSaving}
                    onChange={(event) => setBulkDate(event.target.value)} />
                </label>
                <button type="button" className="trackly-primary"
                  disabled={busy || bulkSaving || !bulkStage || selectedActiveIds.length === 0}
                  onClick={prepareBulkUpdate}>Update selected</button>
                  <button type="button" disabled={busy || bulkSaving}
                    onClick={() => setSelectedBulkIds([])}
                    style={{ border: "none", background: "transparent", color: "#64748b", cursor: "pointer", fontSize: 12 }}>
                    Clear
                  </button>
                </div>
              )}

              {renderJobTable(
                pagedActiveJobs,
                "No active applications match your filters.",
                bulkMode
              )}
              {renderPagination(activeJobs.length, safeActivePage, setActivePage, "Active applications")}

              {/* Completed applications use Freya's
                  native details/summary pattern. */}
              <details
  className="trackly-completed"
  style={{
    marginTop: "24px",
    borderTop: "1px solid #e5e7eb",
    padding: "16px 12px 20px",
  }}
>
  <summary
    style={{
      cursor: "pointer",
      padding: "12px 8px",
      fontSize: "14px",
      fontWeight: 500,
      lineHeight: 1.6,
      color: "#475569",
    }}
  >
    Completed applications
    <span
      style={{
        marginLeft: "10px",
        fontSize: "13px",
        fontWeight: 400,
        color: "#94a3b8",
      }}
    >
      ({completedJobs.length})
    </span>
  </summary>

                <p
                  className="trackly-muted"
                  style={{
                    margin: "12px 4px",
                  }}
                >
                  Applications marked as Offer or
                  Rejected are stored here. You can
                  still view their details or return
                  them to active applications.
                </p>

                {renderJobTable(
                  pagedCompletedJobs,
                  "No completed applications match your filters."
                )}
                {renderPagination(completedJobs.length, safeCompletedPage, setCompletedPage, "Completed applications")}
              </details>
            </div>

{/* Compact outcome snapshot */}
<div className="trackly-analytics">
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 16,
      flexWrap: "wrap",
    }}
  >
    <div>
      <h2>Application outcome summary</h2>
      <p className="trackly-muted">
        A quick overview of your recorded recruitment outcomes.
      </p>
    </div>

    <a
      href="/analytics?from=progress"
      className="trackly-primary"
      style={{ textDecoration: "none", display: "inline-block" }}
    >
      View detailed analytics →
    </a>
  </div>

  <div className="trackly-metrics">
    {[
      ["OA invitation rate", analytics?.oaInvitationRate, analytics?.reachedOA],
      [
        "Interview Rate",
        analytics?.interviewInvitationRate,
        analytics?.reachedInterview,
      ],
      ["Offer rate", analytics?.offerRate, analytics?.reachedOffer],
      ["Rejection rate", analytics?.rejectionRate, analytics?.rejected],
    ].map(([label, rate, count]) => (
      <div key={String(label)}>
        <span>{label}</span>
        <strong>
          {typeof rate === "number"
            ? `${(rate * 100).toFixed(1)}%`
            : "—"}
        </strong>
        <small>
          {count ?? 0} of {analytics?.totalSubmitted ?? 0} applications
        </small>
      </div>
    ))}
  </div>
</div>

            <p className="trackly-hint">
              Summary statistics include all submitted
              applications. Search, filters, and sorting
              apply only to active applications. Completed
              applications remain accessible below. Application
              data is stored in PostgreSQL.
            </p>
          </>
        )}
      </main>

      {bulkConfirmOpen && (
        <div className="trackly-modal-overlay" role="presentation">
          <div className="trackly-modal" role="dialog" aria-modal="true"
            aria-labelledby="bulk-modal-title" aria-describedby="bulk-modal-description">
            <h2 id="bulk-modal-title">Confirm bulk status update</h2>
            <p id="bulk-modal-description">
              Change {selectedActiveJobs.filter((job) => job.stage !== bulkStage).length} application(s)
              to <strong>{bulkStage}</strong> effective <strong>{bulkDate}</strong>?
            </p>
            <p className="trackly-muted">
              Each update adds a dated event to that application's timeline.
              Applications already at the selected stage are skipped.
              Successful updates remain saved even if another application fails.
            </p>
            <div className="trackly-modal-actions">
              <button type="button" disabled={bulkSaving}
                onClick={() => setBulkConfirmOpen(false)}>Cancel</button>
              <button type="button" className="trackly-primary" disabled={bulkSaving}
                onClick={() => void applyBulkUpdate()}>
                {bulkSaving ? "Updating..." : "Confirm update"}
              </button>
            </div>
          </div>
        </div>
      )}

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

            <p>Do you want to continue?</p>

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
