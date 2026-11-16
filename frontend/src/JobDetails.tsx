
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";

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
  renderStageSelector,
  onJobSaved,
}: JobDetailsProps) {
  const [editingJob, setEditingJob] = useState(false);
  const [savingJob, setSavingJob] = useState(false);
  const [jobError, setJobError] = useState("");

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
        className="trackly-back"
        onClick={onBack}
      >
        ← {backLabel}
      </button>

      <div className="trackly-heading">
        <div>
          <h1>{job.title}</h1>
          <p>
            {job.company} ·{" "}
            {job.location || "Location not specified"}
          </p>
        </div>

        {renderStageSelector(job)}
      </div>

      {message && (
        <div className="trackly-notice">
          {message}
        </div>
      )}

      <div className="trackly-detail-grid">
        <div>
          <section className="trackly-card trackly-pad">
            <div className="trackly-section-title">
              <h2>Job information</h2>

              {!editingJob && (
                <button
                  type="button"
                  disabled={busy || savingJob}
                  onClick={openJobEditor}
                  aria-label="Edit job information"
                  title="Edit job information"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "6px 12px",
                    border: "1px solid #cbd5e1",
                    borderRadius: "6px",
                    background: "transparent",
                    color: "inherit",
                    cursor:
                      busy || savingJob
                        ? "not-allowed"
                        : "pointer",
                    fontSize: "13px",
                  }}
                >
                  ✎ Edit
                </button>
              )}
            </div>

            <div className="trackly-divider" />

            {editingJob ? (
              <form onSubmit={handleSaveJob}>
                <fieldset
                  disabled={savingJob || busy}
                  style={{
                    border: "none",
                    padding: 0,
                    margin: 0,
                    minWidth: 0,
                  }}
                >
                  <div className="trackly-info-grid">
                    <label>
                      <div className="trackly-label">
                        Company name
                      </div>
                      <input
                        name="company"
                        defaultValue={job.company}
                        required
                        style={{ width: "100%" }}
                      />
                    </label>

                    <label>
                      <div className="trackly-label">
                        Position title
                      </div>
                      <input
                        name="title"
                        defaultValue={job.title}
                        required
                        style={{ width: "100%" }}
                      />
                    </label>

                    <label>
                      <div className="trackly-label">
                        Location
                      </div>
                      <input
                        name="location"
                        defaultValue={job.location ?? ""}
                        style={{ width: "100%" }}
                      />
                    </label>

                    <label>
                      <div className="trackly-label">
                        Job category
                      </div>
                      <input
                        name="category"
                        defaultValue={job.category ?? ""}
                        style={{ width: "100%" }}
                      />
                    </label>

                    <label>
                      <div className="trackly-label">
                        Industry
                      </div>
                      <input
                        name="industry"
                        defaultValue={job.industry ?? ""}
                        style={{ width: "100%" }}
                      />
                    </label>

                    <label>
                      <div className="trackly-label">
                        Salary
                      </div>
                      <input
                        name="salary"
                        defaultValue={job.salary ?? ""}
                        style={{ width: "100%" }}
                      />
                    </label>

                    <label>
                      <div className="trackly-label">
                        Application deadline
                      </div>
                      <input
                        name="deadline"
                        type="date"
                        defaultValue={
                          job.deadline?.slice(0, 10) ?? ""
                        }
                        style={{ width: "100%" }}
                      />
                    </label>

                    <label>
                      <div className="trackly-label">
                        Application link
                      </div>
                      <input
                        name="applicationUrl"
                        type="url"
                        defaultValue={
                          job.applicationUrl ?? ""
                        }
                        style={{ width: "100%" }}
                      />
                    </label>
                  </div>

                  <div
                    style={{
                      marginTop: "16px",
                    }}
                  >
                    <label>
                      <div className="trackly-label">
                        Job description
                      </div>

                      <textarea
                        name="description"
                        rows={4}
                        defaultValue={
                          job.description ?? ""
                        }
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                        }}
                      />
                    </label>
                  </div>

                  {jobError && (
                    <p
                      role="alert"
                      style={{
                        color: "#dc2626",
                        marginTop: "12px",
                      }}
                    >
                      {jobError}
                    </p>
                  )}

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "flex-end",
                      gap: "10px",
                      marginTop: "16px",
                    }}
                  >
                    <button
                      type="button"
                      disabled={savingJob}
                      onClick={closeJobEditor}
                      style={{
                        padding: "8px 14px",
                        border: "1px solid #cbd5e1",
                        borderRadius: "6px",
                        background: "transparent",
                        color: "inherit",
                        cursor: "pointer",
                      }}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="trackly-primary"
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
                <div className="trackly-info-grid">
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
                      <div className="trackly-label">
                        {label}
                      </div>
                      <div>
                        {value || "Not provided"}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="trackly-label">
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
            className="trackly-card trackly-pad"
            id="application-timeline"
          >
            <div className="trackly-section-title">
              <h2>Application timeline</h2>
              {renderStageSelector(job)}
            </div>

            <p className="trackly-muted">
              Edit an event's date or delete an
              incorrect stage update. Deleting an
              event also updates your analytics.
            </p>

            <div className="trackly-timeline">
              {job.history.length === 0 && (
                <p className="trackly-muted">
                  No recruitment history recorded yet.
                </p>
              )}

              {job.history.map((event) => (
                <div
                  className="trackly-event"
                  key={event.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "12px",
                  }}
                >
                  <strong>{event.stage}</strong>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onEditEventDate(event)
                    }
                    title="Edit this event's date"
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "inherit",
                      cursor: busy
                        ? "wait"
                        : "pointer",
                      textDecoration: "underline",
                      padding: 0,
                    }}
                  >
                    {event.date} ✎
                  </button>

                  {event.id === latestEventId &&
                    event.stage === job.stage && (
                      <span className="trackly-current">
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
                    style={{
                      marginLeft: "auto",
                      padding: "5px 10px",
                      border: "1px solid #dc2626",
                      borderRadius: "6px",
                      background: "transparent",
                      color: "#dc2626",
                      cursor: busy
                        ? "wait"
                        : "pointer",
                      fontSize: "12px",
                    }}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div>
          <section className="trackly-card trackly-pad">
            <h2>My notes</h2>

            <p className="trackly-muted">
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
              className="trackly-primary"
              disabled={busy}
              onClick={onSaveNotes}
            >
              {busy ? "Saving..." : "Save notes"}
            </button>
          </section>

          <section className="trackly-card trackly-pad">
            <h2>Application attachments</h2>

            <p className="trackly-muted">
              Attachments will be connected to
              Monica's storage module during
              integration.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}

export default JobDetails;
