
import { useEffect, useState } from "react";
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
  adjustedOaRate: number;
  adjustedInterviewRate: number;
  adjustedOfferRate: number;
  evidenceLevel: string;
};

type Analytics = {
  totalSubmitted: number;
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
  insights: string[];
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

  // Include applications in custom or other stages.
  // Each application belongs to one current-stage group.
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
        Add applications to see your current status
        distribution.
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
                boxShadow:
                  "0 8px 24px rgba(0,0,0,0.08)",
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

  const chartWidth = Math.max(
    560,
    data.length * 125
  );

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
                labelFormatter={(label) =>
                  String(label)
                }
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #e5e7eb",
                  boxShadow:
                    "0 8px 24px rgba(0,0,0,0.08)",
                }}
              />

              <Legend
                verticalAlign="top"
                height={40}
              />

              <Bar
                name="Observed"
                dataKey="observed"
                fill={COLORS.observed}
                radius={[5, 5, 0, 0]}
                maxBarSize={38}
              />

              <Bar
                name="Bayesian-adjusted"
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
      label: "Reached Online Assessment",
      count: analytics.reachedOA,
      color: "#6489cf",
    },
    {
      label: "Reached Interview",
      count: analytics.reachedInterview,
      color: "#827bd3",
    },
    {
      label: "Received Offer",
      count: analytics.reachedOffer,
      color: "#9a78c9",
    },
  ];

  const maxWidth = 650;
  const minWidth = 270;
  const total = analytics.totalSubmitted;

  const widths = steps.map((step, index) => {
    if (index === 0) return maxWidth;
    if (total === 0) return minWidth;

    return (
      minWidth +
      (maxWidth - minWidth) *
        (step.count / total)
    );
  });

  return (
    <div style={{ marginTop: 20 }}>
      <svg
        viewBox="0 0 760 390"
        role="img"
        aria-label="Recruitment milestone funnel"
        style={{
          width: "100%",
          maxWidth: 820,
        }}
      >
        {steps.map((step, index) => {
          const y = 10 + index * 96;
          const topWidth = widths[index];

          const bottomWidth =
            index < steps.length - 1
              ? widths[index + 1]
              : Math.max(230, topWidth - 40);

          const leftTop =
            380 - topWidth / 2;
          const rightTop =
            380 + topWidth / 2;
          const leftBottom =
            380 - bottomWidth / 2;
          const rightBottom =
            380 + bottomWidth / 2;

          const points = [
            `${leftTop},${y}`,
            `${rightTop},${y}`,
            `${rightBottom},${y + 82}`,
            `${leftBottom},${y + 82}`,
          ].join(" ");

          const overallRate =
            total > 0
              ? `${(
                  (step.count / total) *
                  100
                ).toFixed(1)}%`
              : "—";

          return (
            <g key={step.label}>
              <polygon
                points={points}
                fill={step.color}
              />

              <text
                x="380"
                y={y + 30}
                textAnchor="middle"
                fontSize="14"
                fontWeight="600"
                fill="white"
              >
                {step.label}
              </text>

              <text
                x="380"
                y={y + 55}
                textAnchor="middle"
                fontSize="21"
                fontWeight="700"
                fill="white"
              >
                {step.count}

                <tspan
                  fontSize="12"
                  fontWeight="400"
                  dx="10"
                >
                  {overallRate}
                </tspan>
              </text>
            </g>
          );
        })}
      </svg>

      <p
        className="trackly-muted"
        style={{
          marginTop: 8,
          lineHeight: 1.6,
        }}
      >
        This funnel displays recorded recruitment
        milestones, not verified step-by-step transitions.
        An application may reach an interview or receive
        an offer without a recorded online assessment.
        Percentages use all tracked applications as
        the denominator.
      </p>
    </div>
  );
}

function AnalyticsPage() {
  const [analytics, setAnalytics] =
    useState<Analytics | null>(null);

  const [outcome, setOutcome] =
    useState<Outcome>("interview");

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

  return (
    <div className="trackly-shell">
      <Sidebar currentPage="progress" />

      <main className="trackly-main">
        <div className="trackly-topline">
          <span>
            Personal application workspace
          </span>

          <span className="trackly-demo-label">
            Connected to PostgreSQL
          </span>
        </div>

        <button
          type="button"
          className="trackly-back"
          onClick={() =>
            window.location.assign("/progress")
          }
        >
          ← Back to Application Progress
        </button>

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
              <h2>
                Application outcomes by job category
              </h2>

              <p className="trackly-muted">
                Compare recorded and
                Bayesian-adjusted outcome rates
                across job categories.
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
                categories={analytics.categories}
                outcome={outcome}
              />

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

              {analytics.insights.length > 0 ? (
                <div
                  style={{
                    display: "grid",
                    gap: 12,
                    marginTop: 16,
                  }}
                >
                  {analytics.insights.map(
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
              <details>
                <summary
                  style={{
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  How are adjusted estimates
                  calculated?
                </summary>

                <p
                  className="trackly-muted"
                  style={{
                    marginTop: 16,
                    lineHeight: 1.7,
                  }}
                >
                  {
                    analytics.methodology
                      .description
                  }
                </p>

                <p className="trackly-muted">
                  Pending applications, missing
                  stage history, and small sample
                  sizes can make recorded rates
                  difficult to interpret.
                  Outcomes can overlap: an offer
                  does not require a recorded
                  interview or online assessment.
                </p>
              </details>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default AnalyticsPage;
