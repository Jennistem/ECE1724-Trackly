
import type { ReactNode } from "react";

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
}: JobDetailsProps) {
  // Identify the current stage by effective date.
  // If two events share the same date, the higher ID
  // is considered the later event.
  const latestEventId =
    [...job.history].sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        b.id - a.id
    )[0]?.id ?? null;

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
            <h2>Job information</h2>

            <div className="trackly-divider" />

            <div className="trackly-info-grid">
              {[
                ["Company", job.company],
                ["Location", job.location],
                ["Job category", job.category],
                ["Industry", job.industry],
                ["Salary", job.salary],
                ["Application deadline", job.deadline],
              ].map(([label, value]) => (
                <div key={label}>
                  <div className="trackly-label">
                    {label}
                  </div>
                  <div>{value || "Not provided"}</div>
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
                    onClick={() => onEditEventDate(event)}
                    title="Edit this event's date"
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "inherit",
                      cursor: busy ? "wait" : "pointer",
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
                    onClick={() => onDeleteEvent(event)}
                    title={`Delete ${event.stage} event`}
                    aria-label={`Delete ${event.stage} event dated ${event.date}`}
                    style={{
                      marginLeft: "auto",
                      padding: "5px 10px",
                      border: "1px solid #dc2626",
                      borderRadius: "6px",
                      background: "transparent",
                      color: "#dc2626",
                      cursor: busy ? "wait" : "pointer",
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
