
import { useEffect, useRef, useState } from "react";
import type { SubmitEvent } from "react";
import "./JobListPage.css";
import Sidebar from "./Sidebar";

type Job = {
  id: number;
  company: string;
  title: string;
  location: string | null;
  category: string | null;
  deadline: string | null;
  stage: string;
  industry: string | null;
  salary: string | null;
  applicationUrl: string | null;
  description: string | null;
};

type CsvImportResult = {
    total: number;
    imported: number;
    skipped: number;
    issues: { record: number; reason: string }[];
};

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

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "An unexpected error occurred.";
}

function jobDetailsHref(jobId: number) {
  return `/progress?jobId=${jobId}&from=jobs`;
}

function JobTable({
  jobs,
  onEdit,
  onDelete,
  onMarkApplied,
  applyingJobId = null,
  selectable = false,
  selectedIds = [],
  onToggleBulkJob,
  onToggleBulkPage,
  busy = false,
}: {
  jobs: Job[];
  onEdit: (job: Job) => void;
  onDelete?: (job: Job) => Promise<void>;
  onMarkApplied?: (job: Job) => Promise<void>;
  applyingJobId?: number | null;
  selectable?: boolean;
  selectedIds?: number[];
  onToggleBulkJob?: (id: number, checked: boolean) => void;
  onToggleBulkPage?: (checked: boolean) => void;
  busy?: boolean;
}) {
  const selectedOnPage = jobs.filter((job) => selectedIds.includes(job.id)).length;
  const allOnPageSelected = jobs.length > 0 && selectedOnPage === jobs.length;
  if (jobs.length === 0) {
    return <p className="job-list-empty">No jobs to display.</p>;
  }

  return (
    <div className="job-list-table-wrap">
      <table>
        <thead>
          <tr>
              {selectable && (
                <th style={{ width: 42 }}>
                  <input type="checkbox" aria-label="Select all Planned jobs on this page"
                    checked={allOnPageSelected}
                    ref={(element) => { if (element) element.indeterminate = selectedOnPage > 0 && !allOnPageSelected; }}
                    disabled={busy || jobs.length === 0}
                    onChange={(event) => onToggleBulkPage?.(event.target.checked)} />
                </th>
              )}
            <th scope="col">Position / Company</th>
            <th scope="col">Location</th>
            <th scope="col">Category</th>
            <th scope="col">Deadline</th>
            <th scope="col" className="job-list-stage-column">Current stage</th>
            <th scope="col" className="job-list-details" aria-label="Job details" />
            <th scope="col" aria-label="Job controls" style={{ width: "1%" }} />
          </tr>
        </thead>
        <tbody>
          {jobs.map((job) => (
            <tr key={job.id}>
                {selectable && (
                  <td>
                    <input type="checkbox" aria-label={`Select ${job.title} at ${job.company}`}
                      checked={selectedIds.includes(job.id)}
                      disabled={busy}
                      onChange={(event) => onToggleBulkJob?.(job.id, event.target.checked)} />
                  </td>
                )}
              <td>
                <a className="job-list-title-link" href={jobDetailsHref(job.id)}>
                  {job.title}
                </a>
                <small>{job.company}</small>
              </td>
              <td>{job.location || "—"}</td>
              <td>{job.category || "—"}</td>
              <td>{job.deadline?.slice(0, 10) || "—"}</td>
              <td className="job-list-stage-column">
                {job.stage === "Planned" && onMarkApplied ? (
                  <select
                    className="job-list-stage"
                    aria-label={`Current stage for ${job.title} at ${job.company}`}
                    value={job.stage}
                    disabled={busy || applyingJobId !== null}
                    onChange={(event) => {
                      if (event.target.value === "Applied") {
                        void onMarkApplied(job);
                      }
                    }}
                  >
                    <option value="Planned">Planned</option>
                    <option value="Applied">Applied</option>
                  </select>
                ) : (
                  <span className="job-list-stage">{job.stage}</span>
                )}
              </td>
              <td className="job-list-details">
                <a
                  className="job-list-detail-link"
                  href={jobDetailsHref(job.id)}
                  aria-label={`View details for ${job.title} at ${job.company}`}
                >
                  View details →
                </a>
              </td>
              <td className="job-list-actions">
                <div className="job-list-action-group">
                  <button
                    type="button"
                    aria-label={`Edit ${job.title} at ${job.company}`}
                    title="Edit job"
                    disabled={busy || applyingJobId === job.id}
                    onClick={() => onEdit(job)}
                  >
                    <svg
                      aria-hidden="true"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m14 6 4 4M4 20l4-1 12-12a2.8 2.8 0 0 0-4-4L4 15z" />
                    </svg>
                  </button>
                  {onDelete && (
                    <button
                      type="button"
                      aria-label={`Delete ${job.title} at ${job.company}`}
                      title="Delete job"
                      disabled={busy || applyingJobId === job.id}
                      onClick={() => void onDelete(job)}
                    >
                      <svg
                        aria-hidden="true"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6m4-6v6" />
                      </svg>
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function App() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [applyingJobId, setApplyingJobId] = useState<number | null>(null);
  const [stageError, setStageError] = useState("");
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("default");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [editor, setEditor] = useState<{ job: Job | null } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const csvFileInput = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<CsvImportResult | null>(null);
  const [importError, setImportError] = useState("");

  // Bulk update and pagination adapted from ProgressPage.
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [plannedPage, setPlannedPage] = useState(1);
  const [appliedPage, setAppliedPage] = useState(1);
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedBulkIds, setSelectedBulkIds] = useState<number[]>([]);
  const bulkStage = "Applied";
  const [bulkDate, setBulkDate] = useState(today());
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);

  const [message, setMessage] = useState("");
  const busy = loading || saving || importing || applyingJobId !== null;
  const bulkInFlight = useRef(false);
  const bulkDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (bulkConfirmOpen && !bulkDialog.current?.open) bulkDialog.current?.showModal();
  }, [bulkConfirmOpen]);


  useEffect(() => {
    if (editor && !dialog.current?.open) {
      dialog.current?.showModal();
    }
  }, [editor]);

  useEffect(() => {
    let ignore = false;

    async function loadJobs() {
      try {
        const response = await fetch("/api/jobs");
        if (!response.ok) throw new Error("Could not load jobs.");

        const data: Job[] = await response.json();
        if (!ignore) setJobs(data);
      } catch {
        if (!ignore) setLoadError("Could not load jobs. Refresh the page to try again.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    void loadJobs();
    return () => {
      ignore = true;
    };
  }, []);

  const locations = [...new Set(jobs.flatMap((job) => job.location ? [job.location] : []))].sort();
  const categories = [...new Set(jobs.flatMap((job) => job.category ? [job.category] : []))].sort();
  const searchText = search.trim().toLowerCase();
  const visibleJobs = jobs.filter((job) => (
    `${job.company} ${job.title}`.toLowerCase().includes(searchText) &&
    (!location || job.location === location) &&
    (!category || job.category === category)
  ));

  if (sort === "deadline") {
    visibleJobs.sort((a, b) => (a.deadline ?? "~").localeCompare(b.deadline ?? "~"));
  } else if (sort === "company") {
    visibleJobs.sort((a, b) => a.company.localeCompare(b.company));
  }

  const planned = visibleJobs.filter((job) => job.stage === "Planned");
  const applied = visibleJobs.filter((job) => job.stage !== "Planned");

  const plannedPageCount = Math.max(1, Math.ceil(planned.length / rowsPerPage));
  const appliedPageCount = Math.max(1, Math.ceil(applied.length / rowsPerPage));
  const safePlannedPage = Math.min(plannedPage, plannedPageCount);
  const safeAppliedPage = Math.min(appliedPage, appliedPageCount);
  const pagedPlannedJobs = planned.slice(
    (safePlannedPage - 1) * rowsPerPage,
    safePlannedPage * rowsPerPage
  );
  const pagedAppliedJobs = applied.slice(
    (safeAppliedPage - 1) * rowsPerPage,
    safeAppliedPage * rowsPerPage
  );

  // Selection persists across pages. Only filtered Planned jobs can be bulk-edited.
  const selectedPlannedIds = selectedBulkIds.filter((id) =>
    planned.some((job) => job.id === id)
  );
  const selectedPlannedJobs = planned.filter((job) =>
    selectedPlannedIds.includes(job.id)
  );
  const filteredPlannedSelected = planned.length > 0 &&
    planned.every((job) => selectedPlannedIds.includes(job.id));

  function toggleBulkJob(id: number, checked: boolean) {
    setSelectedBulkIds((previous) => checked
      ? [...new Set([...previous, id])]
      : previous.filter((item) => item !== id));
  }

  function toggleBulkPage(checked: boolean) {
    const pageIds = new Set(pagedPlannedJobs.map((job) => job.id));
    setSelectedBulkIds((previous) => checked
      ? [...new Set([...previous, ...pageIds])]
      : previous.filter((id) => !pageIds.has(id)));
  }

  function toggleAllFiltered(checked: boolean) {
    const filteredIds = new Set(planned.map((job) => job.id));
    setSelectedBulkIds((previous) => checked
      ? [...new Set([...previous, ...filteredIds])]
      : previous.filter((id) => !filteredIds.has(id)));
  }

  function prepareBulkUpdate() {
    if (busy || bulkSaving || selectedPlannedJobs.length === 0) return;
    if (!validDate(bulkDate)) {
      window.alert("Choose a valid effective date that is not in the future.");
      return;
    }
    setBulkConfirmOpen(true);
  }

  async function applyBulkUpdate() {
    if (busy || bulkSaving || bulkInFlight.current || !bulkConfirmOpen) return;
    if (!validDate(bulkDate)) return;
    const targets = selectedPlannedJobs.filter((job) => job.stage !== bulkStage);
    if (!targets.length) {
      setBulkConfirmOpen(false);
      return;
    }
    bulkInFlight.current = true;
    setBulkSaving(true);
    setMessage("");
    const successfulIds: number[] = [];
    const failures: string[] = [];
    try {
      // Reuse the existing timeline-preserving stage endpoint for each job.
      for (const job of targets) {
        try {
          const updatedJob = await apiRequest<Job>(`/api/progress/${job.id}/stage`, {
            method: "PATCH",
            body: JSON.stringify({ stage: bulkStage, date: bulkDate }),
          });
          setJobs((previous) => previous.map((item) =>
            item.id === updatedJob.id ? { ...item, stage: updatedJob.stage } : item));
          successfulIds.push(job.id);
          if (updatedJob.stage !== bulkStage) {
            failures.push(`${job.company} — ${job.title}: Applied was recorded, but the current stage is ${updatedJob.stage}. Check the timeline in Application Progress.`);
          }
        } catch (error) {
          failures.push(`${job.company} — ${job.title}: ${errorMessage(error)}`);
        }
      }
      try {
        await refreshJobs();
      } catch (error) {
        failures.push(`Refresh failed: ${errorMessage(error)}`);
      }
      setSelectedBulkIds((previous) => previous.filter((id) => !successfulIds.includes(id)));
      bulkDialog.current?.close();
      setBulkConfirmOpen(false);
      setMessage(`${successfulIds.length} job(s) updated.` +
        (failures.length ? ` ${failures.length} error(s); see details in the alert.` : ""));
      if (failures.length) {
        window.alert("Some updates could not be completed:\n\n" + failures.join("\n"));
      }
    } finally {
      setBulkSaving(false);
      bulkInFlight.current = false;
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
        <span className="job-list-bulk-muted" aria-live="polite">
          {label}: {start}–{end} of {total}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <label className="job-list-bulk-muted" htmlFor={`rows-${label.replace(/\s/g, "-")}`}>
            Rows per page
          </label>
          <select
            id={`rows-${label.replace(/\s/g, "-")}`}
            aria-label={`${label} rows per page`}
            disabled={bulkSaving}
            value={rowsPerPage}
            onChange={(event) => {
              setRowsPerPage(Number(event.target.value));
              setPlannedPage(1);
              setAppliedPage(1);
            }}
          >
            {[5, 8, 10, 20].map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
          <button
            type="button"
            aria-label={`Previous ${label.toLowerCase()} page`}
            disabled={(bulkSaving || currentPage <= 1)}
            onClick={() => setPage(Math.max(1, currentPage - 1))}
            style={{
              display: "inline-flex", alignItems: "center", justifyContent: "center",
              gap: 7, minHeight: 36, padding: "7px 13px", borderRadius: 10,
              border: `1px solid ${(bulkSaving || currentPage <= 1) ? "#e5e7eb" : "#c7d2fe"}`,
              background: (bulkSaving || currentPage <= 1) ? "#f8fafc" : "#eef2ff",
              color: (bulkSaving || currentPage <= 1) ? "#94a3b8" : "#4338ca",
              fontSize: 13, fontWeight: 600,
              cursor: (bulkSaving || currentPage <= 1) ? "not-allowed" : "pointer",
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
            disabled={(bulkSaving || currentPage >= pageCount)}
            onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
            style={{
              display: "inline-flex", alignItems: "center", justifyContent: "center",
              gap: 7, minHeight: 36, padding: "7px 13px", borderRadius: 10,
              border: `1px solid ${(bulkSaving || currentPage >= pageCount) ? "#e5e7eb" : "#c7d2fe"}`,
              background: (bulkSaving || currentPage >= pageCount) ? "#f8fafc" : "#eef2ff",
              color: (bulkSaving || currentPage >= pageCount) ? "#94a3b8" : "#4338ca",
              fontSize: 13, fontWeight: 600,
              cursor: (bulkSaving || currentPage >= pageCount) ? "not-allowed" : "pointer",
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

  function resetPagesAndSelection() {
    setPlannedPage(1);
    setAppliedPage(1);
    setSelectedBulkIds([]);
  }

  async function refreshJobs() {
    const data = await apiRequest<Job[]>("/api/jobs");
    setJobs(data);
  }



  function openJobForm(job: Job | null) {
    if (bulkInFlight.current) return;
    setFormError("");
    setEditor({ job });
  }

  async function handleSave(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !editor || bulkInFlight.current) return;

    const form = event.currentTarget;
    const input = Object.fromEntries(new FormData(form));
    const editingJob = editor.job;
    const url = editingJob ? `/api/jobs/${editingJob.id}` : "/api/jobs";
    setSaving(true);
    setFormError("");

    try {
      const response = await fetch(url, {
        method: editingJob ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });

      if (response.status === 404 && editingJob) {
        throw new Error("This job no longer exists. Refresh the list and try again.");
      }

      if (response.status === 400) {
        const { error } = await response.json();
        throw new Error(error || "Check the job details and try again.");
      }

      if (!response.ok) throw new Error("Could not save job. Try again.");

      const job: Job = await response.json();

      if (editingJob) {
        setJobs((previousJobs) => previousJobs.map((item) => item.id === job.id ? job : item));
      } else {
        setJobs((previousJobs) => [...previousJobs, job]);
        setSearch("");
        setLocation("");
        setCategory("");
      }

      resetPagesAndSelection();
      dialog.current?.close();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save job.");
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkApplied(job: Job) {
    if (job.stage !== "Planned" || applyingJobId !== null || bulkInFlight.current) return;

    setApplyingJobId(job.id);
    setStageError("");

    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, "0");
      const day = String(now.getDate()).padStart(2, "0");

      const response = await fetch(`/api/progress/${job.id}/stage`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stage: "Applied",
          date: `${year}-${month}-${day}`,
        }),
      });

      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error ?? "Could not mark this job as Applied.");
      }

      const updatedJob: Job = await response.json();
      setJobs((previousJobs) => previousJobs.map((item) => (
        item.id === updatedJob.id ? { ...item, stage: updatedJob.stage } : item
      )));

      if (updatedJob.stage !== "Applied") {
        setStageError("The Applied event was recorded, but the current stage did not change. Check the timeline in Application Progress.");
      }
    } catch (error) {
      setStageError(error instanceof Error ? error.message : "Could not mark this job as Applied.");
    } finally {
      setApplyingJobId(null);
    }
  }

  async function handleDelete(job: Job) {
    if (bulkInFlight.current) return;
    const confirmed = window.confirm(`Delete "${job.title}" at ${job.company}?`);
    if (!confirmed) return;

    try {
      const response = await fetch(`/api/jobs/${job.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Could not delete job.");
      }

      setJobs((previousJobs) => previousJobs.filter((item) => item.id !== job.id));
    } catch {
      window.alert("Could not delete job. Please try again.");
    }
  }

  async function handleCsvImport(file: File) {
    if (importing || bulkInFlight.current) return;

    setImportError("");
    setImportResult(null);

    if (file.size > 1024 * 1024) {
      setImportError("The CSV file must be 1 MB or smaller.");
      return;
    }

    setImporting(true);

    try {
      const response = await fetch("/api/jobs/import", {
        method: "POST",
        headers: { "Content-Type": "text/csv" },
        body: file,
      });

      if (!response.ok) {
        const details = await response.json().catch(() => null);
        throw new Error(details?.error || "Could not import the CSV file.");
      }

      const result: CsvImportResult = await response.json();
      setImportResult(result);
      resetPagesAndSelection();

      try {
        const jobsResponse = await fetch("/api/jobs");
        if (!jobsResponse.ok) throw new Error("Could not refresh jobs.");

        const updatedJobs: Job[] = await jobsResponse.json();
        setJobs(updatedJobs);
        setSearch("");
        setLocation("");
        setCategory("");
      } catch {
        setImportError(
          "Import completed, but the list could not refresh. Refresh the page to see the latest jobs."
        );
      }
    } catch (error) {
      setImportError(
        error instanceof Error ? error.message : "Could not import the CSV file."
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="trackly-shell">
      <Sidebar currentPage="jobs" />
      <main className="job-list-page">
        <div className="job-list-topline">Personal application workspace</div>

        <header className="job-list-header">
          <div>
            <h1>Job List</h1>
            <p>Organize opportunities and find the next role to apply for.</p>
          </div>

          <div className="job-list-header-actions">
            <button
              type="button"
              disabled={loading || Boolean(loadError) || bulkSaving}
              onClick={() => openJobForm(null)}
            >
              + Add job
            </button>

            <div className="job-list-csv-actions">
              <a
                className="job-list-template"
                href="/job-import-template.csv"
                download
              >
                Download template
              </a>

              <button
                type="button"
                className="job-list-primary"
                disabled={loading || Boolean(loadError) || importing || bulkSaving}
                onClick={() => csvFileInput.current?.click()}
              >
                {importing ? "Importing…" : "↑ Import CSV"}
              </button>

              <input
                ref={csvFileInput}
                type="file"
                accept=".csv,text/csv"
                disabled={importing || bulkSaving}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";

                  if (file) void handleCsvImport(file);
                }}
                hidden
              />
            </div>
          </div>
        </header>

        {(importing || importResult || importError) && (
          <div className="job-list-import-feedback">
            {importing && <p role="status">Importing CSV…</p>}

            {importResult && (
              <>
                <p role="status">
                  Imported {importResult.imported} of {importResult.total} records.
                  {" "}{importResult.skipped} skipped.
                </p>

                {importResult.issues.length > 0 && (
                  <details>
                    <summary>View skipped records</summary>
                    <ul>
                      {importResult.issues.map((issue) => (
                        <li key={issue.record}>
                          Record {issue.record} — {issue.reason}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            )}

            {importError && (
              <p className="job-list-error" role="alert">{importError}</p>
            )}
          </div>
        )}

        <div className="job-list-card">
          <div className="job-list-filters">
            <input
              type="search"
              aria-label="Search jobs or companies"
              placeholder="Search jobs or companies…"
              value={search}
              disabled={bulkSaving}
              onChange={(event) => {
                setSearch(event.target.value);
                resetPagesAndSelection();
              }}
            />
            <select aria-label="Location" value={location} disabled={bulkSaving} onChange={(event) => {
              setLocation(event.target.value);
              resetPagesAndSelection();
            }}>
              <option value="">All locations</option>
              {locations.map((value) => <option key={value}>{value}</option>)}
            </select>
            <select aria-label="Job category" value={category} disabled={bulkSaving} onChange={(event) => {
              setCategory(event.target.value);
              resetPagesAndSelection();
            }}>
              <option value="">All categories</option>
              {categories.map((value) => <option key={value}>{value}</option>)}
            </select>
            <select aria-label="Sort jobs" value={sort} disabled={bulkSaving} onChange={(event) => {
              setSort(event.target.value);
              setPlannedPage(1);
              setAppliedPage(1);
            }}>
              <option value="default">Default order</option>
              <option value="deadline">Deadline first</option>
              <option value="company">Company name</option>
            </select>
          </div>

          {loading && <p className="job-list-empty" role="status">Loading jobs…</p>}
          {loadError && <p className="job-list-empty" role="alert">{loadError}</p>}
          {stageError && (
            <p className="job-list-stage-error" role="alert">{stageError}</p>
          )}

          {message && <p className="job-list-bulk-message" role="status">{message}</p>}

          {!loading && !loadError && (
            <>
              <div className="job-list-section-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "nowrap" }}>
                <h2 style={{ margin: 0, minWidth: 0 }}> 
                  Planned
                  <span className="job-list-bulk-count">
                    {planned.length}{" "}
                    {planned.length === 1
                      ? "job"
                      : "jobs"}
                  </span>
                </h2>
                <button type="button" className="job-list-bulk-toggle" aria-expanded={bulkMode} disabled={busy || bulkSaving}
                  onClick={() => {
                    if (bulkMode) {
                      setSelectedBulkIds([]);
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
                    {selectedPlannedIds.length} selected
                  </strong>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                  <input type="checkbox" checked={filteredPlannedSelected}
                    disabled={busy || bulkSaving || planned.length === 0}
                    onChange={(event) => toggleAllFiltered(event.target.checked)} />
                  Select all {planned.length} filtered planned jobs
                </label>
                <select aria-label="Bulk target stage" value={bulkStage} disabled
                  title="Job List only supports Planned-to-Applied updates.">
                  <option value="Applied">Applied</option>
                </select>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                  Effective date
                  <input type="date" value={bulkDate} max={today()}
                    disabled={busy || bulkSaving}
                    onChange={(event) => setBulkDate(event.target.value)} />
                </label>
                <button type="button" className="job-list-primary"
                  disabled={busy || bulkSaving || !bulkStage || selectedPlannedIds.length === 0}
                  onClick={prepareBulkUpdate}>Update selected</button>
                  <button type="button" disabled={busy || bulkSaving}
                    onClick={() => setSelectedBulkIds([])}
                    style={{ border: "none", background: "transparent", color: "#64748b", cursor: "pointer", fontSize: 12 }}>
                    Clear
                  </button>
                </div>
              )}

              <JobTable
                jobs={pagedPlannedJobs}
                onEdit={openJobForm}
                onDelete={handleDelete}
                onMarkApplied={handleMarkApplied}
                applyingJobId={applyingJobId}
                busy={busy || bulkSaving}
                selectable={bulkMode}
                selectedIds={selectedPlannedIds}
                onToggleBulkJob={toggleBulkJob}
                onToggleBulkPage={toggleBulkPage}
              />
              {renderPagination(planned.length, safePlannedPage, setPlannedPage, "Planned jobs")}

              <details className="job-list-applied">
                <summary>
                  Previously applied jobs <span>{applied.length} {applied.length === 1 ? "job" : "jobs"}</span>
                </summary>
                <JobTable jobs={pagedAppliedJobs} onEdit={openJobForm} busy={busy || bulkSaving} />
                {renderPagination(applied.length, safeAppliedPage, setAppliedPage, "Previously applied jobs")}
              </details>
            </>
          )}
        </div>

        <p className="job-list-hint">
          Mark a job as Applied to move it to Previously applied jobs and track it in Application Progress.
        </p>

        <dialog ref={bulkDialog} className="job-list-bulk-modal"
          aria-labelledby="bulk-modal-title" aria-describedby="bulk-modal-description"
          onClose={() => setBulkConfirmOpen(false)}
          onCancel={(event) => { if (bulkSaving) event.preventDefault(); }}>
          {bulkConfirmOpen && (<>
            <h2 id="bulk-modal-title">Confirm bulk status update</h2>
            <p id="bulk-modal-description">
              Change {selectedPlannedJobs.filter((job) => job.stage !== bulkStage).length} job(s)
              to <strong>{bulkStage}</strong> effective <strong>{bulkDate}</strong>?
            </p>
            <p className="job-list-bulk-muted">
              Each update adds a dated event to that job's timeline.
              Only selected Planned jobs are updated.
              Successful updates remain saved even if another job fails.
            </p>
            <div className="job-list-bulk-modal-actions">
              <button type="button" disabled={bulkSaving}
                onClick={() => bulkDialog.current?.close()}>Cancel</button>
              <button type="button" className="job-list-primary" disabled={bulkSaving}
                onClick={() => void applyBulkUpdate()}>
                {bulkSaving ? "Updating..." : "Confirm update"}
              </button>
            </div>
          </>)}
        </dialog>


        <dialog
          ref={dialog}
          className="job-list-dialog"
          aria-labelledby="job-form-title"
          onClose={() => setEditor(null)}
          onCancel={(event) => {
            if (saving) event.preventDefault();
          }}
        >
          {editor && (
            <>
              <h2 id="job-form-title">{editor.job ? "Edit job" : "Add job"}</h2>
              <form onSubmit={handleSave}>
                <fieldset disabled={saving}>
                  <label>Company name <input name="company" defaultValue={editor.job?.company} required /></label>
                  <label>Position title <input name="title" defaultValue={editor.job?.title} required /></label>
                  <label>Location <input name="location" defaultValue={editor.job?.location ?? ""} /></label>
                  <label>Job category <input name="category" defaultValue={editor.job?.category ?? ""} /></label>

                  <details>
                    <summary>More job details</summary>
                    <label>Industry <input name="industry" defaultValue={editor.job?.industry ?? ""} /></label>
                    <label>Salary <input name="salary" defaultValue={editor.job?.salary ?? ""} /></label>
                    <label>Application deadline <input name="deadline" type="date" defaultValue={editor.job?.deadline?.slice(0, 10) ?? ""} /></label>
                    <label>Application link <input name="applicationUrl" type="url" defaultValue={editor.job?.applicationUrl ?? ""} /></label>
                    <label>Job description <textarea name="description" rows={3} defaultValue={editor.job?.description ?? ""} /></label>
                  </details>

                  {formError && <p className="job-list-error" role="alert">{formError}</p>}

                  <div className="job-list-dialog-actions">
                    <button type="button" onClick={() => dialog.current?.close()}>Cancel</button>
                    <button type="submit" className="job-list-primary">
                      {saving ? "Saving…" : editor.job ? "Save changes" : "Add as Planned"}
                    </button>
                  </div>
                </fieldset>
              </form>
            </>
          )}
        </dialog>
      </main>
    </div>
  );
}

export default App;
