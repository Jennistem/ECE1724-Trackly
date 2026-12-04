import {
  ChartNoAxesCombined,
  ClipboardCheck,
  Users,
  BadgeCheck,
  CircleX,
  BriefcaseBusiness,
  Clock3,
} from "lucide-react";
import { useEffect, useState } from "react";
import JobDetails from "./JobDetails";
import type { Job, StageEvent } from "./JobDetails";
import "./Trackly.css";
import Sidebar from "./Sidebar";
import { Button } from "./components/ui/button";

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

type PendingTimelineEvent = {
  jobId: number;
  stage: string;
  date: string;
  warnings: string[];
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
  "Ghosted",
];

const COMPLETED_STAGES = ["Offer", "Rejected", "Ghosted"];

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
  if (stage === "Offer") return "bg-[#edf5ef]! text-[#50745f]!";
  if (stage === "Rejected") return "bg-[#f6efef]! text-[#8d6868]!";
  if (stage === "Ghosted") return "bg-[#f1f5f9]! text-[#64748b]!";
  if (isInterview(stage)) return "bg-[#eef2f8]! text-[#4c6485]!";
  if (!DEFAULT_STAGES.includes(stage)) return "bg-[#f4f0f8]! text-[#806f93]!";
  return "bg-[#f4f6f8]! text-[#344050]!";
}

// Shared Tailwind v4 utility strings for this page's controls.
const inputClasses = "rounded-[5px] border border-[#d7dce2] bg-white px-[10px] py-2 text-[#344050]!";
const primaryClasses = "rounded-md border border-[#354d68] bg-[#354d68] px-[14px] py-2 text-white hover:bg-[#293f59] disabled:cursor-not-allowed disabled:opacity-50";
const modalPrimaryClasses = "rounded-[7px] border border-blue-600 bg-blue-600 px-[14px] py-[9px] text-[13px] text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 max-[600px]:w-full";
const modalSecondaryClasses = "rounded-[7px] border border-slate-300 bg-white px-[14px] py-[9px] text-[13px] text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 max-[600px]:w-full";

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

const GHOSTED_SUGGESTION_DAYS = 30;

function daysSinceLastProgress(job: Job): number | null {
  const latest = latestTimelineEvent(job);
  if (!latest) return null;

  const lastDate = new Date(`${latest.date}T00:00:00Z`).getTime();
  const currentDate = new Date(`${today()}T00:00:00Z`).getTime();

  return Math.max(0, Math.floor((currentDate - lastDate) / 86_400_000));
}

function lastUpdated(job: Job): string | null {
  return latestTimelineEvent(job)?.date ?? null;
}

function daysSince(date: string): number {
  const start = new Date(`${date}T00:00:00Z`).getTime();
  const now = new Date(`${today()}T00:00:00Z`).getTime();
  return Math.max(0, Math.floor((now - start) / 86_400_000));
}

