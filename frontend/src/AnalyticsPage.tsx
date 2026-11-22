import { 
  Lightbulb,
  ChartPie,
  ChartColumnIncreasing,
  GitMerge,
  Settings2,
 } from "lucide-react";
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

const chartWidthClasses = [
  "min-w-[560px]",
  "min-w-[560px]",
  "min-w-[560px]",
  "min-w-[560px]",
  "min-w-[560px]",
  "min-w-[625px]",
  "min-w-[750px]",
  "min-w-[875px]",
  "min-w-[1000px]",
  "min-w-[1125px]",
  "min-w-[1250px]",
  "min-w-[1375px]",
  "min-w-[1500px]",
  "min-w-[1625px]",
  "min-w-[1750px]",
  "min-w-[1875px]",
  "min-w-[2000px]",
  "min-w-[2125px]",
  "min-w-[2250px]",
  "min-w-[2375px]",
  "min-w-[2500px]",
  "min-w-[2625px]",
  "min-w-[2750px]",
  "min-w-[2875px]",
  "min-w-[3000px]",
  "min-w-[3125px]",
  "min-w-[3250px]",
  "min-w-[3375px]",
  "min-w-[3500px]",
  "min-w-[3625px]",
  "min-w-[3750px]",
  "min-w-[3875px]",
  "min-w-[4000px]",
  "min-w-[4125px]",
  "min-w-[4250px]",
  "min-w-[4375px]",
  "min-w-[4500px]",
  "min-w-[4625px]",
  "min-w-[4750px]",
  "min-w-[4875px]",
  "min-w-[5000px]",
  "min-w-[5125px]",
  "min-w-[5250px]",
  "min-w-[5375px]",
  "min-w-[5500px]",
  "min-w-[5625px]",
  "min-w-[5750px]",
  "min-w-[5875px]",
  "min-w-[6000px]",
  "min-w-[6125px]",
  "min-w-[6250px]",
  "min-w-[6375px]",
  "min-w-[6500px]",
  "min-w-[6625px]",
  "min-w-[6750px]",
  "min-w-[6875px]",
  "min-w-[7000px]",
  "min-w-[7125px]",
  "min-w-[7250px]",
  "min-w-[7375px]",
  "min-w-[7500px]",
  "min-w-[7625px]",
  "min-w-[7750px]",
  "min-w-[7875px]",
  "min-w-[8000px]",
  "min-w-[8125px]",
  "min-w-[8250px]",
  "min-w-[8375px]",
  "min-w-[8500px]",
  "min-w-[8625px]",
  "min-w-[8750px]",
  "min-w-[8875px]",
  "min-w-[9000px]",
  "min-w-[9125px]",
  "min-w-[9250px]",
  "min-w-[9375px]",
  "min-w-[9500px]",
  "min-w-[9625px]",
  "min-w-[9750px]",
  "min-w-[9875px]",
  "min-w-[10000px]",
  "min-w-[10125px]",
  "min-w-[10250px]",
  "min-w-[10375px]",
  "min-w-[10500px]",
  "min-w-[10625px]",
  "min-w-[10750px]",
  "min-w-[10875px]",
  "min-w-[11000px]",
  "min-w-[11125px]",
  "min-w-[11250px]",
  "min-w-[11375px]",
  "min-w-[11500px]",
  "min-w-[11625px]",
  "min-w-[11750px]",
  "min-w-[11875px]",
  "min-w-[12000px]",
  "min-w-[12125px]",
  "min-w-[12250px]",
  "min-w-[12375px]",
  "min-w-[12500px]"
];

const buttonClasses = "rounded-[9px] border border-[#dfe3ed] bg-white px-[14px] py-[9px] text-[13px] font-semibold text-[#475569] cursor-pointer";
const toggleButtonClasses = "rounded-[9px] border px-[14px] py-[9px] text-[13px] font-semibold cursor-pointer";
const primaryButtonClasses = "rounded-[9px] border border-[#7565d9] bg-[#7565d9] px-[14px] py-[9px] text-[13px] font-semibold text-white cursor-pointer";

type TooltipEntry = { name?: string; value?: number | string; color?: string };
type ChartTooltipProps = {
  active?: boolean;
  payload?: readonly TooltipEntry[];
  label?: string | number;
};

