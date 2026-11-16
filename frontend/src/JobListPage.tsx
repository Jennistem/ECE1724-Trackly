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

function jobDetailsHref(jobId: number) {
    return `/progress?jobId=${jobId}`;
}

function JobTable({
    jobs,
    onEdit,
    onDelete,
    onMarkApplied,
    applyingJobId = null,
}: {
    jobs: Job[];
    onEdit: (job: Job) => void;
    onDelete?: (job: Job) => Promise<void>;
    onMarkApplied?: (job: Job) => Promise<void>;
    applyingJobId?: number | null;
}) {
    if (jobs.length === 0) {
        return <p className="job-list-empty">No jobs to display.</p>;
    }

    return (
        <div className="job-list-table-wrap">
            <table>
                <thead>
                    <tr>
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
                                        disabled={applyingJobId !== null}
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
                                        disabled={applyingJobId === job.id}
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
                                            disabled={applyingJobId === job.id}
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

    function openJobForm(job: Job | null) {
        setFormError("");
        setEditor({ job });
    }

    async function handleSave(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (saving || !editor) return;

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

            dialog.current?.close();
        } catch (error) {
            setFormError(error instanceof Error ? error.message : "Could not save job.");
        } finally {
            setSaving(false);
        }
    }

    async function handleMarkApplied(job: Job) {
        if (job.stage !== "Planned" || applyingJobId !== null) return;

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

                    <button
                        type="button"
                        className="job-list-primary"
                        disabled={loading || Boolean(loadError)}
                        onClick={() => openJobForm(null)}
                    >
                        + Add job
                    </button>
                </header>

                <div className="job-list-card">
                    <div className="job-list-filters">
                        <input
                            type="search"
                            aria-label="Search jobs or companies"
                            placeholder="Search jobs or companies…"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                        <select aria-label="Location" value={location} onChange={(event) => setLocation(event.target.value)}>
                            <option value="">All locations</option>
                            {locations.map((value) => <option key={value}>{value}</option>)}
                        </select>
                        <select aria-label="Job category" value={category} onChange={(event) => setCategory(event.target.value)}>
                            <option value="">All categories</option>
                            {categories.map((value) => <option key={value}>{value}</option>)}
                        </select>
                        <select aria-label="Sort jobs" value={sort} onChange={(event) => setSort(event.target.value)}>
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

                    {!loading && !loadError && (
                        <>
                            <h2 className="job-list-section-title">
                                Planned <span>{planned.length} {planned.length === 1 ? "job" : "jobs"}</span>
                            </h2>
                            <JobTable
                                jobs={planned}
                                onEdit={openJobForm}
                                onDelete={handleDelete}
                                onMarkApplied={handleMarkApplied}
                                applyingJobId={applyingJobId}
                            />

                            <details className="job-list-applied">
                                <summary>
                                    Previously applied jobs <span>{applied.length} {applied.length === 1 ? "job" : "jobs"}</span>
                                </summary>
                                <JobTable jobs={applied} onEdit={openJobForm} />
                            </details>
                        </>
                    )}
                </div>
                
                <p className="job-list-hint">
                    Mark a job as Applied to move it to Previously applied jobs and track it in Application Progress.
                </p>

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