// Check the proposed event against both chronological neighbors. Unknown/custom
// stages have no assumed rank; only known stage-order inversions are flagged.
function timelineWarnings(job: Job, stage: string, date: string): string[] {
  const warnings: string[] = [];
  const timeline = [...job.history].sort((a, b) =>
    a.date.localeCompare(b.date) || a.id - b.id
  );
  // A new event gets a higher ID than existing same-day events.
  const nextIndex = timeline.findIndex((event) => event.date > date);
  const insertAt = nextIndex < 0 ? timeline.length : nextIndex;
  const previous = timeline[insertAt - 1];
  const following = timeline[insertAt];
  if (previous && isBackwardChange(previous.stage, stage)) {
    warnings.push(`${stage} on ${date} follows ${previous.stage} on ${previous.date}, which is a backward stage transition.`);
  }
  if (following && isBackwardChange(stage, following.stage)) {
    warnings.push(`${stage} on ${date} comes before ${following.stage} on ${following.date}, which is an unexpected stage sequence.`);
  }
  if (date < (latestTimelineEvent(job)?.date ?? "")) {
    warnings.push("This is a historical event. The current application stage will remain unchanged.");
  } else if (stage !== job.stage) {
    warnings.push(`This will change the current application stage from ${job.stage} to ${stage}.`);
  }
  return warnings;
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


  // Reset pagination when filtering, sorting, or page size changes.
  const resetPagination = () => {
    setActivePage(1);
    setCompletedPage(1);
  };

  const [draftNotes, setDraftNotes] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [pendingTimelineEvent, setPendingTimelineEvent] =
    useState<PendingTimelineEvent | null>(null);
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
      window.location.assign("/jobs");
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

    const date =
    newStage === "Planned"
      ? today()
      : window.prompt("Effective date (YYYY-MM-DD):", today());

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

    if (newStage === "Planned" || isBackwardChange(job.stage, newStage)) {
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

  function addTimelineEvent(job: Job, stage: string, date: string) {
    if (busy) return;
    if (!validDate(date)) {
      window.alert("Choose a valid date that is not in the future.");
      return;
    }
    const warnings = timelineWarnings(job, stage, date);
    // Both entry points use the same Tailwind confirmation dialog.
    setPendingTimelineEvent({ jobId: job.id, stage, date, warnings });
  }

  async function confirmTimelineEvent() {
    if (!pendingTimelineEvent || busy) return;
    const pending = pendingTimelineEvent;
    setPendingTimelineEvent(null);
    const job = jobs.find((item) => item.id === pending.jobId) ??
      (directJob?.id === pending.jobId ? directJob : null);
    if (!job) return;
    setBusy(true);
    setMessage("");
    try {
      const updated = await apiRequest<ApiJob>(`/api/progress/${job.id}/events`, {
        method: "POST",
        body: JSON.stringify({ stage: pending.stage, date: pending.date }),
      });
      updateJob(job.id, mapJob(updated));
      await refreshApplications();
      setMessage(updated.stage === job.stage
        ? "Timeline event added. Current stage unchanged."
        : `Timeline event added. Current stage updated to ${updated.stage}.`);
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
          className="flex flex-nowrap items-center gap-[10px]"
        >
          <span className={`inline-block rounded-md border border-[#dce2e8] px-[10px] py-[7px] text-xs ${stageColor(job.stage)}`}
          >
            {job.stage}
          </span>

          <button
            type="button"
            disabled={busy}
            onClick={() => void returnToActive(job)}
            title="Restore the previous active stage"
            className="whitespace-nowrap rounded-md border border-slate-300 bg-transparent px-[10px] py-[7px] text-xs text-inherit disabled:cursor-wait disabled:opacity-50"
          >
            Return to active
          </button>
        </div>
      );
    }

    return (
      <select
        className={`max-w-[190px] rounded-[5px] border border-[#dce2e8] px-[9px] py-[6px] text-xs ${stageColor(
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
    (job) => job.stage !== "Planned"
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

// Only active stages appear in the stage filter.
const stages = DEFAULT_STAGES.filter((stage) => !isCompleted(stage) && stage !== "Planned");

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

      if (sort === "lastUpdated") {
        return (lastUpdated(b) ?? "").localeCompare(
          lastUpdated(a) ?? ""
        );
      }

      if (sort === "lastUpdatedOldest") {
        return (lastUpdated(a) ?? "9999-12-31").localeCompare(
          lastUpdated(b) ?? "9999-12-31"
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
    // Returning to Planned is an intentional backward move with its own confirmation.
    const backward = selectedActiveJobs.filter((job) =>
      bulkStage !== "Planned" && isBackwardChange(job.stage, bulkStage)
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
    if (bulkStage === "Planned") {
      const invalidTargets = targets.filter((job) => {
        const latestEvent = latestTimelineEvent(job);
        return latestEvent && bulkDate < latestEvent.date;
      });
    
      if (invalidTargets.length > 0) {
        window.alert(
          `Cannot return ${invalidTargets.length} application(s) to Planned.\n\n` +
          "The effective date must be on or after each application's latest timeline event. " +
          "Please choose a later date."
        );
        setBulkConfirmOpen(false);
        return;
      }
    }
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
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 py-3">
        <span className="text-xs text-[#808b97]" aria-live="polite">
          {label}: {start}–{end} of {total}
        </span>
        <div className="flex flex-wrap items-center gap-[10px]">
          <label className="text-xs text-[#808b97]" htmlFor={`rows-${label.replace(/\s/g, "-")}`}>
            Rows per page
          </label>
          <select
            className={inputClasses}
            id={`rows-${label.replace(/\s/g, "-")}`}
            aria-label="Rows per page"
            value={rowsPerPage}
            onChange={(event) => {
              setRowsPerPage(Number(event.target.value));
              resetPagination();
            }}
          >
            {[5, 8, 10, 20].map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
          <button
            type="button"
            aria-label={`Previous ${label.toLowerCase()} page`}
            disabled={currentPage <= 1}
            onClick={() => setPage(Math.max(1, currentPage - 1))}
            className={`inline-flex min-h-9 items-center justify-center gap-[7px] rounded-[10px] border px-[13px] py-[7px] text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-slate-50 disabled:text-slate-400 enabled:border-indigo-200 enabled:bg-indigo-50 enabled:text-indigo-700 enabled:hover:bg-indigo-100`}
          >
            <span aria-hidden="true" className="text-[17px] leading-none">‹</span>
            Previous
          </button>
          <span
            aria-label={`${label} page ${currentPage} of ${pageCount}`}
            className="min-w-[58px] text-center text-[13px] font-semibold text-slate-600"
          >
            {currentPage} / {pageCount}
          </span>
          <button
            type="button"
            aria-label={`Next ${label.toLowerCase()} page`}
            disabled={currentPage >= pageCount}
            onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
            className={`inline-flex min-h-9 items-center justify-center gap-[7px] rounded-[10px] border px-[13px] py-[7px] text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-slate-50 disabled:text-slate-400 enabled:border-indigo-200 enabled:bg-indigo-50 enabled:text-indigo-700 enabled:hover:bg-indigo-100`}
          >
            Next
            <span aria-hidden="true" className="text-[17px] leading-none">›</span>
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
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left [&_th]:whitespace-nowrap [&_th]:bg-[#fbfcfd] [&_th]:px-5 [&_th]:py-[11px] [&_th]:text-xs [&_th]:font-medium [&_th]:text-[#929aa5] [&_td]:border-t [&_td]:border-[#edf0f3] [&_td]:px-5 [&_td]:py-[17px] [&_td_small]:mt-[3px] [&_td_small]:block [&_td_small]:text-[#8b94a0]">
          <thead>
            <tr>
              {selectable && (
                <th className="w-[42px]">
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
              <th>Last Updated</th>
              <th>Current stage</th>
              <th></th>
            </tr>
          </thead>

          <tbody>
            {displayedJobs.map((job) => (
              <tr
              key={job.id}
              className="transition-colors duration-150 hover:bg-slate-50"
            >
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
                    className="border-0 bg-transparent p-0 text-left !font-semibold !text-[#243040] hover:underline"
                    onClick={() => openDetails(job)}
                  >
                    {job.title}
                  </button>

                  <small>{job.company}</small>
                </td>

                <td>{job.location || "—"}</td>

                <td>{job.category || "—"}</td>

                <td>
  {lastUpdated(job) ? (
    <>
      <span className="block">{lastUpdated(job)}</span>
      <small>{daysSince(lastUpdated(job)!)} days ago</small>
    </>
  ) : (
    "—"
  )}
</td>

<td>
  {stageSelector(job)}

  {!isCompleted(job.stage) &&
    job.stage !== "Planned" &&
    daysSinceLastProgress(job) !== null &&
    daysSinceLastProgress(job)! >= GHOSTED_SUGGESTION_DAYS && (
      <div
        className="mt-2 text-xs text-amber-700"
        title="Consider marking this application as Ghosted if you no longer expect a response."
      >
        No progress for {daysSinceLastProgress(job)} days · Consider Ghosted
      </div>
    )}
</td>

                <td>
                  <button
                    type="button"
                    className="whitespace-nowrap border-0 bg-transparent p-0 text-left text-[#355b80] hover:underline"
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
          <div className="p-[35px] text-center text-[#929ba5]">
            {emptyMessage}
          </div>
        )}
      </div>
    );
  }

  return (
  <div className="trackly-shell !grid !min-h-screen !grid-cols-1 !text-sm !leading-[1.6] min-[851px]:!grid-cols-[242px_minmax(0,1fr)]">

      <Sidebar currentPage="progress" />

      <main className="min-w-0 w-full max-w-[1300px] mx-auto px-[18px] py-[22px] min-[701px]:px-[38px] min-[701px]:pt-[26px] min-[701px]:pb-[60px]">
      <div className="mb-[32px] flex justify-between gap-4 text-xs leading-[25px] text-[#7d8793]">
          <span>Personal application workspace</span>

        </div>

        {loading && (
          <div className="mb-4 rounded-md border border-[#d5e5da] bg-[#edf5ef] px-[14px] py-[10px] text-[#50745f]">
            Loading applications...
          </div>
        )}

        {!loading &&
          selectedId === null &&
          (message || navigation.invalidJobId) && (
            <div className="mb-4 rounded-md border border-[#d5e5da] bg-[#edf5ef] px-[14px] py-[10px] text-[#50745f]">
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
            onAddTimelineEvent={(stage, date) => void addTimelineEvent(selectedJob, stage, date)}
            renderStageSelector={stageSelector}
            onJobSaved={refreshApplications}
          />
        ) : (
          <>
            <div className="mb-6 flex flex-col items-start gap-4 min-[701px]:flex-row min-[701px]:items-center min-[701px]:justify-between [&_h1]:mb-[5px] [&_h1]:text-[26px] [&_h1]:leading-[1.3] [&_h1]:font-semibold [&_h1]:tracking-[-0.6px] [&_h1]:text-[#243040] [&_p]:text-[#808b97]">
              <div>
              <h1 className="!m-0 !mb-[5px] !text-[26px] !font-[650] !tracking-[-0.6px] !leading-[1.3] !text-[#243040]">
  Application Progress
</h1>
                <p>
                  Follow your applications and record
                  every step of the process.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 min-[701px]:grid-cols-3 min-[1001px]:grid-cols-5 gap-3 mb-[22px]">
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
  key={label}
  className={`relative overflow-hidden rounded-xl border px-5 py-5 shadow-sm transition-shadow duration-200 hover:shadow-md ${
    label === "Total applied"
      ? "border-[#a8b9cc] bg-gradient-to-br from-[#eaf0f7] to-[#f5f8fc]"
      : "border-[#dce5ee] bg-gradient-to-br from-white to-[#f3f7fb]"
  }`}
>
<div
  aria-hidden="true"
  className={`absolute inset-x-0 top-0 ${
    label === "Total applied"
      ? "h-[4px] bg-[#354d68]"
      : "h-[3px] bg-[#607895]"
  }`}
/>
<div className="flex items-center justify-between gap-2">
  <span className="text-sm font-medium text-slate-500">
    {label}
  </span>

  {label === "Total applied" ? (
    <BriefcaseBusiness size={20} className="shrink-0 text-[#607895]" />
  ) : label === "Awaiting response" ? (
    <Clock3 size={20} className="shrink-0 text-[#607895]" />
  ) : label === "In assessment" ? (
    <ClipboardCheck size={20} className="shrink-0 text-[#607895]" />
  ) : label === "Interviewing" ? (
    <Users size={20} className="shrink-0 text-[#607895]" />
  ) : (
    <BadgeCheck size={20} className="shrink-0 text-[#607895]" />
  )}
</div>
  <strong className="mt-2 block text-[30px] font-semibold leading-tight tracking-tight text-[#243040] tabular-nums">
    {value}
  </strong>
</div>
              ))}
            </div>

            <div className="mb-5 rounded-lg border border-[#e0e4e9] bg-white">
            <div className="flex flex-wrap gap-[10px] p-4">
                <input
                  className={`${inputClasses} flex-1 min-w-[200px] max-[400px]:min-w-0 max-[400px]:w-full`}
                  type="search"
                  aria-label="Search applications"
                  placeholder="Search jobs or companies..."
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    resetPagination();
                  }}
                />

                <select
                  className={inputClasses}
                  aria-label="Filter by location"
                  value={locationFilter}
                  onChange={(event) => {
                    setLocationFilter(event.target.value);
                    resetPagination();
                  }}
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
                  className={inputClasses}
                  aria-label="Filter by stage"
                  value={stageFilter}
                  onChange={(event) => {
                    setStageFilter(event.target.value);
                    resetPagination();
                  }}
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
                  className={inputClasses}
                  aria-label="Sort applications"
                  value={sort}
                  onChange={(event) => {
                    setSort(event.target.value);
                    resetPagination();
                  }}
                >
                  <option value="default">
                    Default order
                  </option>

                  <option value="lastUpdated">
                    Last Updated (Newest first)
                  </option>
                  <option value="lastUpdatedOldest">
                    Last Updated (Oldest first)
                  </option>

                  <option value="company">
                    Company name
                  </option>
                </select>
              </div>

              {/* Active applications remain visible. */}
              <div className="flex flex-nowrap items-center justify-between gap-3 border-y border-[#edf0f3] px-5 py-[17px]">
                <h2 className="!m-0 min-w-0 !text-lg !font-bold !text-[#243040]">
                  Active applications
                  <span className="ml-2 text-xs font-normal text-[#89929c]">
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
                  className={`ml-auto shrink-0 whitespace-nowrap rounded-lg border border-indigo-200 px-3 py-[7px] text-xs font-semibold text-indigo-700 ${bulkMode ? "bg-indigo-50" : "bg-white"} disabled:cursor-not-allowed disabled:opacity-50`}>
                  {bulkMode ? "✕ Done editing" : "☑ Bulk update"}
                </button>
              </div>

              {bulkMode && (
                <div className="my-[10px] mb-[14px] flex flex-wrap items-center gap-[10px] rounded-[10px] border border-indigo-100 bg-[#f8faff] px-3 py-[10px]">
                  <strong className="whitespace-nowrap text-xs text-indigo-700">
                    {selectedActiveIds.length} selected
                  </strong>
                <label className="inline-flex items-center gap-[6px] text-[13px]">
                  <input type="checkbox" checked={filteredActiveSelected}
                    disabled={busy || bulkSaving || activeJobs.length === 0}
                    onChange={(event) => toggleAllFiltered(event.target.checked)} />
                  Select all {activeJobs.length} filtered active jobs
                </label>
                <select className={inputClasses} aria-label="Bulk target stage" value={bulkStage}
                  disabled={busy || bulkSaving}
                  onChange={(event) => setBulkStage(event.target.value)}>
                  <option value="">Change stage to...</option>
                  {DEFAULT_STAGES.map((stage) => (
  <option key={stage} value={stage}>{stage}</option>
))}
                </select>
                <label className="inline-flex items-center gap-[6px] text-[13px]">
                  Effective date
                  <input className={inputClasses} type="date" value={bulkDate} max={today()}
                    disabled={busy || bulkSaving}
                    onChange={(event) => setBulkDate(event.target.value)} />
                </label>
                <Button
  type="button"
  variant="outline"
  className={primaryClasses}
  disabled={busy || bulkSaving || !bulkStage || selectedActiveIds.length === 0}
  onClick={prepareBulkUpdate}
>
  Update selected
</Button>
                  <button type="button" disabled={busy || bulkSaving}
                    onClick={() => setSelectedBulkIds([])}
                    className="border-0 bg-transparent text-xs text-slate-500 hover:underline">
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
<details className="group mt-6 border-t border-[#edf0f3] pb-5">
  <summary
    className="relative cursor-pointer list-none py-[17px] pr-[20px] pl-[36px] text-[14px] font-medium text-slate-600 hover:bg-muted group-open:border-b group-open:border-[#edf0f3] [&::-webkit-details-marker]:hidden before:absolute before:top-1/2 before:left-[21px] before:h-[5px] before:w-[4px] before:-translate-y-1/2 before:bg-current before:content-[''] before:[clip-path:polygon(0_0,100%_50%,0_100%)] group-open:before:rotate-90"
  >
    Completed applications
    <span className="ml-[10px] text-[13px] font-normal text-slate-400">
      ({completedJobs.length})
    </span>
  </summary>

                <p className="!mx-0 !my-0 px-6 py-3 !text-xs !font-normal leading-relaxed text-slate-500">
                  Applications marked as Offer, Rejected, or Ghosted are stored here.
                  You can still view their details or return them to active applications.
                </p>

                {renderJobTable(
                  pagedCompletedJobs,
                  "No completed applications match your filters."
                )}
                {renderPagination(completedJobs.length, safeCompletedPage, setCompletedPage, "Completed applications")}
              </details>
            </div>

{/* Compact outcome snapshot */}
<div className="mb-5 rounded-lg border border-[#e0e4e9] bg-white p-[22px]">
  <div
    className="flex flex-wrap items-center justify-between gap-4"
  >
<div className="flex items-center gap-3">
  <ChartNoAxesCombined
    size={22}
    strokeWidth={1.8}
    className="shrink-0 text-[#64748b]"
    aria-hidden="true"
  />
  <div>
  <h2 className="!m-0 !text-lg !font-bold text-[#243040]">
    Application outcome summary
  </h2>
    <p className="!m-0 mt-1 text-xs text-[#808b97]">
      A quick overview of your recorded recruitment outcomes.
    </p>
  </div>
</div>

    <a
      href="/analytics?from=progress"
      className="inline-flex items-center gap-2 rounded-lg border border-[#42658b] bg-[#42658b] px-4 py-2.5 !text-sm font-medium !text-white shadow-sm transition-colors hover:border-[#354d68] hover:bg-[#354d68]"
      
    >
      View detailed analytics →
    </a>
  </div>

  <div className="mt-4 grid grid-cols-1 gap-3 min-[701px]:grid-cols-2 [&>div]:rounded-md [&>div]:border [&>div]:border-[#edf0f3] [&>div]:p-4 [&_span]:block [&_span]:text-xs [&_span]:text-[#89929c] [&_strong]:mt-1 [&_strong]:block [&_strong]:text-[25px]">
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
  <div className="flex items-center gap-2">
    {label === "OA invitation rate" && (
      <ClipboardCheck size={17} className="text-slate-500" />
    )}
    {label === "Interview Rate" && (
      <Users size={17} className="text-slate-500" />
    )}
    {label === "Offer rate" && (
      <BadgeCheck size={17} className="text-green-600" />
    )}
    {label === "Rejection rate" && (
      <CircleX size={17} className="text-red-500" />
    )}
    <span className="!text-sm !font-medium !text-slate-700">
  {label}
</span>
  </div>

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

            <p className="text-xs text-[#9099a4]">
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
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/55 p-5" role="presentation">
          <div className="max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-[14px] bg-white p-5 text-slate-800 shadow-[0_20px_60px_rgba(0,0,0,0.2)] min-[601px]:p-7 [&_h2]:mb-3 [&_h2]:text-[22px]" role="dialog" aria-modal="true"
            aria-labelledby="bulk-modal-title" aria-describedby="bulk-modal-description">
            <h2 id="bulk-modal-title" className="mb-3 text-[22px] font-semibold">
  {bulkStage === "Planned"
    ? "Return selected applications to Planned?"
    : "Confirm bulk status update"}
</h2>
            <p id="bulk-modal-description">
              Change {selectedActiveJobs.filter((job) => job.stage !== bulkStage).length} application(s)
              to <strong>{bulkStage}</strong> effective <strong>{bulkDate}</strong>?
            </p>
            <p className="text-xs text-[#808b97]">
  {bulkStage === "Planned"
    ? "These applications will move back to the Planned list in Job List and will no longer appear in Application Progress or contribute to Outcome Analytics. Their notes and timeline histories will be preserved. Successful updates remain saved even if another application fails."
    : "Each update adds a dated event to that application's timeline. Applications already at the selected stage are skipped. Successful updates remain saved even if another application fails."}
</p>
            <div className="flex flex-col justify-end gap-[10px] min-[601px]:flex-row min-[601px]:flex-wrap">
              <button className={modalSecondaryClasses} type="button" disabled={bulkSaving}
                onClick={() => setBulkConfirmOpen(false)}>Cancel</button>
              <button type="button" className={modalPrimaryClasses} disabled={bulkSaving}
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
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/55 p-5"
          role="presentation"
        >
          <div
            className="max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-[14px] bg-white p-5 text-slate-800 shadow-[0_20px_60px_rgba(0,0,0,0.2)] min-[601px]:p-7 [&_h2]:mb-3 [&_h2]:text-[22px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="trackly-modal-title"
            aria-describedby="trackly-modal-description"
          >
<h2 id="trackly-modal-title" className="mb-3 text-[22px] font-semibold">
  {pendingStageChange.toStage === "Planned"
    ? "Return to Planned?"
    : "Move to an earlier stage?"}
</h2>

            <p className="text-xs text-[#808b97]">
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

            <div className="my-[22px] grid gap-3 [&>div]:rounded-[9px] [&>div]:border [&>div]:border-slate-200 [&>div]:bg-slate-50 [&>div]:p-[14px] [&_strong]:mb-[6px] [&_strong]:block [&_p]:text-[13px] [&_p]:leading-[1.6] [&_p]:text-slate-500">
              <div>
                <strong>Record change</strong>

                <p>
  {pendingStageChange.toStage === "Planned"
    ? "Move this application back to the Planned list in Job List. Its notes and timeline history will be preserved, but it will no longer appear in Application Progress or contribute to Outcome Analytics."
    : "Add a new timeline event. Previous events remain in the history and continue contributing to analytics."}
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

            <div className="flex flex-col justify-end gap-[10px] min-[601px]:flex-row min-[601px]:flex-wrap">
              <button className={modalSecondaryClasses}
                type="button"
                disabled={busy}
                onClick={() =>
                  setPendingStageChange(null)
                }
              >
                Cancel
              </button>

              <button className={modalSecondaryClasses}
                type="button"
                disabled={busy}
                onClick={correctStageMistake}
              >
                Correct mistake
              </button>

              <button
                type="button"
                className={modalPrimaryClasses}
                disabled={busy}
                onClick={confirmRecordChange}
              >
                Record change
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shared timeline confirmation — same visual design as Record change */}
      {pendingTimelineEvent && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/55 p-5" role="presentation">
          <div className="max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-[14px] bg-white p-5 text-slate-800 shadow-[0_20px_60px_rgba(0,0,0,0.2)] min-[601px]:p-7"
            role="dialog" aria-modal="true" aria-labelledby="timeline-confirm-title" aria-describedby="timeline-confirm-description">
            <h2 id="timeline-confirm-title" className="mb-3 text-[22px] font-semibold">
              {pendingTimelineEvent.warnings.some((warning) => warning.includes("backward") || warning.includes("unexpected"))
                ? "Confirm unusual stage sequence?" : "Record timeline event?"}
            </h2>
            <p className="mb-3 text-xs text-slate-500">
              {jobs.find((item) => item.id === pendingTimelineEvent.jobId)?.company ?? directJob?.company} · {pendingTimelineEvent.stage} · {pendingTimelineEvent.date}
            </p>
            <p id="timeline-confirm-description" className="mb-3 text-sm">Review the event before recording it.</p>
            <div className="my-[22px] grid gap-3 [&>div]:rounded-[9px] [&>div]:border [&>div]:border-slate-200 [&>div]:bg-slate-50 [&>div]:p-[14px] [&_strong]:mb-[6px] [&_strong]:block [&_p]:text-[13px] [&_p]:leading-[1.6] [&_p]:text-slate-600">
              <div><strong>Record change</strong><p>Save this event to the application timeline. Earlier events remain in the history.</p></div>
              {pendingTimelineEvent.warnings.map((warning) => (
                <div key={warning}><strong className="text-amber-800">⚠ Check event order</strong><p>{warning}</p></div>
              ))}
            </div>
            <div className="flex flex-col justify-end gap-[10px] min-[601px]:flex-row min-[601px]:flex-wrap">
              <button type="button" className={modalSecondaryClasses} disabled={busy} onClick={() => setPendingTimelineEvent(null)}>Cancel</button>
              <button type="button" className={modalPrimaryClasses} disabled={busy} onClick={() => void confirmTimelineEvent()}>
                {pendingTimelineEvent.warnings.length ? "Save anyway" : "Record change"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Historical-event confirmation dialog */}
      {pendingHistoricalEvent && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/55 p-5"
          role="presentation"
        >
          <div
            className="max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-[14px] bg-white p-5 text-slate-800 shadow-[0_20px_60px_rgba(0,0,0,0.2)] min-[601px]:p-7 [&_h2]:mb-3 [&_h2]:text-[22px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="historical-modal-title"
            aria-describedby="historical-modal-description"
          >
            <h2 id="historical-modal-title" className="mb-3 text-[22px] font-semibold">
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

            {(() => {
              const job = jobs.find((item) => item.id === pendingHistoricalEvent.jobId) ??
                (directJob?.id === pendingHistoricalEvent.jobId ? directJob : null);
              return job ? timelineWarnings(job, pendingHistoricalEvent.stage, pendingHistoricalEvent.date)
                .filter((warning) => warning.includes("backward") || warning.includes("unexpected"))
                .map((warning) => <p key={warning} className="mt-2 text-amber-700">⚠ {warning}</p>) : null;
            })()}
            <p>Do you want to continue?</p>

            <div className="flex flex-col justify-end gap-[10px] min-[601px]:flex-row min-[601px]:flex-wrap">
              <button className={modalSecondaryClasses}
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
                className={modalPrimaryClasses}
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
