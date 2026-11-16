import { useEffect, useState } from "react";
import Sidebar from "./Sidebar";
import "./Trackly.css";

type CategoryAnalytics = {
  key: string;
  category: string;
  applicationCount: number;
  interviewCount: number;
  interviewRate: number;
  adjustedInterviewRate: number;
};

type Analytics = {
  totalSubmitted: number;
  reachedOA: number;
  reachedInterview: number;
  reachedOffer: number;
  rejected: number;
  oaInvitationRate: number;
  interviewInvitationRate: number;
  offerRate: number;
  rejectionRate: number;
  categories: CategoryAnalytics[];
  insights: string[];
  methodology: {
    description: string;
  };
};

function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadAnalytics() {
      try {
        const response = await fetch("/api/progress/analytics", {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Unable to load analytics.");
        }

        const data: Analytics = await response.json();
        setAnalytics(data);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error ? err.message : "An error occurred."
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

  const metrics = analytics
    ? [
        ["OA invitation rate", analytics.oaInvitationRate, analytics.reachedOA],
        [
          "Interview invitation rate",
          analytics.interviewInvitationRate,
          analytics.reachedInterview,
        ],
        ["Offer rate", analytics.offerRate, analytics.reachedOffer],
        ["Rejection rate", analytics.rejectionRate, analytics.rejected],
      ] as const
    : [];

  return (
    <div className="trackly-shell">
      {/* Keep the existing sidebar API unchanged for now. */}
      <Sidebar currentPage="progress" />

      <main className="trackly-main">
        <div className="trackly-topline">
          <span>Personal application workspace</span>
          <span className="trackly-demo-label">
            Connected to PostgreSQL
          </span>
        </div>

        <button
          type="button"
          className="trackly-back"
          onClick={() => window.location.assign("/progress")}
        >
          ← Back to Application Progress
        </button>

        <div className="trackly-heading">
          <div>
            <h1>Outcome Analytics</h1>
            <p>
              Explore application outcomes and recruitment patterns.
            </p>
          </div>
        </div>

        {loading && (
          <div className="trackly-notice">Loading analytics...</div>
        )}

        {error && <div className="trackly-notice">{error}</div>}

        {!loading && !error && analytics && (
          <>
            <section className="trackly-analytics">
              <h2>Overall application outcomes</h2>
              <p className="trackly-muted">
                Based on {analytics.totalSubmitted} submitted applications.
                Rates represent recorded outcomes, not predicted success.
              </p>

              <div className="trackly-metrics">
                {metrics.map(([label, rate, count]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <strong>{(rate * 100).toFixed(1)}%</strong>
                    <small>
                      {count} of {analytics.totalSubmitted} applications
                    </small>
                  </div>
                ))}
              </div>
            </section>

            <section className="trackly-analytics">
              <h2>Interview outcomes by job category</h2>
              <p className="trackly-muted">
                Existing observed and Bayesian-adjusted interview rates.
                OA and offer comparisons will be added in the next phase.
              </p>

              {analytics.categories.length === 0 ? (
                <p className="trackly-muted">
                  Add applications to see category comparisons.
                </p>
              ) : (
                <div style={{ display: "grid", gap: 24, marginTop: 20 }}>
                  {analytics.categories.map((category) => (
                    <div key={category.key}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 12,
                          flexWrap: "wrap",
                        }}
                      >
                        <strong>{category.category}</strong>
                        <span className="trackly-muted">
                          {category.interviewCount} of{" "}
                          {category.applicationCount} applications
                        </span>
                      </div>

                      {[
                        ["Observed", category.interviewRate, "#64748b"],
                        [
                          "Adjusted",
                          category.adjustedInterviewRate,
                          "#6366f1",
                        ],
                      ].map(([label, value, color]) => (
                        <div
                          key={String(label)}
                          style={{
                            display: "grid",
                            gridTemplateColumns:
                              "85px minmax(0, 1fr) 55px",
                            alignItems: "center",
                            gap: 12,
                            marginTop: 10,
                          }}
                        >
                          <small>{label}</small>
                          <div
                            style={{
                              height: 12,
                              background: "#e5e7eb",
                              borderRadius: 6,
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                width: `${
                                  Math.max(0, Math.min(1, Number(value))) * 100
                                }%`,
                                height: "100%",
                                background: String(color),
                              }}
                            />
                          </div>
                          <small>
                            {(Number(value) * 100).toFixed(1)}%
                          </small>
                        </div>
                      ))}

                      <p className="trackly-muted">
                        {category.applicationCount < 5
                          ? "Very limited data — interpret cautiously."
                          : category.applicationCount < 15
                            ? "Limited data — estimates may change."
                            : "More observations available."}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="trackly-analytics">
              <h2>What your results suggest</h2>

              {analytics.insights.length > 0 ? (
                <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
                  {analytics.insights.map((insight, index) => (
                    <p
                      key={index}
                      style={{
                        margin: 0,
                        padding: "12px 16px",
                        background: "rgba(99,102,241,0.06)",
                        borderRadius: 8,
                      }}
                    >
                      {insight}
                    </p>
                  ))}
                </div>
              ) : (
                <p className="trackly-muted">
                  Personalized insights will appear as you record
                  more applications.
                </p>
              )}
            </section>

            <section className="trackly-analytics">
              <details>
                <summary style={{ cursor: "pointer", fontWeight: 600 }}>
                  How are adjusted estimates calculated?
                </summary>
                <p className="trackly-muted" style={{ marginTop: 16 }}>
                  {analytics.methodology.description}
                </p>
                <p className="trackly-muted">
                  Estimates describe recorded outcomes, not guaranteed
                  future probabilities. Pending applications can lower
                  observed rates.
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