
import { useEffect, useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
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

async function deleteJobRecord(jobId: number) {
  const response = await fetch(`/api/jobs/${jobId}`, { method: "DELETE" });

  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error ?? `Could not delete job (HTTP ${response.status}).`);
  }
}
// Effective dates follow the user's local calendar day.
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

const buttonClass = "h-auto min-h-[38px] border border-solid border-input px-[14px] py-[8px] text-[14px] font-normal shadow-none dark:border-input";
const iconButtonClass = "size-[34px] border-input p-0 text-foreground shadow-none";
const inputClass = "h-auto min-h-[38px] bg-background px-[10px] py-[8px] text-[16px] text-foreground shadow-none min-[851px]:text-[14px] dark:bg-background";
const selectClass = "h-auto min-h-[38px] bg-background py-[8px] pl-[10px] pr-[34px] text-[14px] text-foreground shadow-none dark:bg-background";
const tableHeadClass = "h-auto bg-[#fbfcfd] px-[13px] py-[11px] text-[12px] text-muted-foreground min-[851px]:px-[20px]";
const tableCellClass = "border-t border-[#edf0f3] px-[13px] py-[17px] whitespace-normal min-[851px]:px-[20px]";
const detailColumnClass = "w-[1%] px-[clamp(20px,5vw,55px)] text-center whitespace-nowrap min-[851px]:px-[clamp(20px,5vw,55px)]";
const roleLinkClass = "text-primary no-underline hover:underline focus-visible:underline";
const mutedClass = "text-[12px] text-muted-foreground";
const emptyClass = "m-0 p-[26px] text-center text-muted-foreground";
const errorClass = "text-destructive";
const paginationButtonClass = "h-auto min-h-[36px] gap-[7px] rounded-[10px] border-indigo-200 bg-indigo-50 px-[13px] py-[7px] text-[13px] font-semibold text-indigo-700 shadow-none hover:bg-indigo-100 hover:text-indigo-700 disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400";

function TrashIcon() {
  return (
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
  );
}

