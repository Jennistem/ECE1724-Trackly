
import { useEffect, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Sidebar from "./Sidebar";
import "./Trackly.css";

type Outcome = "oa" | "interview" | "offer";
type CategorySource = "manual" | "inferred" | "uncategorized";

type CategoryAnalytics = {
  key: string;
  category: string;
  field?: string;
  applicationCount: number;
  oaCount: number;
  interviewCount: number;
  offerCount: number;
  rejectionCount: number;
  pendingCount: number;
  oaRate: number;
  interviewRate: number;
  offerRate: number;
  adjustedOaRate: number;
  adjustedInterviewRate: number;
  adjustedOfferRate: number;
  evidenceLevel: string;
};

type JobCategory = {
  id: number;
  company: string;
  title: string;
  category: string;
  savedCategory: string | null;
  source: CategorySource;
  field: string;
  role: string;
  normalizedTitle: string;
  autoField: string;
  autoRole: string;
};

type Analytics = {
  totalSubmitted: number;
  activeApplicationCount: number;
  staleAppliedCount: number;
  staleAppliedShare: number;
  awaitingResponse: number;
  onlineAssessment: number;
  interviewing: number;
  offers: number;
  rejected: number;
  reachedOA: number;
  reachedInterview: number;
  reachedOffer: number;
  oaInvitationRate: number;
  interviewInvitationRate: number;
  offerRate: number;
  rejectionRate: number;
  categories: CategoryAnalytics[];
  fieldCategories: CategoryAnalytics[];
  roleCategories: CategoryAnalytics[];
  defaultCategoryLevel: "field" | "role";
  taxonomy: Record<string, string[]>;
  groupedTitles: {
    normalizedTitle: string;
    exampleTitle: string;
    count: number;
    jobIds: number[];
    field: string;
    role: string;
    hasManualOverrides: boolean;
  }[];
  jobCategories: JobCategory[];
  categoryOptions: string[];
  insights: string[];
  dataQualityNotes?: string[];
  classificationCoverage?: { classified: number; unclassified: number; total: number };
  methodology: {
    description: string;
    priorStrength: number;
  };
};

const COLORS = {
  observed: "#64748b",
  adjusted: "#7565d9",
  awaiting: "#60a5fa",
  assessment: "#a78bfa",
  interviewing: "#6366f1",
  offer: "#34b399",
  rejected: "#f28b91",
  other: "#94a3b8",
};

const OUTCOMES: {
  key: Outcome;
  shortLabel: string;
}[] = [
  { key: "oa", shortLabel: "OA" },
  { key: "interview", shortLabel: "Interview" },
  { key: "offer", shortLabel: "Offer" },
];

function percentage(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function getOutcomeValues(
  category: CategoryAnalytics,
  outcome: Outcome
) {
  if (outcome === "oa") {
    return {
      count: category.oaCount,
      observed: category.oaRate,
      adjusted: category.adjustedOaRate,
    };
  }

  if (outcome === "offer") {
    return {
      count: category.offerCount,
      observed: category.offerRate,
      adjusted: category.adjustedOfferRate,
    };
  }

  return {
    count: category.interviewCount,
    observed: category.interviewRate,
    adjusted: category.adjustedInterviewRate,
  };
}

function evidenceMessage(count: number): string {
  if (count < 5) return "Very limited sample";
  if (count < 15) return "Limited sample";
  return "Developing sample";
}

const buttonStyle = {
  border: "1px solid #dfe3ed",
  borderRadius: 9,
  padding: "9px 14px",
  background: "#ffffff",
  color: "#475569",
  fontWeight: 600,
  cursor: "pointer",
  fontSize: 13,
} as const;

const primaryButtonStyle = {
  ...buttonStyle,
  background: "#7565d9",
  color: "#ffffff",
  borderColor: "#7565d9",
};

// ========================================
// APPLICATION STATUS DONUT
// ========================================

function ApplicationStatusDonut({
  analytics,
}: {
  analytics: Analytics;
}) {
  const statuses = [
    {
      name: "Awaiting response",
      value: analytics.awaitingResponse,
      color: COLORS.awaiting,
    },
    {
      name: "Online assessment",
      value: analytics.onlineAssessment,
      color: COLORS.assessment,
    },
    {
      name: "Interviewing",
      value: analytics.interviewing,
      color: COLORS.interviewing,
    },
    {
      name: "Offer",
      value: analytics.offers,
      color: COLORS.offer,
    },
    {
      name: "Rejected",
      value: analytics.rejected,
      color: COLORS.rejected,
    },
  ];

  const counted = statuses.reduce(
    (sum, status) => sum + status.value,
    0
  );

  const other = Math.max(
    0,
    analytics.totalSubmitted - counted
  );

  if (other > 0) {
    statuses.push({
      name: "Other active / custom stages",
      value: other,
      color: COLORS.other,
    });
  }

  const data = statuses.filter(
    (status) => status.value > 0
  );

  if (analytics.totalSubmitted === 0) {
    return (
      <p className="trackly-muted" style={{ marginTop: 20 }}>
        Add applications to see your current status distribution.
      </p>
    );
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns:
          "repeat(auto-fit, minmax(260px, 1fr))",
        alignItems: "center",
        gap: 32,
        marginTop: 20,
      }}
    >
      <div
        style={{
          width: "100%",
          height: 320,
          position: "relative",
        }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={85}
              outerRadius={125}
              paddingAngle={3}
              stroke="none"
            >
              {data.map((status) => (
                <Cell
                  key={status.name}
                  fill={status.color}
                />
              ))}
            </Pie>

            <Tooltip
              formatter={(value, name) => [
                `${Number(value)} applications`,
                String(name),
              ]}
              contentStyle={{
                borderRadius: 12,
                border: "1px solid #e5e7eb",
                boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
              }}
            />
          </PieChart>
        </ResponsiveContainer>

        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              fontSize: 38,
              fontWeight: 750,
              color: "#25324b",
              lineHeight: 1.2,
            }}
          >
            {analytics.totalSubmitted}
          </div>

          <div
            style={{
              fontSize: 12,
              color: "#64748b",
              marginTop: 4,
            }}
          >
            Applications
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gap: 17 }}>
        {data.map((status) => (
          <div
            key={status.name}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <span
              style={{
                width: 13,
                height: 13,
                borderRadius: 4,
                background: status.color,
                flexShrink: 0,
              }}
            />

            <span
              style={{
                flex: 1,
                fontSize: 14,
                color: "#475569",
              }}
            >
              {status.name}
            </span>

            <strong
              style={{
                fontSize: 15,
                color: "#25324b",
              }}
            >
              {status.value}
            </strong>

            <span
              style={{
                fontSize: 12,
                color: "#64748b",
                minWidth: 52,
                textAlign: "right",
              }}
            >
              {percentage(
                status.value / analytics.totalSubmitted
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ========================================
// CATEGORY OUTCOME CHART
// ========================================

function OutcomeChart({
  categories,
  outcome,
}: {
  categories: CategoryAnalytics[];
  outcome: Outcome;
}) {
  const data = categories.map((category) => {
    const values = getOutcomeValues(category, outcome);

    return {
      name: category.category,
      observed: +(values.observed * 100).toFixed(2),
      adjusted: +(values.adjusted * 100).toFixed(2),
      count: values.count,
      total: category.applicationCount,
    };
  });

  if (data.length === 0) {
    return (
      <p className="trackly-muted">
        Add applications to see category comparisons.
      </p>
    );
  }

  const chartWidth = Math.max(560, data.length * 125);

  return (
    <>
      <div
        style={{
          overflowX: "auto",
          width: "100%",
          marginTop: 20,
        }}
      >
        <div
          style={{
            minWidth: chartWidth,
            height: 380,
          }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{
                top: 20,
                right: 20,
                left: 0,
                bottom: 65,
              }}
              barGap={4}
              barCategoryGap="24%"
            >
              <CartesianGrid
                stroke="#e7e9f1"
                strokeDasharray="3 5"
                vertical={false}
              />

              <XAxis
                dataKey="name"
                angle={-25}
                textAnchor="end"
                height={85}
                interval={0}
                tick={{
                  fontSize: 12,
                  fill: "#64748b",
                }}
              />

              <YAxis
                domain={[0, 100]}
                tickFormatter={(value: number) =>
                  `${value}%`
                }
                tick={{
                  fontSize: 12,
                  fill: "#64748b",
                }}
                width={48}
              />

              <Tooltip
                formatter={(value, name) => [
                  `${Number(value).toFixed(1)}%`,
                  String(name),
                ]}
                labelFormatter={(label) => String(label)}
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #e5e7eb",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                }}
              />

              <Legend verticalAlign="top" height={40} />

              <Bar
                name="Observed"
                dataKey="observed"
                fill={COLORS.observed}
                radius={[5, 5, 0, 0]}
                maxBarSize={38}
              />

              <Bar
                name="Adjusted"
                dataKey="adjusted"
                fill={COLORS.adjusted}
                radius={[5, 5, 0, 0]}
                maxBarSize={38}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 12,
          marginTop: 12,
        }}
      >
        {data.map((item) => (
          <div
            key={item.name}
            style={{
              padding: "12px 14px",
              background: "#f8f9fc",
              border: "1px solid #eceef4",
              borderRadius: 12,
            }}
          >
            <strong style={{ fontSize: 13 }}>
              {item.name}
            </strong>

            <div
              style={{
                fontSize: 13,
                marginTop: 6,
                color: "#475569",
              }}
            >
              {item.count} / {item.total} recorded
            </div>

            <small style={{ color: "#64748b" }}>
              {evidenceMessage(item.total)}
            </small>
          </div>
        ))}
      </div>
    </>
  );
}

// ========================================
// CONNECTED RECRUITMENT FUNNEL
// ========================================

function RecruitmentFunnel({
  analytics,
}: {
  analytics: Analytics;
}) {
  const steps = [
    {
      label: "Submitted",
      count: analytics.totalSubmitted,
      color: "#4b79b9",
    },
    {
      label: "Online Assessment",
      count: analytics.reachedOA,
      color: "#6489cf",
    },
    {
      label: "Interview",
      count: analytics.reachedInterview,
      color: "#827bd3",
    },
    {
      label: "Offer",
      count: analytics.reachedOffer,
      color: "#34b399",
    },
  ];

  const total = analytics.totalSubmitted;

  if (total === 0) {
    return (
      <p
        className="trackly-muted"
        style={{ marginTop: 20 }}
      >
        Add submitted applications to see your recruitment funnel.
      </p>
    );
  }

  const centerX = 390;
  const topY = 25;
  const stageHeight = 92;
  const maxWidth = 660;

  const centerWidths = steps.map(
    (step) =>
      maxWidth *
      (Math.max(0, step.count) / total)
  );

  const boundaryWidths = [
    centerWidths[0],
    ...centerWidths.slice(0, -1).map(
      (width, index) =>
        (width + centerWidths[index + 1]) / 2
    ),
    centerWidths[centerWidths.length - 1],
  ];

  const hasNonMonotonicCounts = steps.some(
    (step, index) =>
      index > 0 &&
      step.count > steps[index - 1].count
  );

  return (
    <div style={{ marginTop: 24 }}>
      <div
        style={{
          width: "100%",
          overflowX: "auto",
        }}
      >
        <svg
          viewBox="0 0 780 425"
          role="img"
          aria-label="Data-proportional recruitment funnel"
          style={{
            display: "block",
            width: "100%",
            minWidth: 520,
            maxWidth: 850,
            margin: "0 auto",
            overflow: "visible",
          }}
        >
          <defs>
            <filter
              id="trackly-funnel-shadow"
              x="-20%"
              y="-20%"
              width="140%"
              height="140%"
            >
              <feDropShadow
                dx="0"
                dy="5"
                stdDeviation="7"
                floodColor="#293454"
                floodOpacity="0.12"
              />
            </filter>
          </defs>

          <g filter="url(#trackly-funnel-shadow)">
            {steps.map((step, index) => {
              const y1 = topY + index * stageHeight;
              const y2 = y1 + stageHeight;
              const middleY = (y1 + y2) / 2;

              const w1 = boundaryWidths[index];
              const w2 = boundaryWidths[index + 1];
              const wm = centerWidths[index];

              const points = [
                `${centerX - w1 / 2},${y1}`,
                `${centerX + w1 / 2},${y1}`,
                `${centerX + wm / 2},${middleY}`,
                `${centerX + w2 / 2},${y2}`,
                `${centerX - w2 / 2},${y2}`,
                `${centerX - wm / 2},${middleY}`,
              ].join(" ");

              const rate = percentage(
                step.count / total
              );

              const availableWidth = Math.max(
                0,
                wm - 12
              );

              const labelFontSize = Math.min(
                15,
                Math.max(
                  7,
                  availableWidth /
                    (step.label.length * 0.58)
                )
              );

              const valueText =
                `${step.count} · ${rate}`;

              const valueFontSize = Math.min(
                17,
                Math.max(
                  7,
                  availableWidth /
                    (valueText.length * 0.58)
                )
              );

              const labelVisible =
                step.count > 0 &&
                availableWidth >= 24;

              return (
                <g key={step.label}>
                  <polygon
                    points={points}
                    fill={step.color}
                    stroke="rgba(255,255,255,0.65)"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  >
                    <title>
                      {`${step.label}: ${step.count} applications (${rate} of submitted)`}
                    </title>
                  </polygon>

                  {labelVisible && (
                    <g
                      fill="#ffffff"
                      textAnchor="middle"
                      pointerEvents="none"
                    >
                      <text
                        x={centerX}
                        y={middleY - 8}
                        fontSize={labelFontSize}
                        fontWeight="600"
                      >
                        {step.label}
                      </text>

                      <text
                        x={centerX}
                        y={middleY + 19}
                        fontSize={valueFontSize}
                        fontWeight="700"
                      >
                        {valueText}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      <p
        className="trackly-muted"
        style={{
          marginTop: 16,
          lineHeight: 1.7,
          textAlign: "center",
          maxWidth: 760,
          marginLeft: "auto",
          marginRight: "auto",
        }}
      >
        Funnel widths at each stage's midpoint are
        proportional to the number of applications
        reaching that milestone. Percentages use all
        submitted applications as the denominator.
      </p>

      {hasNonMonotonicCounts && (
        <p
          className="trackly-muted"
          style={{
            marginTop: 8,
            fontSize: 12,
            lineHeight: 1.6,
            textAlign: "center",
          }}
        >
          Some later milestones have higher recorded
          counts than earlier ones. This may reflect
          skipped stages or incomplete stage histories.
          All displayed counts are preserved.
        </p>
      )}
    </div>
  );
}

// ========================================
// COLLAPSIBLE CATEGORY EDITOR
// ========================================

function CompactRolePicker({
  value,
  options,
  disabled,
  onChange,
}: {
  value: string;
  options: { field: string; role: string }[];
  disabled: boolean;
  onChange: (role: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [open]);

  const filtered = options.filter((item) =>
    `${item.field} ${item.role}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div ref={containerRef} style={{ position: "relative", flex: "1 1 230px", minWidth: 0 }}>
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => { setOpen((previous) => !previous); setQuery(""); }}
        style={{ ...buttonStyle, width: "100%", textAlign: "left", display: "flex", justifyContent: "space-between", gap: 12 }}
      >
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{value}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && !disabled && (
        <div style={{ position: "absolute", top: "calc(100% + 5px)", left: 0, width: "100%", minWidth: 230, zIndex: 30, background: "#fff", border: "1px solid #dfe3ed", borderRadius: 10, boxShadow: "0 12px 30px rgba(25,35,60,.16)", padding: 7, boxSizing: "border-box" }}>
          <input
            autoFocus
            aria-label="Search available roles"
            placeholder="Search field or role..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}
            style={{ width: "100%", boxSizing: "border-box", padding: "9px", border: "1px solid #e2e8f0", borderRadius: 7, marginBottom: 6 }}
          />
          <div role="listbox" aria-label="Job roles" style={{ maxHeight: 210, overflowY: "auto", overscrollBehavior: "contain" }}>
            {filtered.map(({ field, role }) => (
              <button key={`${field}:${role}`} type="button" role="option" aria-selected={value === role}
                onClick={() => { onChange(role); setOpen(false); }}
                style={{ width: "100%", display: "block", textAlign: "left", border: 0, borderRadius: 6, padding: "9px 10px", background: value === role ? "#eeeaff" : "transparent", cursor: "pointer", color: "#334155" }}
              >
                <span style={{ display: "block", fontSize: 13, fontWeight: 600 }}>{role}</span>
                <span style={{ display: "block", fontSize: 11, color: "#64748b" }}>{field}</span>
              </button>
            ))}
            {filtered.length === 0 && <p className="trackly-muted" style={{ padding: 8 }}>No matching roles</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function ManageJobCategories({
  analytics,
  onUpdated,
  unclassifiedOnly = false,
  onShowAllCategories,
}: {
  analytics: Analytics;
  onUpdated: (data: Analytics) => void;
  unclassifiedOnly?: boolean;
  onShowAllCategories: () => void;
}) {
  const [drafts, setDrafts] = useState<Record<number, string | null>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [resettingAll, setResettingAll] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);

  const options = [
    { field: "Other", role: "Unclassified" },
    ...Object.entries(analytics.taxonomy).flatMap(([field, roles]) =>
      roles.map((role) => ({ field, role }))
    ),
  ];

  const hasDraft = (id: number) => Object.prototype.hasOwnProperty.call(drafts, id);
  const filtered = analytics.jobCategories.filter((job) =>
    (!unclassifiedOnly || /^(unclassified|uncategorized)$/i.test(job.role.trim()) || hasDraft(job.id)) &&
    `${job.title} ${job.company} ${job.field} ${job.role}`
      .toLowerCase().includes(search.toLowerCase().trim())
  );
  const visible = showAll ? filtered : filtered.slice(0, 10);

  async function save(job: JobCategory, role: string | null) {
    if (busyId !== null || resettingAll) return;
    setBusyId(job.id);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/progress/${job.id}/category`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: role }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || "Unable to update application classification.");
      }
      const refreshed = await fetch("/api/progress/analytics");
      if (!refreshed.ok) throw new Error("Saved, but analytics could not refresh.");
      onUpdated(await refreshed.json() as Analytics);
      setDrafts((previous) => { const next = { ...previous }; delete next[job.id]; return next; });
      setMessage(`Updated “${job.title}” at ${job.company}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save classification.");
    } finally {
      setBusyId(null);
    }
  }

  const overrideCount = analytics.jobCategories.filter((job) => job.savedCategory !== null).length;

  async function resetAllToAuto() {
    if (busyId !== null || resettingAll) return;
    const confirmed = window.confirm(
    `Reset all saved categories to automatic detection?\n\n` +
    `${overrideCount} submitted application(s) currently have saved category overrides.\n\n` +
    `Only Outcome Analytics overrides on non-Planned jobs will be cleared. ` +
    `Original Job List categories, Planned jobs, and other job details will not change.`
    );
    if (!confirmed) return;
    setResettingAll(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/progress/categories/reset-auto", { method: "PATCH" });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || "Unable to reset categories.");
      }
      const result = await response.json() as { updatedCount: number };
      setDrafts({});
      const refreshed = await fetch("/api/progress/analytics");
      if (!refreshed.ok) throw new Error("Categories reset, but analytics could not refresh. Reload the page.");
      onUpdated(await refreshed.json() as Analytics);
      setMessage(`${result.updatedCount} saved category override(s) reset to automatic detection.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reset categories.");
    } finally {
      setResettingAll(false);
    }
  }

  return (
    <div style={{ marginTop: 18, padding: 20, background: "#f8f9fd", border: "1px solid #e5e7f0", borderRadius: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <h3 style={{ margin: 0, fontSize: 16, color: "#25324b" }}>Manage job classifications</h3>
        <button type="button" style={buttonStyle}
          disabled={busyId !== null || resettingAll}
          onClick={() => void resetAllToAuto()}>
          {resettingAll ? "Resetting..." : "↻ Reset All to Auto"}
        </button>
      </div>
      <p className="trackly-muted" style={{ fontSize: 12, marginTop: 6 }}>
        Each application is listed separately, including its company. Changes affect only the selected application.
      </p>
      {unclassifiedOnly && <p style={{ fontSize: 12, color: "#b42318", marginTop: 10 }}>Showing only unclassified applications. <button type="button" style={buttonStyle} onClick={onShowAllCategories}>Show all categories</button></p>}
      <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setShowAll(false); }}
        placeholder="Search job titles, companies, or categories..." aria-label="Search applications"
        style={{ width: "100%", maxWidth: 460, padding: "11px 14px", borderRadius: 10, border: "1px solid #dfe3ed", boxSizing: "border-box", marginTop: 8 }} />
      {error && <p role="alert" style={{ color: "#b42318", fontSize: 13 }}>{error}</p>}
      {message && <p role="status" style={{ color: "#23805e", fontSize: 13 }}>{message}</p>}
      <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
        {visible.map((job) => {
          const draft = drafts[job.id];
          const resetting = hasDraft(job.id) && draft === null;
          const selected = resetting ? job.autoRole : (draft ?? job.role);
          const changed = resetting ? job.savedCategory !== null : selected !== job.role || job.savedCategory === null && hasDraft(job.id);
          const busy = busyId !== null || resettingAll;
          return (
            <div key={job.id} style={{ padding: "15px 16px", border: "1px solid #e8eaf2", background: "#fff", borderRadius: 11 }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                <div>
                  <strong style={{ fontSize: 14, color: "#25324b" }}>{job.title}</strong>
                  <div style={{ fontSize: 12, color: "#475569", marginTop: 4 }}>{job.company} · Application #{job.id}</div>
                  <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>{job.field} / {job.role}</div>
                </div>
                {job.source === "manual" && <span style={{ fontSize: 11, color: "#6755c5" }}>Manual override</span>}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
                <CompactRolePicker value={selected} options={options} disabled={busy}
                  onChange={(role) => setDrafts((previous) => ({ ...previous, [job.id]: role }))} />
                <button type="button" style={{ ...primaryButtonStyle, opacity: !changed || busy ? .5 : 1 }}
                  disabled={!changed || busy} onClick={() => void save(job, resetting ? null : selected)}>
                  {busyId === job.id ? "Saving..." : "Save"}
                </button>
                <button type="button" style={buttonStyle} disabled={busy || job.savedCategory === null}
                  onClick={() => setDrafts((previous) => ({ ...previous, [job.id]: null }))}>Reset to Auto</button>
              </div>
              {resetting && <p style={{ fontSize: 12, color: "#475569", marginBottom: 0 }} role="status">Automatic preview: <strong>{job.autoField} → {job.autoRole}</strong>. This is the category that will apply if you save. No changes have been saved.</p>}
              {changed && <p style={{ fontSize: 12, color: "#7565d9", marginBottom: 0 }}>{resetting ? "Pending reset — review the automatic preview above, then Save or Cancel." : "Unsaved change — click Save to apply."} <button type="button" style={buttonStyle} onClick={() => setDrafts((previous) => { const next = { ...previous }; delete next[job.id]; return next; })}>Cancel</button></p>}
            </div>
          );
        })}
      </div>
      {filtered.length === 0 && <p className="trackly-muted">No matching applications.</p>}
      {filtered.length > 10 && (
        <button type="button" style={{ ...buttonStyle, marginTop: 16 }} onClick={() => setShowAll((value) => !value)}>
          {showAll ? "Show fewer" : `Show all ${filtered.length} applications`}
        </button>
      )}
      <p className="trackly-muted" style={{ fontSize: 12, marginTop: 16, lineHeight: 1.6 }}>
        Manual corrections take precedence over automatic detection. Reset to Auto removes the saved override only after you click Save.
      </p>
    </div>
  );
}

// ========================================
// MAIN ANALYTICS PAGE
// ========================================

function AnalyticsPage() {
  const showBackToProgress =
    new URLSearchParams(window.location.search).get("from") === "progress";

  const [analytics, setAnalytics] =
    useState<Analytics | null>(null);

  const [outcome, setOutcome] =
    useState<Outcome>("interview");

  const [manageCategoriesOpen, setManageCategoriesOpen] =
    useState(false);
  const [categoryLevel, setCategoryLevel] = useState<"field" | "role" | null>(null);
  const [showCategoryAnalysis, setShowCategoryAnalysis] = useState(true);
  const [qualityOpen, setQualityOpen] = useState(false);
  const [unclassifiedOnly, setUnclassifiedOnly] = useState(false);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadAnalytics() {
      try {
        const response = await fetch(
          "/api/progress/analytics",
          {
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error(
            "Unable to load analytics."
          );
        }

        const data: Analytics =
          await response.json();

        setAnalytics(data);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "An error occurred."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadAnalytics();

    return () => controller.abort();
  }, []);

  const insightNotes = analytics?.dataQualityNotes ?? [];
  const meaningfulInsights = analytics?.insights ?? [];
  const displayedCategories = analytics
    ? (analytics.fieldCategories.length <= 1
        ? analytics.roleCategories
        : (categoryLevel ?? analytics.defaultCategoryLevel) === "field"
          ? analytics.fieldCategories
          : analytics.roleCategories)
    : [];
  const comparableCategories = displayedCategories.filter(
    (category) => !/^(unclassified|uncategorized)$/i.test(category.category.trim())
  );
  const unclassifiedCount = analytics
    ? analytics.roleCategories
        .filter((category) => /^(unclassified|uncategorized)$/i.test(category.category.trim()))
        .reduce((sum, category) => sum + category.applicationCount, 0)
    : 0;

  // Data-quality issues are derived from existing API fields; no fabricated counts.
  const historyNotes = insightNotes.filter((note) =>
    /(?:missing|incomplete|skipp?ed|non.monotonic|out.of.order).{0,90}(?:stage|histor|milestone)|(?:stage|histor|milestone).{0,90}(?:missing|incomplete|skipp?ed|non.monotonic|out.of.order)/i.test(note)
  );
  // Keep methodology notes, but avoid repeating the offer-history observation.
  const methodologyNotes = insightNotes.filter((note) =>
    !/offers? recorded without an interview milestone/i.test(note)
  );
  const qualityIssues = [
    ...(historyNotes.length ? [{
      key: "history", title: "Review incomplete stage histories",
      description: historyNotes.join(" "), action: "Review in Application Progress",
    }] : []),
    ...(unclassifiedCount > 0 ? [{
      key: "classification", title: `${unclassifiedCount} unclassified application${unclassifiedCount === 1 ? "" : "s"}`,
      description: "Assign career fields and roles to include these applications in category comparisons.",
      action: "Classify applications",
    }] : []),
    ...(analytics && analytics.staleAppliedCount > 0 ? [{
      key: "pending",
      title: `${Math.round(analytics.staleAppliedShare * 100)}% of active applications may need follow-up`,
      description: `${analytics.staleAppliedCount} of ${analytics.activeApplicationCount} active applications have remained at Applied without progress for more than 30 days. Review these applications and consider marking them Ghosted if appropriate.`,
      action: "Review application progress",
    }] : []),
  ];

  function openQualityAction(key: string) {
    if (key === "classification") {
      setShowCategoryAnalysis(true);
      setManageCategoriesOpen(true);
      setUnclassifiedOnly(true);
      window.setTimeout(() => document.getElementById("trackly-category-editor")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } else {
      window.location.assign(key === "history" || key === "pending" ? "/progress" : "/");
    }
  }

  return (
    <div className="trackly-shell">
      <Sidebar currentPage="analytics" />

      <main className="trackly-main min-w-0 w-full max-w-[1300px] mx-auto px-[18px] py-[22px] min-[701px]:px-[38px] min-[701px]:pt-[26px] min-[701px]:pb-[60px]">
        <div className="trackly-topline">
          <span>
            Personal application workspace
          </span>

          <span className="trackly-demo-label">
            Connected to PostgreSQL
          </span>
        </div>


        {showBackToProgress && (
          <button
            type="button"
            className="trackly-back"
            onClick={() => window.location.assign("/progress")}
          >
            ← Back to Application Progress
          </button>
        )}

        <div className="trackly-heading">
          <div>
            <h1>Outcome Analytics</h1>

            <p>
              Explore recruitment outcomes,
              compare job categories, and identify
              patterns in your application history.
            </p>
          </div>
        </div>

        {loading && (
          <div className="trackly-notice">
            Loading analytics...
          </div>
        )}

        {error && (
          <div className="trackly-notice">
            {error}
          </div>
        )}

        {!loading && !error && analytics && (
          <>
            {qualityIssues.length > 0 && (
              <section className="trackly-analytics" style={{ border: "1px solid #fecaca", borderLeft: "4px solid #dc2626", background: "#fffafa" }}>
                <button type="button" aria-expanded={qualityOpen} aria-controls="trackly-quality-details"
                  onClick={() => setQualityOpen((open) => !open)}
                  style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, textAlign: "left", background: "transparent", border: 0, cursor: "pointer", padding: "4px 0" }}>
                  <span aria-hidden="true" style={{ display: "inline-grid", placeItems: "center", width: 26, height: 26, borderRadius: "50%", background: "#fee2e2", color: "#b91c1c", fontWeight: 800, flexShrink: 0 }}>!</span>
                  <span style={{ flex: 1, fontSize: 16, fontWeight: 700, color: "#991b1b" }}>Data quality issues &amp; recommended actions <span style={{ fontSize: 12, fontWeight: 600, color: "#b91c1c" }}>({qualityIssues.length})</span></span>
                  <span style={{ color: "#991b1b", fontSize: 13, whiteSpace: "nowrap" }}>{qualityOpen ? "Hide details ▲" : "Review issues ▼"}</span>
                </button>
                {qualityOpen && (
                  <div id="trackly-quality-details" style={{ marginTop: 16, display: "grid", gap: 12 }}>
                    {qualityIssues.map((issue) => (
                      <div key={issue.key} style={{ background: "#fff", border: "1px solid #fee2e2", borderRadius: 10, padding: "14px 16px" }}>
                        <strong style={{ color: "#7f1d1d", fontSize: 14 }}>{issue.title}</strong>
                        <p style={{ margin: "6px 0 10px", fontSize: 13, lineHeight: 1.6, color: "#475569" }}>{issue.description}</p>
                        <button type="button" onClick={() => openQualityAction(issue.key)} style={{ ...buttonStyle, color: "#6755c5", borderColor: "#ddd6fe", padding: "7px 11px" }}>{issue.action} →</button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
            <section className="trackly-analytics">
              <h2>
                Application status distribution
              </h2>

              <p className="trackly-muted">
                A breakdown of where your tracked
                applications currently stand.
                Each application is counted once.
              </p>

              <ApplicationStatusDonut
                analytics={analytics}
              />
            </section>

            <section className="trackly-analytics">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                <h2 style={{ margin: 0 }}>Category analysis</h2>
                <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, color: "#475569", cursor: "pointer" }}>
                  <input type="checkbox" checked={showCategoryAnalysis} onChange={(event) => setShowCategoryAnalysis(event.target.checked)} />
                  Show category analysis
                </label>
              </div>
              {showCategoryAnalysis && <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 16,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ flex: "1 1 300px" }}>
                  <h2>
                    Application outcomes by job category
                  </h2>

                  <p className="trackly-muted">
  Compare observed and adjusted outcome rates across job categories.
</p>
                  <button
                    type="button"
                    onClick={() => {
                      document.getElementById("trackly-methodology")?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      });
                      const details = document.getElementById("trackly-methodology");
                      if (details instanceof HTMLDetailsElement) {
                        details.open = true;
                      }
                    }}
                    style={{
                      background: "none",
                      border: "none",
                      padding: 0,
                      color: "#6755c5",
                      cursor: "pointer",
                      textDecoration: "underline",
                      fontSize: 13,
                    }}
                  >
                    * How are adjusted rates calculated?
                  </button>
                </div>

                <button
                  type="button"
                  aria-expanded={manageCategoriesOpen}
                  aria-controls="trackly-category-editor"
                  onClick={() => {
                    setUnclassifiedOnly(false);
                    setManageCategoriesOpen((open) => !open);
                  }}
                  style={{
                    ...buttonStyle,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    whiteSpace: "nowrap",
                    marginTop: 3,
                    background: manageCategoriesOpen
                      ? "#f0edff"
                      : "#ffffff",
                    borderColor: manageCategoriesOpen
                      ? "#bcb2ef"
                      : "#dfe3ed",
                    color: manageCategoriesOpen
                      ? "#6755c5"
                      : "#475569",
                  }}
                >
                  <span aria-hidden="true">⚙</span>
                  {manageCategoriesOpen
                    ? "Close editor"
                    : "Manage categories"}
                </button>
              </div>
              {manageCategoriesOpen && (
                <div id="trackly-category-editor">
                  <ManageJobCategories
                    analytics={analytics}
                    onUpdated={setAnalytics}
                    unclassifiedOnly={unclassifiedOnly}
                    onShowAllCategories={() => setUnclassifiedOnly(false)}
                  />
                </div>
              )}
              {analytics.fieldCategories.length > 1 && (
              <div role="group" aria-label="Category detail level" style={{ display: "flex", gap: 8, marginTop: 20, flexWrap: "wrap" }}>
                {(["field", "role"] as const).map((level) => {
                  const selected = (categoryLevel ?? analytics.defaultCategoryLevel) === level;
                  return (
                    <button key={level} type="button" aria-pressed={selected} onClick={() => setCategoryLevel(level)}
                      style={{ ...buttonStyle, background: selected ? "#7565d9" : "#fff", borderColor: selected ? "#7565d9" : "#dfe3ed", color: selected ? "#fff" : "#475569" }}>
                      {level === "field" ? "Broad fields" : "Specific roles"}
                    </button>
                  );
                })}
              </div>
              )}
              <p className="trackly-muted" style={{ fontSize: 12, marginTop: 10 }}>
                Showing only categories with applications. Small samples are exploratory.
              </p>
              <div
                role="group"
                aria-label="Select recruitment outcome"
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  marginTop: 20,
                }}
              >
                {OUTCOMES.map((item) => {
                  const selected =
                    outcome === item.key;

                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setOutcome(item.key)
                      }
                      style={{
                        border: selected
                          ? "1px solid #7565d9"
                          : "1px solid #dfe3ed",
                        borderRadius: 9,
                        padding: "10px 17px",
                        background: selected
                          ? "#7565d9"
                          : "#ffffff",
                        color: selected
                          ? "#ffffff"
                          : "#475569",
                        fontWeight: 600,
                        cursor: "pointer",
                        fontSize: 13,
                      }}
                    >
                      {item.shortLabel}
                    </button>
                  );
                })}
              </div>

              <OutcomeChart
                categories={comparableCategories}
                outcome={outcome}
              />

              {unclassifiedCount > 0 && (
                <p className="trackly-muted" style={{ fontSize: 12, marginTop: 12 }}>
                  {unclassifiedCount} of {analytics.totalSubmitted} submitted application{analytics.totalSubmitted === 1 ? "" : "s"} {unclassifiedCount === 1 ? "is" : "are"} unclassified and excluded from the category comparison. You can review job titles under Manage categories. Overall application statistics still include them.
                </p>
              )}

              <p
                className="trackly-muted"
                style={{ marginTop: 16 }}
              >
                Observed rates are recorded
                milestones divided by applications
                in that category. Adjusted rates
                are smoothed estimates, not
                predictions or guarantees.
              </p>


              </>}
            </section>

            <section className="trackly-analytics">
              <h2>Recruitment funnel</h2>

              <p className="trackly-muted">
                See how many applications have
                reached each recruitment milestone.
              </p>

              <RecruitmentFunnel
                analytics={analytics}
              />
            </section>

            <section className="trackly-analytics">
              <h2>
                What your results suggest
              </h2>

              {meaningfulInsights.length > 0 ? (
                <div
                  style={{
                    display: "grid",
                    gap: 12,
                    marginTop: 16,
                  }}
                >
                  {meaningfulInsights.map(
                    (insight, index) => (
                      <p
                        key={index}
                        style={{
                          margin: 0,
                          padding: "14px 16px",
                          background:
                            "rgba(99,102,241,0.06)",
                          borderRadius: 10,
                          lineHeight: 1.6,
                        }}
                      >
                        {insight}
                      </p>
                    )
                  )}
                </div>
              ) : (
                <p className="trackly-muted">
                  More insights will appear as
                  you record applications
                  and outcomes.
                </p>
              )}
            </section>

            <section className="trackly-analytics">
              <details id="trackly-methodology">
                <summary
                  style={{
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  How these statistics are calculated
                </summary>

                <div className="trackly-muted" style={{ marginTop: 16, lineHeight: 1.7 }}>
                  <p><strong>What is counted?</strong> Each submitted application contributes once to the total. A milestone counts if it appears as the current stage or in recorded stage history. Online assessments, interviews, and offers may overlap; a recorded offer does not imply that an interview was recorded.</p>
                  <p><strong>Observed rates.</strong> For each job category and milestone, divide the number of applications with that milestone by all submitted applications in the category. Pending applications remain in the denominator, so these are recorded-to-date rates rather than final outcomes.</p>
                  <p><strong>Bayesian-adjusted rates.</strong> The adjusted rate is (category milestone count + {analytics.methodology.priorStrength} × overall smoothed rate) / (category applications + {analytics.methodology.priorStrength}). The overall smoothed rate is (all recorded milestone counts + 1) / (all submitted applications + 2). The strength of {analytics.methodology.priorStrength} is a heuristic, not fitted from historical data.</p>
                  <p><strong>How to interpret comparisons.</strong> Adjusted rates stabilize small groups toward the overall baseline; they are not confidence intervals, forecasts, or proof of differences between roles. Categories are assigned from job titles unless a saved manual override exists. Unclassified applications are excluded only from category comparisons, not overall totals.</p>
                  {methodologyNotes.length > 0 && (
                    <div style={{ marginTop: 16 }}>
                      <strong style={{ color: "#475569" }}>Data quality and interpretation notes</strong>
                      {methodologyNotes.map((note, index) => (
                        <p key={index} style={{ marginTop: 8 }}>{note}</p>
                      ))}
                    </div>
                  )}
                </div>
              </details>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default AnalyticsPage;
