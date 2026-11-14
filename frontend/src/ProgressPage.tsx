
import { useEffect, useState } from "react";
import "./Trackly.css";

type StageEvent = {
  stage: string;
  date: string;
};

type Job = {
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

const SAMPLE_JOBS: Job[] = [
  {
    id: 1,
    company: "Maple Labs",
    title: "Frontend Developer · New Grad",
    location: "Toronto",
    category: "Software Development",
    salary: "$75k–90k",
    deadline: "2026-11-20",
    stage: "Planned",
    customStages: [],
    history: [{ stage: "Planned", date: "2026-11-02" }],
    notes: "Check portfolio before applying.",
  },
  {
    id: 2,
    company: "Cedar Studio",
    title: "Software Engineer",
    location: "Remote",
    category: "Software Development",
    salary: "$80k–100k",
    deadline: "2026-11-12",
    stage: "Second Interview",
    customStages: [],
    history: [
      { stage: "Planned", date: "2026-10-25" },
      { stage: "Applied", date: "2026-10-27" },
      { stage: "Online Assessment", date: "2026-10-30" },
      { stage: "First Interview", date: "2026-11-03" },
      { stage: "Second Interview", date: "2026-11-06" },
    ],
    notes: "Review database relationships and API design.",
  },
  {
    id: 3,
    company: "Aurora Financial",
    title: "Technology Analyst",
    location: "Toronto",
    category: "FinTech",
    salary: "$75k–90k",
    deadline: "2026-11-15",
    stage: "Online Assessment",
    customStages: [],
    history: [
      { stage: "Applied", date: "2026-11-01" },
      { stage: "Online Assessment", date: "2026-11-05" },
    ],
    notes: "Assessment includes SQL and basic algorithms.",
  },
  {
    id: 4,
    company: "Pine Digital",
    title: "Product Analyst",
    location: "Vancouver",
    category: "Data Analytics",
    stage: "Applied",
    customStages: [],
    history: [{ stage: "Applied", date: "2026-11-04" }],
    notes: "Applied through the company website.",
  },
  {
    id: 5,
    company: "Summit Tech",
    title: "Junior Developer",
    location: "Remote",
    category: "Software Development",
    stage: "Offer",
    customStages: [],
    history: [
      { stage: "Applied", date: "2026-10-16" },
      { stage: "First Interview", date: "2026-10-23" },
      { stage: "Offer", date: "2026-11-05" },
    ],
    notes: "Offer received. Review onboarding information.",
  },
  {
    id: 6,
    company: "Clearwater Co.",
    title: "Business Analyst",
    location: "Toronto",
    category: "Data Analytics",
    stage: "Rejected",
    customStages: [],
    history: [
      { stage: "Applied", date: "2026-10-21" },
      { stage: "Rejected", date: "2026-11-02" },
    ],
    notes: "Keep this application for future reference.",
  },
];

const STORAGE_KEY = "trackly-progress-local-v1";

function loadJobs(): Job[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed: unknown = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed as Job[];
    }
  } catch {
    // Fall back to demo data if storage is unavailable.
  }
  return SAMPLE_JOBS;
}