function JobTable({
  jobs,
  onEdit,
  onDelete,
  onMarkApplied,
  onReturnToPlanned,
  updatingStageJobId = null,
  selectable = false,
  selectedIds = [],
  onToggleBulkJob,
  onToggleBulkPage,
  busy = false,
}: {
  jobs: Job[];
  onEdit?: (job: Job) => void;
  onDelete?: (job: Job) => Promise<void>;
  onMarkApplied?: (job: Job) => Promise<void>;
  onReturnToPlanned?: (job: Job) => Promise<void>;
  updatingStageJobId?: number | null;
  selectable?: boolean;
  selectedIds?: number[];
  onToggleBulkJob?: (id: number, checked: boolean) => void;
  onToggleBulkPage?: (checked: boolean) => void;
  busy?: boolean;
}) {
  const selectedOnPage = jobs.filter((job) => selectedIds.includes(job.id)).length;
  const allOnPageSelected = jobs.length > 0 && selectedOnPage === jobs.length;
  if (jobs.length === 0) {
    return <p className={emptyClass}>No jobs to display.</p>;
  }

  return (
    <div className="min-w-0">
      <Table className="border-collapse text-left text-[14px]">
        <TableHeader className="[&_tr]:border-b-0">
          <TableRow className="border-0 hover:bg-transparent">
              {selectable && (
                <TableHead className={cn(tableHeadClass, "w-[42px]")}>
                  <input type="checkbox" aria-label="Select all Planned jobs on this page"
                    checked={allOnPageSelected}
                    ref={(element) => { if (element) element.indeterminate = selectedOnPage > 0 && !allOnPageSelected; }}
                    disabled={busy || jobs.length === 0}
                    onChange={(event) => onToggleBulkPage?.(event.target.checked)} />
                </TableHead>
              )}
            <TableHead scope="col" className={tableHeadClass}>Position / Company</TableHead>
            <TableHead scope="col" className={tableHeadClass}>Location</TableHead>
            <TableHead scope="col" className={tableHeadClass}>Category</TableHead>
            <TableHead scope="col" className={tableHeadClass}>Deadline</TableHead>
            <TableHead scope="col" className={cn(tableHeadClass, "w-[1%]")}>Current stage</TableHead>
            <TableHead scope="col" className={cn(tableHeadClass, detailColumnClass)} aria-label="Job details" />
            <TableHead scope="col" className={cn(tableHeadClass, "w-[1%]")} aria-label="Job controls" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {jobs.map((job) => (
            <TableRow key={job.id} className="border-0 hover:bg-transparent">
                {selectable && (
                  <TableCell className={tableCellClass}>
                    <input type="checkbox" aria-label={`Select ${job.title} at ${job.company}`}
                      checked={selectedIds.includes(job.id)}
                      disabled={busy}
                      onChange={(event) => onToggleBulkJob?.(job.id, event.target.checked)} />
                  </TableCell>
                )}
              <TableCell className={tableCellClass}>
                <a className={cn(roleLinkClass, "block font-semibold")} href={jobDetailsHref(job.id)}>
                  {job.title}
                </a>
                <small className="mt-[3px] block text-muted-foreground">{job.company}</small>
              </TableCell>
              <TableCell className={tableCellClass}>{job.location || "—"}</TableCell>
              <TableCell className={tableCellClass}>{job.category || "—"}</TableCell>
              <TableCell className={cn(tableCellClass, "whitespace-nowrap")}>{job.deadline?.slice(0, 10) || "—"}</TableCell>
              <TableCell className={cn(tableCellClass, "w-[1%] whitespace-nowrap")}>
                {job.stage === "Planned" && onMarkApplied ? (
                  <NativeSelect
                    className={cn(selectClass, "min-h-0 min-w-[100px] max-w-[190px] rounded-[5px] border-[#dce2e8] bg-muted py-[6px] text-[12px] dark:bg-muted")}
                    aria-label={`Current stage for ${job.title} at ${job.company}`}
                    value={job.stage}
                    disabled={busy || updatingStageJobId !== null}
                    onChange={(event) => {
                      if (event.target.value === "Applied") {
                        void onMarkApplied(job);
                      }
                    }}
                  >
                    <option value="Planned">Planned</option>
                    <option value="Applied">Applied</option>
                  </NativeSelect>
                ) : (
                  <div className="flex items-center gap-[10px]">
                    <span className="inline-block rounded-[5px] border border-[#dce2e8] bg-muted px-[9px] py-[4px] text-[12px]">{job.stage}</span>
                    {onReturnToPlanned && (
                      <Button
                        type="button"
                        variant="outline"
                        className={cn(buttonClass, "min-h-0 py-[7px] text-[12px]")}
                        disabled={busy}
                        onClick={() => void onReturnToPlanned(job)}
                      >
                        Return to Planned
                      </Button>
                    )}
                  </div>
                )}
              </TableCell>
              <TableCell className={cn(tableCellClass, detailColumnClass)}>
                <a
                  className={roleLinkClass}
                  href={jobDetailsHref(job.id)}
                  aria-label={`View details for ${job.title} at ${job.company}`}
                >
                  View details →
                </a>
              </TableCell>
              <TableCell className={cn(tableCellClass, "text-right")}>
                <div className="inline-flex items-center gap-[8px] whitespace-nowrap">
                  {onEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className={iconButtonClass}
                      aria-label={`Edit ${job.title} at ${job.company}`}
                      title="Edit job"
                      disabled={busy || updatingStageJobId === job.id}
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
                    </Button>
                  )}
                  {onDelete && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className={iconButtonClass}
                      aria-label={`Delete ${job.title} at ${job.company}`}
                      title="Delete job"
                      disabled={busy || updatingStageJobId === job.id}
                      onClick={() => void onDelete(job)}
                    >
                      <TrashIcon />
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function App() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [updatingStageJobId, setUpdatingStageJobId] = useState<number | null>(null);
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
  const [plannedRowsPerPage, setPlannedRowsPerPage] = useState(5);
  const [appliedRowsPerPage, setAppliedRowsPerPage] = useState(5);
  const [plannedPage, setPlannedPage] = useState(1);
  const [appliedPage, setAppliedPage] = useState(1);
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedBulkIds, setSelectedBulkIds] = useState<number[]>([]);
  const bulkStage = "Applied";
  const [bulkDate, setBulkDate] = useState(today());
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);

  const [message, setMessage] = useState("");
  const busy = loading || saving || importing || updatingStageJobId !== null;
  // Use a ref to block repeat submissions before React applies the saving state.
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

  const plannedJobs = jobs.filter((job) => job.stage === "Planned");
  const applied = jobs.filter((job) => job.stage !== "Planned");
  // Use the full Planned list so filter options stay consistent across pages.
  const locations = [...new Set(plannedJobs.flatMap((job) => job.location ? [job.location] : []))].sort();
  const categories = [...new Set(plannedJobs.flatMap((job) => job.category ? [job.category] : []))].sort();
  const selectedLocation = locations.includes(location) ? location : "";
  const selectedCategory = categories.includes(category) ? category : "";

  if (selectedLocation !== location || selectedCategory !== category) {
    setLocation(selectedLocation);
    setCategory(selectedCategory);
    setPlannedPage(1);
  }

  const searchText = search.trim().toLowerCase();
  const planned = plannedJobs.filter((job) => (
    `${job.company} ${job.title}`.toLowerCase().includes(searchText) &&
    (!selectedLocation || job.location === selectedLocation) &&
    (!selectedCategory || job.category === selectedCategory)
  ));

  if (sort === "deadline") {
    planned.sort((a, b) => (a.deadline ?? "~").localeCompare(b.deadline ?? "~"));
  } else if (sort === "company") {
    planned.sort((a, b) => a.company.localeCompare(b.company));
  }

  const plannedPageCount = Math.max(1, Math.ceil(planned.length / plannedRowsPerPage));
  const appliedPageCount = Math.max(1, Math.ceil(applied.length / appliedRowsPerPage));
  // Keep the displayed page valid when deleting or moving jobs reduces the page count.
  const safePlannedPage = Math.min(plannedPage, plannedPageCount);
  const safeAppliedPage = Math.min(appliedPage, appliedPageCount);
  const pagedPlannedJobs = planned.slice(
    (safePlannedPage - 1) * plannedRowsPerPage,
    safePlannedPage * plannedRowsPerPage
  );
  const pagedAppliedJobs = applied.slice(
    (safeAppliedPage - 1) * appliedRowsPerPage,
    safeAppliedPage * appliedRowsPerPage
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
          // A backdated Applied event can be saved without changing the current stage.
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

  async function handleBulkDelete() {
    if (busy || bulkInFlight.current || selectedPlannedJobs.length === 0) return;

    const targets = selectedPlannedJobs;
    const confirmed = window.confirm(
      `Permanently delete ${targets.length} selected Planned job(s)? This cannot be undone.`
    );
    if (!confirmed) return;

    bulkInFlight.current = true;
    setBulkSaving(true);
    setMessage("");

    const deletedIds = new Set<number>();
    const failures: string[] = [];

    try {
      for (const job of targets) {
        try {
          await deleteJobRecord(job.id);
          deletedIds.add(job.id);
        } catch (error) {
          failures.push(`${job.company} — ${job.title}: ${errorMessage(error)}`);
        }
      }

      setJobs((previous) => previous.filter((job) => !deletedIds.has(job.id)));
      setSelectedBulkIds((previous) => previous.filter((id) => !deletedIds.has(id)));
      setMessage(`${deletedIds.size} job(s) deleted.`);

      if (failures.length) {
        window.alert("Some jobs could not be deleted:\n\n" + failures.join("\n"));
      }
    } finally {
      bulkInFlight.current = false;
      setBulkSaving(false);
    }
  }

  function renderPagination(
    total: number,
    currentPage: number,
    setPage: (page: number) => void,
    rowsPerPage: number,
    setRowsPerPage: (rows: number) => void,
    label: string
  ) {
    const pageCount = Math.max(1, Math.ceil(total / rowsPerPage));
    const start = total === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1;
    const end = Math.min(total, currentPage * rowsPerPage);

    return (
      <div className="flex flex-wrap items-center justify-between gap-[12px] px-[10px] py-[12px]">
        <span className={mutedClass} aria-live="polite">
          {label}: {start}–{end} of {total}
        </span>
        <div className="flex flex-wrap items-center gap-[10px]">
          <label className={mutedClass} htmlFor={`rows-${label.replace(/\s/g, "-")}`}>
            Rows per page
          </label>
          <NativeSelect className={selectClass}
            id={`rows-${label.replace(/\s/g, "-")}`}
            aria-label={`${label} rows per page`}
            disabled={bulkSaving}
            value={rowsPerPage}
            onChange={(event) => {
              setRowsPerPage(Number(event.target.value));
              setPage(1);
            }}
          >
            {[5, 8, 10, 20].map((size) => <option key={size} value={size}>{size}</option>)}
          </NativeSelect>
          <div className="flex flex-wrap items-center gap-[7px]">
            <Button
              type="button"
              variant="outline"
              className={paginationButtonClass}
              aria-label={`Previous ${label.toLowerCase()} page`}
              disabled={(bulkSaving || currentPage <= 1)}
              onClick={() => setPage(Math.max(1, currentPage - 1))}
            >
              <span aria-hidden="true" className="text-[17px] leading-none">‹</span>
              Previous
            </Button>
            <span
              aria-label={`${label} page ${currentPage} of ${pageCount}`}
              className="min-w-[45px] text-center text-[13px] font-semibold text-slate-600"
            >
              {currentPage} / {pageCount}
            </span>
            <Button
              type="button"
              variant="outline"
              className={paginationButtonClass}
              aria-label={`Next ${label.toLowerCase()} page`}
              disabled={(bulkSaving || currentPage >= pageCount)}
              onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
            >
              Next
              <span aria-hidden="true" className="text-[17px] leading-none">›</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  function resetPlannedPageAndSelection() {
    setPlannedPage(1);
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

      resetPlannedPageAndSelection();
      dialog.current?.close();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save job.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStageChange(job: Job, stage: "Applied" | "Planned") {
    if (job.stage === stage || busy || bulkInFlight.current) return;

    if (stage === "Planned" && !window.confirm(
      `Return "${job.title}" at ${job.company} to Planned? Its application history will be kept.`
    )) return;

    setUpdatingStageJobId(job.id);
    setStageError("");
    setMessage("");

    try {
      const updatedJob = await apiRequest<Job>(`/api/progress/${job.id}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ stage, date: today() }),
      });

      setJobs((previousJobs) => previousJobs.map((item) => (
        item.id === updatedJob.id ? { ...item, stage: updatedJob.stage } : item
      )));

      if (updatedJob.stage !== stage) {
        setStageError(`The ${stage} event was recorded, but the current stage did not change. Check the timeline in Application Progress.`);
      } else if (stage === "Planned") {
        setMessage(`${job.title} returned to Planned.`);
      }
    } catch (error) {
      setStageError(errorMessage(error));
    } finally {
      setUpdatingStageJobId(null);
    }
  }

  async function handleDelete(job: Job) {
    if (bulkInFlight.current) return;
    const confirmed = window.confirm(`Delete "${job.title}" at ${job.company}?`);
    if (!confirmed) return;

    try {
      await deleteJobRecord(job.id);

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
      resetPlannedPageAndSelection();
      // Keep the successful import result visible if refreshing the job list fails.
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
    <div className="trackly-shell job-list-shell">
      <Sidebar currentPage="jobs" />
      <main className="mx-auto w-full min-w-0 max-w-[1300px] px-[18px] pt-[22px] pb-[40px] min-[851px]:px-[38px] min-[851px]:pt-[26px] min-[851px]:pb-[60px]">
        <div className="mb-[32px] text-[12px] leading-[25px] text-muted-foreground">Personal application workspace</div>

        <header className="mb-[24px] flex flex-wrap items-center justify-between gap-[16px]">
          <div>
            <h1 className="job-list-title">Job List</h1>
            <p className="text-muted-foreground">Organize opportunities and find the next role to apply for.</p>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-[10px] max-[550px]:ml-0">
            <Button
              type="button"
              variant="outline"
              className={cn(buttonClass, "text-foreground")}
              disabled={loading || Boolean(loadError) || bulkSaving}
              onClick={() => openJobForm(null)}
            >
              + Add job
            </Button>

            <div className="flex flex-wrap items-center gap-[10px]">
              <Button asChild variant="outline" className={cn(buttonClass, "text-primary no-underline")}>
                <a href="/job-import-template.csv" download>
                  Download template
                </a>
              </Button>

              <Button
                type="button"
                className={buttonClass}
                disabled={loading || Boolean(loadError) || importing || bulkSaving}
                onClick={() => csvFileInput.current?.click()}
              >
                {importing ? "Importing…" : "↑ Import CSV"}
              </Button>

              <input
                ref={csvFileInput}
                type="file"
                accept=".csv,text/csv"
                disabled={importing || bulkSaving}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  // Clear the input so selecting the same file again triggers onChange.
                  event.currentTarget.value = "";

                  if (file) void handleCsvImport(file);
                }}
                hidden
              />
            </div>
          </div>
        </header>

        {(importing || importResult || importError) && (
          <div className="mb-[20px] rounded-lg border border-[#c4cdd6] bg-background px-[16px] py-[14px]">
            {importing && <p role="status">Importing CSV…</p>}

            {importResult && (
              <>
                <p role="status">
                  Imported {importResult.imported} of {importResult.total} records.
                  {" "}{importResult.skipped} skipped.
                </p>

                {importResult.issues.length > 0 && (
                  <details className="mt-[8px] text-muted-foreground">
                    <summary className="cursor-pointer">View skipped records</summary>
                    <ul className="max-h-[180px] overflow-y-auto pl-[20px]">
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
              <p className={cn(errorClass, "pt-[8px]")} role="alert">{importError}</p>
            )}
          </div>
        )}

        <div className="overflow-hidden rounded-lg border border-border bg-background">
          <div className="flex flex-wrap items-center gap-[10px] p-[16px] [&_[data-slot=native-select-wrapper]]:max-w-full">
            <Input
              type="search"
              className={cn(inputClass, "flex-[1_1_220px]")}
              aria-label="Search jobs or companies"
              placeholder="Search jobs or companies…"
              value={search}
              disabled={bulkSaving}
              onChange={(event) => {
                setSearch(event.target.value);
                resetPlannedPageAndSelection();
              }}
            />
            <NativeSelect className={selectClass} aria-label="Location" value={selectedLocation} disabled={bulkSaving} onChange={(event) => {
              setLocation(event.target.value);
              resetPlannedPageAndSelection();
            }}>
              <option value="">All locations</option>
              {locations.map((value) => <option key={value}>{value}</option>)}
            </NativeSelect>
            <NativeSelect className={selectClass} aria-label="Job category" value={selectedCategory} disabled={bulkSaving} onChange={(event) => {
              setCategory(event.target.value);
              resetPlannedPageAndSelection();
            }}>
              <option value="">All categories</option>
              {categories.map((value) => <option key={value}>{value}</option>)}
            </NativeSelect>
            <NativeSelect className={selectClass} aria-label="Sort jobs" value={sort} disabled={bulkSaving} onChange={(event) => {
              setSort(event.target.value);
              setPlannedPage(1);
            }}>
              <option value="default">Default order</option>
              <option value="deadline">Deadline first</option>
              <option value="company">Company name</option>
            </NativeSelect>
          </div>

          {loading && <p className={emptyClass} role="status">Loading jobs…</p>}
          {loadError && <p className={emptyClass} role="alert">{loadError}</p>}
          {stageError && (
            <p className={cn(errorClass, "px-[20px] py-[12px]")} role="alert">{stageError}</p>
          )}

          {message && <p className="bg-[#edf5ef] px-[20px] py-[12px] text-[#50745f]" role="status">{message}</p>}

          {!loading && !loadError && (
            <>
              <div className="flex items-center justify-between gap-[12px] border-y border-[#edf0f3] px-[20px] py-[17px]">
                <h2 className="job-list-section-title">
                  Planned
                  <span className="ml-[8px] text-[12px] font-normal text-[#89929c]">
                    {planned.length}{" "}
                    {planned.length === 1
                      ? "job"
                      : "jobs"}
                  </span>
                </h2>
                <Button
                  type="button"
                  variant="outline"
                  className={cn(buttonClass, "ml-auto rounded-lg border-indigo-200 px-[12px] py-[7px] text-[12px] font-semibold text-indigo-700 hover:bg-indigo-50 hover:text-indigo-700", bulkMode && "bg-indigo-50")}
                  aria-expanded={bulkMode}
                  disabled={busy || bulkSaving}
                  onClick={() => {
                    if (bulkMode) {
                      setSelectedBulkIds([]);
                      setBulkConfirmOpen(false);
                    }
                    setBulkMode(!bulkMode);
                  }}
                >
                  {bulkMode ? "✕ Done selecting" : "☑ Select jobs"}
                </Button>
              </div>

              {bulkMode && (
                <div className="mt-[10px] mb-[14px] flex flex-wrap items-center gap-[10px] rounded-[10px] border border-indigo-100 bg-[#f8faff] px-[12px] py-[10px]">
                  <strong className="text-[12px] whitespace-nowrap text-indigo-700">
                    {selectedPlannedIds.length} selected
                  </strong>
                <label className="inline-flex flex-wrap items-center gap-[6px] text-[13px]">
                  <input type="checkbox" checked={filteredPlannedSelected}
                    disabled={busy || bulkSaving || planned.length === 0}
                    onChange={(event) => toggleAllFiltered(event.target.checked)} />
                  Select all {planned.length} filtered planned jobs
                </label>
                <NativeSelect className={selectClass} aria-label="Bulk target stage" value={bulkStage} disabled
                  title="Job List only supports Planned-to-Applied updates.">
                  <option value="Applied">Applied</option>
                </NativeSelect>
                <label className="inline-flex flex-wrap items-center gap-[6px] text-[13px]">
                  Effective date
                  <Input type="date" className={cn(inputClass, "w-auto max-w-full")} value={bulkDate} max={today()}
                    disabled={busy || bulkSaving}
                    onChange={(event) => setBulkDate(event.target.value)} />
                </label>
                <Button type="button" className={buttonClass}
                  disabled={busy || bulkSaving || !bulkStage || selectedPlannedIds.length === 0}
                  onClick={prepareBulkUpdate}>Mark as Applied</Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className={cn(iconButtonClass, "size-[36px] text-destructive hover:bg-red-50 hover:text-destructive")}
                  aria-label="Delete selected Planned jobs"
                  title="Delete selected Planned jobs"
                  disabled={busy || bulkSaving || selectedPlannedIds.length === 0}
                  onClick={() => void handleBulkDelete()}
                >
                  <TrashIcon />
                </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-auto min-h-[36px] border-0 bg-transparent px-[14px] py-[8px] text-[12px] font-normal text-slate-500"
                    disabled={busy || bulkSaving || selectedPlannedIds.length === 0}
                    onClick={() => setSelectedBulkIds([])}
                  >
                    Clear selection
                  </Button>
                </div>
              )}

              <JobTable
                jobs={pagedPlannedJobs}
                onEdit={openJobForm}
                onDelete={handleDelete}
                onMarkApplied={(job) => handleStageChange(job, "Applied")}
                updatingStageJobId={updatingStageJobId}
                busy={busy || bulkSaving}
                selectable={bulkMode}
                selectedIds={selectedPlannedIds}
                onToggleBulkJob={toggleBulkJob}
                onToggleBulkPage={toggleBulkPage}
              />
              {renderPagination(
                planned.length,
                safePlannedPage,
                setPlannedPage,
                plannedRowsPerPage,
                setPlannedRowsPerPage,
                "Planned jobs"
              )}

              <details className="group border-t border-[#edf0f3]">
                <summary className="job-list-applied-summary relative cursor-pointer list-none py-[17px] pr-[20px] pl-[36px] text-[14px] font-medium text-slate-600 hover:bg-muted group-open:border-b group-open:border-[#edf0f3]">
                  Previously applied jobs <span className="ml-[10px] text-[13px] font-normal text-slate-400">({applied.length})</span>
                </summary>
                <JobTable
                  jobs={pagedAppliedJobs}
                  onReturnToPlanned={(job) => handleStageChange(job, "Planned")}
                  busy={busy || bulkSaving}
                />
                {renderPagination(
                  applied.length,
                  safeAppliedPage,
                  setAppliedPage,
                  appliedRowsPerPage,
                  setAppliedRowsPerPage,
                  "Previously applied jobs"
                )}
              </details>
            </>
          )}
        </div>

        <p className={cn(mutedClass, "pt-[12px]")}>
          Mark a job as Applied to move it to Previously applied jobs and track it in Application Progress.
        </p>

        <dialog ref={bulkDialog} className="fixed inset-0 m-auto h-fit max-h-[90svh] w-[calc(100%-40px)] max-w-[520px] overflow-y-auto rounded-[14px] border-0 bg-background p-[20px] text-foreground shadow-lg backdrop:bg-slate-900/55 min-[601px]:p-[28px]"
        aria-labelledby="bulk-modal-title" aria-describedby="bulk-modal-description"
          onClose={() => setBulkConfirmOpen(false)}
          onCancel={(event) => { if (bulkSaving) event.preventDefault(); }}>
          {bulkConfirmOpen && (<>
            <h2 id="bulk-modal-title" className="job-list-bulk-title">Confirm bulk status update</h2>
            <p id="bulk-modal-description">
              Change {selectedPlannedJobs.filter((job) => job.stage !== bulkStage).length} job(s)
              to <strong>{bulkStage}</strong> effective <strong>{bulkDate}</strong>?
            </p>
            <p className={cn(mutedClass, "py-[12px]")}>
              Each update adds a dated event to that job's timeline.
              Only selected Planned jobs are updated.
              Successful updates remain saved even if another job fails.
            </p>
            <div className="flex flex-wrap justify-end gap-[10px] max-[600px]:flex-col">
              <Button type="button" variant="outline" className={buttonClass} disabled={bulkSaving}
                onClick={() => bulkDialog.current?.close()}>Cancel</Button>
              <Button type="button" className={buttonClass} disabled={bulkSaving}
                onClick={() => void applyBulkUpdate()}>
                {bulkSaving ? "Updating..." : "Confirm update"}
              </Button>
            </div>
          </>)}
        </dialog>


        <dialog
          ref={dialog}
          className="fixed inset-0 m-auto h-fit max-h-[calc(100svh-32px)] w-[450px] max-w-[calc(100vw-32px)] overflow-y-auto rounded-[10px] border border-[#d8dfe7] bg-background p-[26px] text-foreground shadow-lg backdrop:bg-[#1f2c4050]"
          aria-labelledby="job-form-title"
          onClose={() => setEditor(null)}
          onCancel={(event) => {
            if (saving) event.preventDefault();
          }}
        >
          {editor && (
            <>
              <h2 id="job-form-title" className="job-list-form-title">{editor.job ? "Edit job" : "Add job"}</h2>
              <form onSubmit={handleSave}>
                <fieldset className="m-0 min-w-0 border-0 p-0" disabled={saving}>
                  <label className="my-[12px] block text-[#526173]">Company name <Input className={cn(inputClass, "mt-[4px] block")} name="company" defaultValue={editor.job?.company} required /></label>
                  <label className="my-[12px] block text-[#526173]">Position title <Input className={cn(inputClass, "mt-[4px] block")} name="title" defaultValue={editor.job?.title} required /></label>
                  <label className="my-[12px] block text-[#526173]">Location <Input className={cn(inputClass, "mt-[4px] block")} name="location" defaultValue={editor.job?.location ?? ""} /></label>
                  <label className="my-[12px] block text-[#526173]">Job category <Input className={cn(inputClass, "mt-[4px] block")} name="category" defaultValue={editor.job?.category ?? ""} /></label>

                  <details>
                    <summary className="cursor-pointer">More job details</summary>
                    <label className="my-[12px] block text-[#526173]">Industry <Input className={cn(inputClass, "mt-[4px] block")} name="industry" defaultValue={editor.job?.industry ?? ""} /></label>
                    <label className="my-[12px] block text-[#526173]">Salary <Input className={cn(inputClass, "mt-[4px] block")} name="salary" defaultValue={editor.job?.salary ?? ""} /></label>
                    <label className="my-[12px] block text-[#526173]">Application deadline <Input className={cn(inputClass, "mt-[4px] block")} name="deadline" type="date" defaultValue={editor.job?.deadline?.slice(0, 10) ?? ""} /></label>
                    <label className="my-[12px] block text-[#526173]">Application link <Input className={cn(inputClass, "mt-[4px] block")} name="applicationUrl" type="url" defaultValue={editor.job?.applicationUrl ?? ""} /></label>
                    <label className="my-[12px] block text-[#526173]">Job description <Textarea className="mt-[4px] block resize-y bg-background px-[10px] py-[8px] text-[16px] shadow-none min-[851px]:text-[14px] dark:bg-background" name="description" rows={3} defaultValue={editor.job?.description ?? ""} /></label>
                  </details>

                  {formError && <p className={cn(errorClass, "pt-[12px]")} role="alert">{formError}</p>}

                  <div className="mt-[20px] flex flex-wrap justify-end gap-[8px]">
                    <Button type="button" variant="outline" className={buttonClass} onClick={() => dialog.current?.close()}>Cancel</Button>
                    <Button type="submit" className={buttonClass}>
                      {saving ? "Saving…" : editor.job ? "Save changes" : "Add as Planned"}
                    </Button>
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