function StatusTooltip({ active, payload }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const entry = payload[0];
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
      <p className="font-medium text-slate-700">{entry.name}</p>
      <p className="text-slate-600">{Number(entry.value)} applications</p>
    </div>
  );
}

function OutcomeTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
      <p className="mb-1 font-medium text-slate-700">{String(label ?? "")}</p>
      {payload.map((entry, index) => (
        <p key={`${entry.name ?? "value"}-${index}`} className="text-slate-600">
          {String(entry.name)} : {Number(entry.value).toFixed(1)}%
        </p>
      ))}
    </div>
  );
}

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
      swatchClass: "bg-[#60a5fa]",
    },
    {
      name: "Online assessment",
      value: analytics.onlineAssessment,
      color: COLORS.assessment,
      swatchClass: "bg-[#a78bfa]",
    },
    {
      name: "Interviewing",
      value: analytics.interviewing,
      color: COLORS.interviewing,
      swatchClass: "bg-[#6366f1]",
    },
    {
      name: "Offer",
      value: analytics.offers,
      color: COLORS.offer,
      swatchClass: "bg-[#34b399]",
    },
    {
      name: "Rejected",
      value: analytics.rejected,
      color: COLORS.rejected,
      swatchClass: "bg-[#f28b91]",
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
      swatchClass: "bg-[#94a3b8]",
    });
  }

  const data = statuses.filter(
    (status) => status.value > 0
  );

  if (analytics.totalSubmitted === 0) {
    return (
      <p className="text-xs text-[#808b97] mt-5" >
        Add applications to see your current status distribution.
      </p>
    );
  }

  return (
    <div
      className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] items-center gap-8"
    >
      <div
        className="relative h-[320px] w-full"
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

            <Tooltip content={<StatusTooltip />} />
          </PieChart>
        </ResponsiveContainer>

        <div
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center"
        >
          <div
            className="text-[38px] font-[750] leading-[1.2] text-[#25324b]"
          >
            {analytics.totalSubmitted}
          </div>

          <div
            className="mt-1 text-xs text-[#64748b]"
          >
            Applications
          </div>
        </div>
      </div>

      <div className="grid gap-[17px]">
        {data.map((status) => (
          <div
            key={status.name}
            className="flex items-center gap-3"
          >
            <span
              className={`size-[13px] shrink-0 rounded-[4px] ${status.swatchClass}`}
            />

            <span
              className="flex-1 text-sm text-[#475569]"
            >
              {status.name}
            </span>

            <strong
              className="text-[15px] text-[#25324b]"
            >
              {status.value}
            </strong>

            <span
              className="min-w-[52px] text-right text-xs text-[#64748b]"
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
      <p className="text-xs text-[#808b97]">
        Add applications to see category comparisons.
      </p>
    );
  }

  const chartWidthClass = chartWidthClasses[Math.min(data.length, chartWidthClasses.length - 1)];

  return (
    <>
      <div
        className="mt-5 w-full overflow-x-auto"
      >
        <div
          className={chartWidthClass + " h-[380px]"}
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

              <Tooltip content={<OutcomeTooltip />} />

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
        className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3"
      >
        {data.map((item) => (
          <div
            key={item.name}
            className="rounded-xl border border-[#eceef4] bg-[#f8f9fc] px-[14px] py-3"
          >
            <strong className="text-[13px]">
              {item.name}
            </strong>

            <div
              className="mt-[6px] text-[13px] text-[#475569]"
            >
              {item.count} / {item.total} recorded
            </div>

            <small className="text-[#64748b]">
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
      label: "Applied",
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
        className="text-xs text-[#808b97] mt-5"
        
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
    <div className="mt-6">
      <div
        className="w-full overflow-x-auto"
      >
        <svg
          viewBox="0 0 780 425"
          role="img"
          aria-label="Data-proportional recruitment funnel"
          className="mx-auto block w-full min-w-[520px] max-w-[850px] overflow-visible"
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
        className="text-xs text-[#808b97] mx-auto mt-4 max-w-[760px] text-center leading-[1.7]"
        
      >
        Funnel widths at each stage's midpoint are
        proportional to the number of applications
        reaching that milestone. Percentages use all
        submitted applications as the denominator.
      </p>

      {hasNonMonotonicCounts && (
        <p
          className="text-xs text-[#808b97] mt-2 text-center text-xs leading-[1.6]"
          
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
    <div ref={containerRef} className="relative min-w-0 flex-[1_1_230px]">
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => { setOpen((previous) => !previous); setQuery(""); }}
        className="rounded-[9px] border border-[#dfe3ed] bg-white px-[14px] py-[9px] text-[13px] font-semibold text-[#475569] cursor-pointer flex w-full justify-between gap-3 text-left"
      >
        <span className="truncate">{value}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && !disabled && (
        <div className="absolute top-[calc(100%+5px)] left-0 z-30 w-full min-w-[230px] box-border rounded-[10px] border border-[#dfe3ed] bg-white p-[7px] shadow-[0_12px_30px_rgba(25,35,60,0.16)]">
          <input
            autoFocus
            aria-label="Search available roles"
            placeholder="Search field or role..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}
            className="mb-[6px] box-border w-full rounded-[7px] border border-slate-200 p-[9px]"
          />
          <div role="listbox" aria-label="Job roles" className="max-h-[210px] overscroll-contain overflow-y-auto">
            {filtered.map(({ field, role }) => (
              <button key={`${field}:${role}`} type="button" role="option" aria-selected={value === role}
                onClick={() => { onChange(role); setOpen(false); }}
                className={`block w-full cursor-pointer rounded-md border-0 px-[10px] py-[9px] text-left text-slate-700 ${value === role ? "bg-[#eeeaff]" : "bg-transparent"}`}
              >
                <span className="block text-[13px] font-semibold">{role}</span>
                <span className="block text-[11px] text-[#64748b]">{field}</span>
              </button>
            ))}
            {filtered.length === 0 && <p className="text-xs text-[#808b97] p-2" >No matching roles</p>}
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
    <div className="mt-[18px] rounded-[14px] border border-[#e5e7f0] bg-[#f8f9fd] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="m-0 text-base text-[#25324b]">Manage job classifications</h3>
        <button type="button" className={buttonClasses}
          disabled={busyId !== null || resettingAll}
          onClick={() => void resetAllToAuto()}>
          {resettingAll ? "Resetting..." : "↻ Reset All to Auto"}
        </button>
      </div>
      <p className="text-xs text-[#808b97] mt-[6px] text-xs" >
        Each application is listed separately, including its company. Changes affect only the selected application.
      </p>
      {unclassifiedOnly && <p className="mt-[10px] text-xs text-[#b42318]">Showing only unclassified applications. <button type="button" className={buttonClasses} onClick={onShowAllCategories}>Show all categories</button></p>}
      <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setShowAll(false); }}
        placeholder="Search job titles, companies, or categories..." aria-label="Search applications"
        className="mt-2 box-border w-full max-w-[460px] rounded-[10px] border border-[#dfe3ed] px-[14px] py-[11px]" />
      {error && <p role="alert" className="text-[13px] text-[#b42318]">{error}</p>}
      {message && <p role="status" className="text-[13px] text-[#23805e]">{message}</p>}
      <div className="mt-4 grid gap-[10px]">
        {visible.map((job) => {
          const draft = drafts[job.id];
          const resetting = hasDraft(job.id) && draft === null;
          const selected = resetting ? job.autoRole : (draft ?? job.role);
          const changed = resetting ? job.savedCategory !== null : selected !== job.role || job.savedCategory === null && hasDraft(job.id);
          const busy = busyId !== null || resettingAll;
          return (
            <div key={job.id} className="rounded-[11px] border border-[#e8eaf2] bg-white px-4 py-[15px]">
              <div className="mb-3 flex flex-wrap justify-between gap-2">
                <div>
                  <strong className="text-sm text-[#25324b]">{job.title}</strong>
                  <div className="mt-1 text-xs text-[#475569]">{job.company} · Application #{job.id}</div>
                  <div className="mt-1 text-xs text-[#64748b]">{job.field} / {job.role}</div>
                </div>
                {job.source === "manual" && <span className="text-[11px] text-[#6755c5]">Manual override</span>}
              </div>
              <div className="flex flex-wrap items-center gap-[10px]">
                <CompactRolePicker value={selected} options={options} disabled={busy}
                  onChange={(role) => setDrafts((previous) => ({ ...previous, [job.id]: role }))} />
                <button type="button" className={`${primaryButtonClasses} disabled:opacity-50`}
                  disabled={!changed || busy} onClick={() => void save(job, resetting ? null : selected)}>
                  {busyId === job.id ? "Saving..." : "Save"}
                </button>
                <button type="button" className={buttonClasses} disabled={busy || job.savedCategory === null}
                  onClick={() => setDrafts((previous) => ({ ...previous, [job.id]: null }))}>Reset to Auto</button>
              </div>
              {resetting && <p className="mb-0 text-xs text-[#475569]" role="status">Automatic preview: <strong>{job.autoField} → {job.autoRole}</strong>. This is the category that will apply if you save. No changes have been saved.</p>}
              {changed && <p className="mb-0 text-xs text-[#7565d9]">{resetting ? "Pending reset — review the automatic preview above, then Save or Cancel." : "Unsaved change — click Save to apply."} <button type="button" className={buttonClasses} onClick={() => setDrafts((previous) => { const next = { ...previous }; delete next[job.id]; return next; })}>Cancel</button></p>}
            </div>
          );
        })}
      </div>
      {filtered.length === 0 && <p className="text-xs text-[#808b97]">No matching applications.</p>}
      {filtered.length > 10 && (
        <button type="button" className="rounded-[9px] border border-[#dfe3ed] bg-white px-[14px] py-[9px] text-[13px] font-semibold text-[#475569] cursor-pointer mt-4" onClick={() => setShowAll((value) => !value)}>
          {showAll ? "Show fewer" : `Show all ${filtered.length} applications`}
        </button>
      )}
      <p className="text-xs text-[#808b97] mt-4 text-xs leading-[1.6]" >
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
      <div className="trackly-shell !grid !min-h-screen !grid-cols-1 !text-sm !leading-[1.6] text-[#243040] min-[851px]:!grid-cols-[242px_minmax(0,1fr)] [&_h2]:m-0 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-[#243040] [&_input]:rounded-[5px] [&_input]:border [&_input]:border-[#d7dce2] [&_input]:bg-white [&_input]:px-[10px] [&_input]:py-2 [&_input]:text-[#344050]">

      <Sidebar currentPage="analytics" />

      <main className="min-w-0 w-full max-w-[1300px] mx-auto px-[18px] py-[22px] min-[701px]:px-[38px] min-[701px]:pt-[26px] min-[701px]:pb-[60px]">
      <div className="mb-[32px] flex justify-between gap-4 text-xs leading-[25px] text-[#7d8793]">
          <span>
            Personal application workspace
          </span>

        </div>


        {showBackToProgress && (
          <button
            type="button"
            className="cursor-pointer border-0 bg-transparent p-0 text-left text-[#355b80] hover:underline"
            onClick={() => window.location.assign("/progress")}
          >
            ← Back to Application Progress
          </button>
        )}

        <div className="mb-6 flex flex-col items-start justify-between gap-4 min-[701px]:flex-row min-[701px]:items-center [&_h1]:mb-[5px] [&_p]:m-0 [&_p]:text-[#808b97]">
          <div>
          <h1 className="!m-0 !mb-[5px] !text-[26px] !font-[650] !tracking-[-0.6px] !leading-[1.3] !text-[#243040]">
  Outcome Analytics
</h1>

            <p>
              Explore recruitment outcomes,
              compare job categories, and identify
              patterns in your application history.
            </p>
          </div>
        </div>

        {loading && (
          <div className="mb-4 rounded-md border border-[#d5e5da] bg-[#edf5ef] px-[14px] py-[10px] text-[#50745f]">
            Loading analytics...
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-md border border-[#d5e5da] bg-[#edf5ef] px-[14px] py-[10px] text-[#50745f]">
            {error}
          </div>
        )}

        {!loading && !error && analytics && (
          <>
            {qualityIssues.length > 0 && (
              <section className="mb-5 rounded-lg border border-[#fecaca] border-l-4 border-l-[#dc2626] bg-[#fffafa] p-[22px]" >
                <button type="button" aria-expanded={qualityOpen} aria-controls="trackly-quality-details"
                  onClick={() => setQualityOpen((open) => !open)}
                  className="flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent py-1 text-left">
                  <span aria-hidden="true" className="inline-grid size-[26px] shrink-0 place-items-center rounded-full bg-[#fee2e2] font-extrabold text-[#b91c1c]">!</span>
                  <span className="flex-1 text-base font-bold text-[#991b1b]">Data quality issues &amp; recommended actions <span className="text-xs font-semibold text-[#b91c1c]">({qualityIssues.length})</span></span>
                  <span className="whitespace-nowrap text-[13px] text-[#991b1b]">{qualityOpen ? "Hide details ▲" : "Review issues ▼"}</span>
                </button>
                {qualityOpen && (
                  <div id="trackly-quality-details" className="mt-4 grid gap-3">
                    {qualityIssues.map((issue) => (
                      <div key={issue.key} className="rounded-[10px] border border-[#fee2e2] bg-white px-4 py-[14px]">
                        <strong className="text-sm text-[#7f1d1d]">{issue.title}</strong>
                        <p className="mt-[6px] mb-[10px] text-[13px] leading-[1.6] text-[#475569]">{issue.description}</p>
                        <button type="button" onClick={() => openQualityAction(issue.key)} className="rounded-[9px] border border-[#dfe3ed] bg-white px-[14px] py-[9px] text-[13px] font-semibold text-[#475569] cursor-pointer border-[#ddd6fe] px-[11px] py-[7px] text-[#6755c5]">{issue.action} →</button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
            <section className="mb-5 rounded-lg border border-[#e0e4e9] bg-white p-[22px]">
            <h2 className="!m-0 flex items-center gap-3 !text-xl !font-bold !leading-tight !text-[#243040]">
              <ChartPie
                size={24}
                strokeWidth={2}
                className="shrink-0 text-slate-500"
                aria-hidden="true"
              />
              Application status distribution
            </h2>

              <p className="text-xs text-[#808b97]">
                A breakdown of where your tracked
                applications currently stand.
                Each application is counted once.
              </p>

              <ApplicationStatusDonut
                analytics={analytics}
              />
            </section>

            <section className="mb-5 rounded-lg border border-[#e0e4e9] bg-white p-[22px]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="!m-0 !mb-3 flex items-center gap-3 !text-xl !font-bold !leading-tight !text-[#243040]">
                  <ChartColumnIncreasing
                    size={24}
                    strokeWidth={2}
                    className="shrink-0 text-slate-500"
                    aria-hidden="true"
                  />
                  Category analysis
                </h2>
                <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#475569]">
                  <input type="checkbox" checked={showCategoryAnalysis} onChange={(event) => setShowCategoryAnalysis(event.target.checked)} />
                  Show category analysis
                </label>
              </div>
              {showCategoryAnalysis && <>
              <div
                className="flex flex-wrap items-start justify-between gap-4"
              >
                <div className="flex-[1_1_300px]">
                  <h3 className="!m-0 !mb-2 !text-sm !font-semibold !text-slate-600">
                    Application outcomes by job category
                  </h3>

                  <p className="text-xs text-[#808b97]">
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
className="bg-transparent border-0 p-0 text-[#6755c5] cursor-pointer underline text-[13px] mt-2"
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
                  className={`${toggleButtonClasses} mt-[3px] inline-flex items-center gap-2 whitespace-nowrap ${manageCategoriesOpen ? "border-[#bcb2ef] bg-[#f0edff] text-[#6755c5]" : "border-[#dfe3ed] bg-white text-[#475569]"}`}
                >
                  <Settings2
                    size={16}
                    strokeWidth={1.8}
                    className="shrink-0"
                    aria-hidden="true"
                  />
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
  <div className="mt-5">
    <p className="mb-2 text-xs font-semibold text-slate-600">
      Category detail
    </p>
    <div
      role="group"
      aria-label="Category detail level"
      className="flex flex-wrap gap-2"
    >
      {(["field", "role"] as const).map((level) => {
        const selected =
          (categoryLevel ?? analytics.defaultCategoryLevel) === level;

        return (
          <button
            key={level}
            type="button"
            aria-pressed={selected}
            onClick={() => setCategoryLevel(level)}
            className={`${toggleButtonClasses} ${
              selected
                ? "border-[#7565d9] bg-[#7565d9] text-white"
                : "border-[#dfe3ed] bg-white text-[#475569]"
            }`}
          >
            {level === "field" ? "Broad fields" : "Specific roles"}
          </button>
        );
      })}
    </div>
  </div>
)}
              <p className="text-xs text-[#808b97] mt-[10px] text-xs" >
                Showing only categories with applications. Small samples are exploratory.
              </p>
              <p className="mb-2 mt-5 text-xs font-semibold text-slate-600">
                Outcome metric
              </p>
              <div
                role="group"
                aria-label="Select recruitment outcome"
                className="flex flex-wrap gap-2"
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
                      className={`cursor-pointer rounded-[9px] border px-[17px] py-[10px] text-[13px] font-semibold ${selected ? "border-[#7565d9] bg-[#7565d9] text-white" : "border-[#dfe3ed] bg-white text-[#475569]"}`}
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
                <p className="text-xs text-[#808b97] mt-3 text-xs" >
                  {unclassifiedCount} of {analytics.totalSubmitted} submitted application{analytics.totalSubmitted === 1 ? "" : "s"} {unclassifiedCount === 1 ? "is" : "are"} unclassified and excluded from the category comparison. You can review job titles under Manage categories. Overall application statistics still include them.
                </p>
              )}

              <p
                className="text-xs text-[#808b97] mt-4"
                
              >
                Observed rates are recorded
                milestones divided by applications
                in that category. Adjusted rates
                are smoothed estimates, not
                predictions or guarantees.
              </p>


              </>}
            </section>

            <section className="mb-5 rounded-lg border border-[#e0e4e9] bg-white p-[22px]">
              <h2 className="!m-0 flex items-center gap-3 !text-xl !font-bold !leading-tight !text-[#243040]">
                <GitMerge
                  size={24}
                  strokeWidth={2}
                  className="shrink-0 text-slate-500"
                  aria-hidden="true"
                />
                Recruitment funnel
              </h2>

              <p className="text-xs text-[#808b97]">
                See how many applications have
                reached each recruitment milestone.
              </p>

              <RecruitmentFunnel
                analytics={analytics}
              />
            </section>

            <section className="mb-5 rounded-lg border border-[#e0e4e9] bg-white p-[22px]">
            <h2 className="!m-0 flex items-center gap-2 !text-xl !font-bold !text-[#243040]">
              <Lightbulb
                size={19}
                strokeWidth={1.8}
                className="shrink-0 text-[#7565d9]"
                aria-hidden="true"
              />
              What your results suggest
            </h2>

              {meaningfulInsights.length > 0 ? (
                <div
                  className="mt-4 grid gap-3"
                >
                  {meaningfulInsights.map(
                    (insight, index) => (
                      <p
                        key={index}
                        className="m-0 rounded-[10px] bg-[rgba(99,102,241,0.06)] px-4 py-[14px] leading-[1.6]"
                      >
                        {insight}
                      </p>
                    )
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#808b97]">
                  More insights will appear as
                  you record applications
                  and outcomes.
                </p>
              )}
            </section>

            <section className="mb-5 rounded-lg border border-[#e0e4e9] bg-white p-[22px]">
              <details id="trackly-methodology">
                <summary
                  className="cursor-pointer font-semibold"
                >
                  How these statistics are calculated
                </summary>

                <div className="text-xs text-[#808b97] mt-4 leading-[1.7]" >
                  <p><strong>What is counted?</strong> Each submitted application contributes once to the total. A milestone counts if it appears as the current stage or in recorded stage history. Online assessments, interviews, and offers may overlap; a recorded offer does not imply that an interview was recorded.</p>
                  <p><strong>Observed rates.</strong> For each job category and milestone, divide the number of applications with that milestone by all submitted applications in the category. Pending applications remain in the denominator, so these are recorded-to-date rates rather than final outcomes.</p>
                  <p><strong>Bayesian-adjusted rates.</strong> The adjusted rate is (category milestone count + {analytics.methodology.priorStrength} × overall smoothed rate) / (category applications + {analytics.methodology.priorStrength}). The overall smoothed rate is (all recorded milestone counts + 1) / (all submitted applications + 2). The strength of {analytics.methodology.priorStrength} is a heuristic, not fitted from historical data.</p>
                  <p><strong>How to interpret comparisons.</strong> Adjusted rates stabilize small groups toward the overall baseline; they are not confidence intervals, forecasts, or proof of differences between roles. Categories are assigned from job titles unless a saved manual override exists. Unclassified applications are excluded only from category comparisons, not overall totals.</p>
                  {methodologyNotes.length > 0 && (
                    <div className="mt-4">
                      <strong className="text-[#475569]">Data quality and interpretation notes</strong>
                      {methodologyNotes.map((note, index) => (
                        <p key={index} className="mt-2">{note}</p>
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