function today() {
  return new Date().toLocaleDateString("en-CA");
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

function ProgressPage() {
  const [jobs, setJobs] = useState<Job[]>(loadJobs);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [sort, setSort] = useState("default");
  const [draftNotes, setDraftNotes] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
    } catch {
      // Backend persistence will replace this later.
    }
  }, [jobs]);

  const selectedJob = jobs.find((job) => job.id === selectedId);

  function openDetails(job: Job) {
    setSelectedId(job.id);
    setDraftNotes(job.notes);
    setMessage("");
  }

  function closeDetails() {
    setSelectedId(null);
    setMessage("");
  }

  function updateJob(jobId: number, changes: Partial<Job>) {
    setJobs((previous) =>
      previous.map((job) =>
        job.id === jobId ? { ...job, ...changes } : job
      )
    );
  }

  function changeStage(job: Job, newStage: string) {
    if (newStage === job.stage) return;

    const date = window.prompt(
      "Effective date (YYYY-MM-DD):",
      today()
    );

    if (date === null) return;

    const parsedDate = new Date(`${date}T00:00:00Z`);

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== date
    ) {
      window.alert("Please enter a valid YYYY-MM-DD date.");
      return;
    }

    updateJob(job.id, {
      stage: newStage,
      history: [...job.history, { stage: newStage, date }],
    });

    setMessage("Application stage updated.");
  }

  function addCustomStage(job: Job) {
    const name = window.prompt(
      "Enter a custom recruitment stage:"
    )?.trim();

    if (!name) return;

    const existing = [
      ...DEFAULT_STAGES,
      ...job.customStages,
    ].some(
      (stage) => stage.toLowerCase() === name.toLowerCase()
    );

    if (existing) {
      window.alert("This stage already exists.");
      return;
    }

    // Adding a stage also records the stage transition.
    const date = window.prompt(
      "Effective date (YYYY-MM-DD):",
      today()
    );

    if (date === null) return;

    const parsedDate = new Date(`${date}T00:00:00Z`);

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== date
    ) {
      window.alert("Please enter a valid YYYY-MM-DD date.");
      return;
    }

    updateJob(job.id, {
      customStages: [...job.customStages, name],
      stage: name,
      history: [...job.history, { stage: name, date }],
    });

    setMessage("Custom stage added.");
  }

  function stageSelector(job: Job) {
    return (
      <select
        className={`trackly-stage ${stageColor(job.stage)}`}
        aria-label={`Stage for ${job.company}`}
        value={job.stage}
        onChange={(event) => {
          const value = event.target.value;

          if (value === "__custom__") {
            addCustomStage(job);
          } else {
            changeStage(job, value);
          }
        }}
      >
        {[...DEFAULT_STAGES, ...job.customStages].map(
          (stage) => (
            <option key={stage} value={stage}>
              {stage}
            </option>
          )
        )}
        <option value="__custom__">
          + Add custom stage...
        </option>
      </select>
    );
  }

  const submittedJobs = jobs.filter(
    (job) => job.stage !== "Planned"
  );

  const interviewing = submittedJobs.filter(
    (job) => isInterview(job.stage)
  ).length;

  const assessment = submittedJobs.filter(
    (job) => job.stage === "Online Assessment"
  ).length;

  // Use history so later interview/offer stages still
  // count toward invitation rates.
  const reachedOA = submittedJobs.filter((job) =>
    job.history.some(
      (event) => event.stage === "Online Assessment"
    )
  ).length;

  const reachedInterview = submittedJobs.filter((job) =>
    job.history.some((event) => isInterview(event.stage))
  ).length;

  const rate = (count: number) =>
    submittedJobs.length
      ? `${((count / submittedJobs.length) * 100).toFixed(1)}%`
      : "0.0%";

  const locations = [
    ...new Set(submittedJobs.map((job) => job.location)),
  ].sort();

  const stages = [
    ...new Set(submittedJobs.map((job) => job.stage)),
  ];

  const filteredJobs = submittedJobs
    .filter((job) => {
      const matchesSearch = (
        job.company + " " + job.title
      )
        .toLowerCase()
        .includes(search.toLowerCase());

      return (
        matchesSearch &&
        (!locationFilter || job.location === locationFilter) &&
        (!stageFilter || job.stage === stageFilter)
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
          <span>Personal application workspace</span>
          <span className="trackly-demo-label">
            Frontend development · Local data
          </span>
        </div>

        {selectedJob ? (
          <>
            <button
              className="trackly-back"
              onClick={closeDetails}
            >
              ← Back to Application Progress
            </button>

            <div className="trackly-heading">
              <div>
                <h1>{selectedJob.title}</h1>
                <p>
                  {selectedJob.company} ·{" "}
                  {selectedJob.location || "Location not specified"}
                </p>
              </div>

              {stageSelector(selectedJob)}
            </div>

            {message && (
              <div className="trackly-notice">{message}</div>
            )}

            <div className="trackly-detail-grid">
              <div>
                <section className="trackly-card trackly-pad">
                  <h2>Job information</h2>
                  <div className="trackly-divider" />

                  <div className="trackly-info-grid">
                    {[
                      ["Company", selectedJob.company],
                      ["Location", selectedJob.location],
                      ["Job category", selectedJob.category],
                      ["Industry", selectedJob.industry],
                      ["Salary", selectedJob.salary],
                      ["Application deadline", selectedJob.deadline],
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
                    {selectedJob.description ||
                      "No description provided."}
                  </p>

                  {selectedJob.applicationUrl && (
                    <a
                      href={selectedJob.applicationUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open application page ↗
                    </a>
                  )}
                </section>

                <section className="trackly-card trackly-pad">
                  <div className="trackly-section-title">
                    <h2>Application timeline</h2>
                    {stageSelector(selectedJob)}
                  </div>

                  <div className="trackly-timeline">
                    {selectedJob.history.map((event, index) => (
                      <div
                        className="trackly-event"
                        key={`${index}-${event.date}`}
                      >
                        <strong>{event.stage}</strong>
                        <time>{event.date}</time>

                        {index ===
                          selectedJob.history.length - 1 && (
                          <span className="trackly-current">
                            Current
                          </span>
                        )}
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
                      setDraftNotes(event.target.value)
                    }
                    placeholder="Write anything related to this application..."
                  />

                  <button
                    className="trackly-primary"
                    onClick={() => {
                      updateJob(selectedJob.id, {
                        notes: draftNotes,
                      });
                      setMessage("Notes saved.");
                    }}
                  >
                    Save notes
                  </button>
                </section>

                <section className="trackly-card trackly-pad">
                  <h2>Application attachments</h2>
                  <p className="trackly-muted">
                    Attachments will be connected to Monica's
                    storage module during integration.
                  </p>
                </section>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="trackly-heading">
              <div>
                <h1>Application Progress</h1>
                <p>
                  Follow your applications and record every
                  step of the process.
                </p>
              </div>
            </div>

            <div className="trackly-stats">
              {[
                ["Total applied", submittedJobs.length],
                [
                  "Awaiting response",
                  submittedJobs.filter(
                    (job) => job.stage === "Applied"
                  ).length,
                ],
                ["In assessment", assessment],
                ["Interviewing", interviewing],
                [
                  "Offer",
                  submittedJobs.filter(
                    (job) => job.stage === "Offer"
                  ).length,
                ],
              ].map(([label, value]) => (
                <div className="trackly-stat" key={label}>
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
                    setLocationFilter(event.target.value)
                  }
                >
                  <option value="">All locations</option>
                  {locations.map((location) => (
                    <option key={location}>
                      {location}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by stage"
                  value={stageFilter}
                  onChange={(event) =>
                    setStageFilter(event.target.value)
                  }
                >
                  <option value="">All stages</option>
                  {stages.map((stage) => (
                    <option key={stage}>{stage}</option>
                  ))}
                </select>

                <select
                  aria-label="Sort applications"
                  value={sort}
                  onChange={(event) =>
                    setSort(event.target.value)
                  }
                >
                  <option value="default">Default order</option>
                  <option value="deadline">Deadline first</option>
                  <option value="company">Company name</option>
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
                Calculated from recorded stage history.
              </p>

              <div className="trackly-metrics">
                <div>
                  <span>OA invitation rate</span>
                  <strong>{rate(reachedOA)}</strong>
                </div>
                <div>
                  <span>Interview invitation rate</span>
                  <strong>{rate(reachedInterview)}</strong>
                </div>
              </div>
            </div>

            <p className="trackly-hint">
              Summary statistics include all submitted
              applications. Filters only affect the table.
              Data is currently saved in this browser.
            </p>
          </>
        )}
      </main>
    </div>
  );
}

export default ProgressPage;
