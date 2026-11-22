import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import JobAttachments from "./JobAttachments";

export type StageEvent = {
  id: number;
  stage: string;
  date: string;
};

export type Job = {
  id: number;
  company: string;
  title: string;
  location: string;
  category: string;
  industry?: string;
  salary?: string;
  deadline?: string;
  applicationUrl?: string;
  description?: string;
  stage: string;
  customStages: string[];
  history: StageEvent[];
  notes: string;
};

type JobDetailsProps = {
  job: Job;
  draftNotes: string;
  message: string;
  busy: boolean;
  onBack: () => void;
  backLabel?: string;
  onNotesChange: (value: string) => void;
  onSaveNotes: () => void;
  onEditEventDate: (event: StageEvent) => void;
  onDeleteEvent: (event: StageEvent) => void;
  onAddTimelineEvent: (stage: string, date: string) => void;
  renderStageSelector: (job: Job) => ReactNode;
  onJobSaved?: () => void | Promise<void>;
};

function JobDetails({
  job,
  draftNotes,
  message,
  busy,
  onBack,
  backLabel = "Back to Application Progress",
  onNotesChange,
  onSaveNotes,
  onEditEventDate,
  onDeleteEvent,
  onAddTimelineEvent,
  renderStageSelector,
  onJobSaved,
}: JobDetailsProps) {
  const [editingJob, setEditingJob] = useState(false);
  const [savingJob, setSavingJob] = useState(false);
  const [jobError, setJobError] = useState("");
  const [addingEvent, setAddingEvent] = useState(false);
  const [eventStage, setEventStage] = useState("");
  const [eventDate, setEventDate] = useState(() => new Date().toLocaleDateString("en-CA"));
  const timelineStages = [...new Set(["Planned", "Applied", "Online Assessment", "Interview Invitation", "Interview", "Offer", "Rejected", "Ghosted", ...job.customStages, ...job.history.map((event) => event.stage), job.stage])];

  // Identify the current stage by effective date.
  // If two events share the same date, the higher ID
  // is considered the later event.
  const latestEventId =
    [...job.history].sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        b.id - a.id
    )[0]?.id ?? null;

  async function handleSaveJob(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    if (savingJob || busy) return;

    const form = event.currentTarget;
    const input = Object.fromEntries(new FormData(form));

    setSavingJob(true);
    setJobError("");

    try {
      const response = await fetch(`/api/jobs/${job.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(input),
      });

      if (!response.ok) {
        const result = await response
          .json()
          .catch(() => null);

        throw new Error(
          result?.error || "Could not save job information."
        );
      }

      // Refresh the parent page so Job Details and
      // category-based analytics use the updated data.
      if (onJobSaved) {
        await onJobSaved();
      }

      setEditingJob(false);
    } catch (error) {
      setJobError(
        error instanceof Error
          ? error.message
          : "Could not save job information."
      );
    } finally {
      setSavingJob(false);
    }
  }

  function openJobEditor() {
    setJobError("");
    setEditingJob(true);
  }

  function closeJobEditor() {
    if (savingJob) return;
    setJobError("");
    setEditingJob(false);
  }

  return (
    <>
      <button
        type="button"
        className="mb-4 text-sm font-medium text-indigo-700 hover:underline"
        onClick={onBack}
      >
        ← {backLabel}
      </button>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 [&_h1]:text-2xl [&_h1]:font-semibold [&_p]:text-slate-500">
        <div>
          <h1 className="!text-[26px] !leading-[1.3] !font-[650] !tracking-[-0.6px]">
            {job.title}
          </h1>
          <p>
            {job.company} ·{" "}
            {job.location || "Location not specified"}
          </p>
        </div>

        {renderStageSelector(job)}
      </div>

      {message && (
        <div className="my-3 rounded-lg border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-slate-700">
          {message}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
        <div>
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 [&_h2]:text-lg [&_h2]:font-semibold">
              <h2>Job information</h2>

              {!editingJob && (
                <button
                  type="button"
                  disabled={busy || savingJob}
                  onClick={openJobEditor}
                  aria-label="Edit job information"
                  title="Edit job information"
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-xs hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  ✎ Edit
                </button>
              )}
            </div>

            <div className="my-4 border-t border-slate-200" />

            {editingJob ? (
              <form onSubmit={handleSaveJob}>
                <fieldset
                  disabled={savingJob || busy} className="m-0 min-w-0 border-0 p-0"
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label>
                      <div className="mb-1 text-xs font-semibold text-slate-500">
                        Company name
                      </div>
                      <input
                        name="company"
                        defaultValue={job.company}
                        required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </label>

                    <label>
                      <div className="mb-1 text-xs font-semibold text-slate-500">
                        Position title
                      </div>
                      <input
                        name="title"
                        defaultValue={job.title}
                        required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </label>

                    <label>
                      <div className="mb-1 text-xs font-semibold text-slate-500">
                        Location
                      </div>
                      <input
                        name="location"
                        defaultValue={job.location ?? ""} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </label>

                    <label>
                      <div className="mb-1 text-xs font-semibold text-slate-500">
                        Job category
                      </div>
                      <input
                        name="category"
                        defaultValue={job.category ?? ""} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </label>

                    <label>
                      <div className="mb-1 text-xs font-semibold text-slate-500">
                        Industry
                      </div>
                      <input
                        name="industry"
                        defaultValue={job.industry ?? ""} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </label>

                    <label>
                      <div className="mb-1 text-xs font-semibold text-slate-500">
                        Salary
                      </div>
                      <input
                        name="salary"
                        defaultValue={job.salary ?? ""} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </label>

                    <label>
                      <div className="mb-1 text-xs font-semibold text-slate-500">
                        Application deadline
                      </div>
                      <input
                        name="deadline"
                        type="date"
                        defaultValue={
                          job.deadline?.slice(0, 10) ?? ""
                        } className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </label>

                    <label>
                      <div className="mb-1 text-xs font-semibold text-slate-500">
                        Application link
                      </div>
                      <input
                        name="applicationUrl"
                        type="url"
                        defaultValue={
                          job.applicationUrl ?? ""
                        } className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </label>
                  </div>

                  <div className="mt-4"
                  >
                    <label>
                      <div className="mb-1 text-xs font-semibold text-slate-500">
                        Job description
                      </div>

                      <textarea
                        name="description"
                        rows={4}
                        defaultValue={
                          job.description ?? ""
                        } className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </label>
                  </div>

                  {jobError && (
                    <p
                      role="alert"
                      className="mt-3 text-red-600"
                    >
                      {jobError}
                    </p>
                  )}

                  <div
                    className="mt-4 flex justify-end gap-2.5"
                  >
                    <button
                      type="button"
                      disabled={savingJob}
                      onClick={closeJobEditor}
                      className="rounded-md border border-slate-300 px-3.5 py-2 text-sm hover:bg-slate-50"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      disabled={savingJob || busy}
                    >
                      {savingJob
                        ? "Saving..."
                        : "Save changes"}
                    </button>
                  </div>
                </fieldset>
              </form>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {[
                    ["Company", job.company],
                    ["Location", job.location],
                    ["Job category", job.category],
                    ["Industry", job.industry],
                    ["Salary", job.salary],
                    [
                      "Application deadline",
                      job.deadline,
                    ],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <div className="mb-1 text-xs font-semibold text-slate-500">
                        {label}
                      </div>
                      <div>
                        {value || "Not provided"}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mb-1 text-xs font-semibold text-slate-500">
                  Job description
                </div>

                <p>
                  {job.description ||
                    "No description provided."}
                </p>

                {job.applicationUrl && (
                  <a
                    href={job.applicationUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open application page ↗
                  </a>
                )}
              </>
            )}
          </section>

          <section
            className="rounded-lg border border-slate-200 bg-white p-5"
            id="application-timeline"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 [&_h2]:text-lg [&_h2]:font-semibold">
              <h2>Application timeline</h2>
              <button type="button" disabled={busy} onClick={() => setAddingEvent((open) => !open)}
                className="rounded-md border border-indigo-200 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50">
                {addingEvent ? "Cancel" : "+ Add timeline event"}
              </button>
            </div>
            {addingEvent && (
              <form className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-indigo-100 bg-indigo-50/40 p-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!eventStage || !eventDate) return;
                  onAddTimelineEvent(eventStage, eventDate);
                  // Keep the form visible until the parent confirms or cancels.
                }}>
                <label className="flex min-w-[160px] flex-1 flex-col gap-1 text-xs font-medium text-slate-600">
                  Event stage
                  <select required value={eventStage} onChange={(event) => setEventStage(event.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-2 text-sm text-slate-800">
                    <option value="">Choose a stage...</option>
                    {timelineStages.map((stage) => <option key={stage} value={stage}>{stage}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                  Effective date
                  <input required type="date" max={new Date().toLocaleDateString("en-CA")} value={eventDate}
                    onChange={(event) => setEventDate(event.target.value)}
                    className="rounded-md border border-slate-300 bg-white px-2 py-2 text-sm text-slate-800" />
                </label>
                <button type="submit" disabled={busy || !eventStage || !eventDate}
                  className="rounded-md bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
                  Add event
                </button>
                <p className="w-full text-xs text-slate-500">The latest event determines the current stage. Unexpected stage sequences require confirmation.</p>
              </form>
            )}

            <p className="text-sm text-slate-500">
              Edit an event's date or delete an
              incorrect stage update. Deleting an
              event also updates your analytics.
            </p>

            <div className="space-y-3">
              {job.history.length === 0 && (
                <p className="text-sm text-slate-500">
                  No recruitment history recorded yet.
                </p>
              )}

              {job.history.map((event) => (
                <div
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 px-3 py-3"
                  key={event.id}
                  
                >
                  <strong>{event.stage}</strong>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onEditEventDate(event)
                    }
                    title="Edit this event's date"
                    className="border-0 bg-transparent p-0 underline disabled:cursor-wait"
                  >
                    {event.date} ✎
                  </button>

                  {event.id === latestEventId &&
                    event.stage === job.stage && (
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                        Current
                      </span>
                    )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onDeleteEvent(event)
                    }
                    title={`Delete ${event.stage} event`}
                    aria-label={`Delete ${event.stage} event dated ${event.date}`}
                    className="ml-auto rounded-md border border-red-600 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50 disabled:cursor-wait"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div>
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2>My notes</h2>

            <p className="text-sm text-slate-500">
              Keep preparation notes, conversations,
              or personal thoughts.
            </p>

            <textarea
              aria-label="Application notes"
              value={draftNotes}
              onChange={(event) =>
                onNotesChange(event.target.value)
              }
              placeholder="Write anything related to this application..."
            />

            <button
              type="button"
              className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              disabled={busy}
              onClick={onSaveNotes}
            >
              {busy ? "Saving..." : "Save notes"}
            </button>
          </section>

          <JobAttachments jobId={job.id} />
        </div>
      </div>
    </>
  );
}

export default JobDetails;
