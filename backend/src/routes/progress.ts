
import { Router } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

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

function validId(value: string | undefined): number | null {
  const id = Number(value);

  return Number.isInteger(id) &&
    id > 0 &&
    id <= 2147483647
    ? id
    : null;
}

function validDate(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  const date = new Date(`${value}T00:00:00.000Z`);
  const today = new Date().toISOString().slice(0, 10);
if (value > today) return null;

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return null;
  }

  return date;
}

// Jobs with recorded application activity.
// A job remains visible if it moves back to Planned
// but still has historical events.
const submittedApplicationFilter = {
  OR: [
    { stage: { not: "Planned" } },
    { stageEvents: { some: {} } },
  ],
};

// Timeline events are displayed by effective date.
// Events on the same date are ordered by event ID.
const jobDetailsInclude = {
  stageEvents: {
    orderBy: [
      { date: "asc" as const },
      { id: "asc" as const },
    ],
  },
  stageDefinitions: {
    orderBy: { id: "asc" as const },
  },
};

// ----------------------------------------
// GET /api/progress
// List submitted applications
// ----------------------------------------

router.get("/", async (_req, res) => {
  try {
    const jobs = await prisma.jobRecord.findMany({
      where: submittedApplicationFilter,
      include: jobDetailsInclude,
      orderBy: { id: "asc" },
    });

    res.json(jobs);
  } catch (error) {
    console.error("Failed to load applications:", error);

    res.status(500).json({
      error: "Failed to load applications.",
    });
  }
});


 // ----------------------------------------
 // Analytics helpers
 // ----------------------------------------


// ----------------------------------------
// Analytics helpers
// ----------------------------------------

type AnalyticsJob = {
  category: string | null;
  stage: string;
  stageEvents: { stage: string }[];
};

type OutcomeKey = "oa" | "interview" | "offer";

function hasReachedStage(
  job: AnalyticsJob,
  matches: (stage: string) => boolean
): boolean {
  return (
    matches(job.stage) ||
    job.stageEvents.some((event) => matches(event.stage))
  );
}

function hasReachedOA(job: AnalyticsJob): boolean {
  return hasReachedStage(
    job,
    (stage) => stage.trim().toLowerCase() === "online assessment"
  );
}

function hasReachedInterview(job: AnalyticsJob): boolean {
  return hasReachedStage(
    job,
    (stage) => stage.toLowerCase().includes("interview")
  );
}

function hasReachedOffer(job: AnalyticsJob): boolean {
  return hasReachedStage(
    job,
    (stage) => stage.trim().toLowerCase() === "offer"
  );
}

function normalizeCategory(category: string | null): string {
  const raw = category?.trim().replace(/\s+/g, " ") || "";
  const key = raw.toLowerCase();

  if (!key) return "Uncategorized";

  const aliases: Record<string, string> = {
    "da": "Data Analyst",
    "data analyst": "Data Analyst",
    "data analytics": "Data Analyst",
    "data analysis": "Data Analyst",

    "ba": "Business Analyst",
    "business analyst": "Business Analyst",
    "business analytics": "Business Analyst",
    "business analysis": "Business Analyst",

    "ds": "Data Scientist",
    "data scientist": "Data Scientist",
    "data science": "Data Scientist",

    "risk analyst": "Risk Analyst",
    "risk analytics": "Risk Analyst",
    "credit risk": "Credit Risk",
    "credit risk analyst": "Credit Risk",

    "ml engineer": "Machine Learning Engineer",
    "machine learning engineer": "Machine Learning Engineer",

    "software engineer": "Software Engineer",
    "software developer": "Software Engineer",
    "swe": "Software Engineer",
  };

  return aliases[key] ?? raw;
}

function rate(successes: number, total: number): number {
  return total > 0 ? successes / total : 0;
}

// Heuristic empirical-Bayes-style smoothing.
// A category is pulled toward a shared overall baseline.
// This is not a fitted hierarchical Bayesian model.
const PRIOR_STRENGTH = 8;

function adjustedRate(
  successes: number,
  total: number,
  baseline: number
): number {
  return (
    (successes + PRIOR_STRENGTH * baseline) /
    (total + PRIOR_STRENGTH)
  );
}

function evidenceLevel(count: number): string {
  if (count < 5) return "very_limited";
  if (count < 15) return "limited";
  return "developing";
}

// ----------------------------------------
// GET /api/progress/analytics
// Overall outcomes + category comparisons
// ----------------------------------------

router.get("/analytics", async (_req, res) => {
  try {
    const jobs = await prisma.jobRecord.findMany({
      where: submittedApplicationFilter,
      include: {
        stageEvents: true,
      },
    });

    const total = jobs.length;

    const reachedOA = jobs.filter(hasReachedOA).length;
    const reachedInterview =
      jobs.filter(hasReachedInterview).length;
    const reachedOffer = jobs.filter(hasReachedOffer).length;

    const count = (stage: string) =>
      jobs.filter((job) => job.stage === stage).length;

    const rejected = count("Rejected");
    const awaitingResponse = count("Applied");
    const onlineAssessment = count("Online Assessment");
    const interviewing = jobs.filter((job) =>
      job.stage.toLowerCase().includes("interview")
    ).length;
    const offers = count("Offer");

    const overallCounts: Record<OutcomeKey, number> = {
      oa: reachedOA,
      interview: reachedInterview,
      offer: reachedOffer,
    };

    // Mild overall smoothing prevents a baseline of
    // exactly zero or one when data is very sparse.
    const baselines: Record<OutcomeKey, number> = {
      oa: (reachedOA + 1) / (total + 2),
      interview: (reachedInterview + 1) / (total + 2),
      offer: (reachedOffer + 1) / (total + 2),
    };

    const groupedJobs = new Map<string, typeof jobs>();

    for (const job of jobs) {
      const category = normalizeCategory(job.category);
      const key = category.toLowerCase();

      const existing = groupedJobs.get(key);

      if (existing) {
        existing.push(job);
      } else {
        groupedJobs.set(key, [job]);
      }
    }

    const categoryStats = Array.from(
      groupedJobs.entries()
    ).map(([key, categoryJobs]) => {
      const applicationCount = categoryJobs.length;

      const oaCount =
        categoryJobs.filter(hasReachedOA).length;
      const interviewCount =
        categoryJobs.filter(hasReachedInterview).length;
      const offerCount =
        categoryJobs.filter(hasReachedOffer).length;

      const rejectionCount = categoryJobs.filter(
        (job) => job.stage === "Rejected"
      ).length;

      // "Pending" here means no recorded interview,
      // offer, or current rejection. It does not prove
      // that the employer has not responded.
      const pendingCount = categoryJobs.filter(
        (job) =>
          job.stage !== "Rejected" &&
          !hasReachedInterview(job) &&
          !hasReachedOffer(job)
      ).length;

      return {
        key,
        category: normalizeCategory(categoryJobs[0].category),
        applicationCount,

        oaCount,
        interviewCount,
        offerCount,
        rejectionCount,
        pendingCount,

        oaRate: rate(oaCount, applicationCount),
        interviewRate: rate(
          interviewCount,
          applicationCount
        ),
        offerRate: rate(offerCount, applicationCount),

        adjustedOaRate: adjustedRate(
          oaCount,
          applicationCount,
          baselines.oa
        ),
        adjustedInterviewRate: adjustedRate(
          interviewCount,
          applicationCount,
          baselines.interview
        ),
        adjustedOfferRate: adjustedRate(
          offerCount,
          applicationCount,
          baselines.offer
        ),

        evidenceLevel: evidenceLevel(applicationCount),
      };
    });

    categoryStats.sort(
      (a, b) =>
        b.applicationCount - a.applicationCount ||
        a.category.localeCompare(b.category)
    );

    const insights: string[] = [];

    if (total === 0) {
      insights.push(
        "Start recording applications to discover patterns in your job search."
      );
    } else {
      insights.push(
        `You've tracked ${total} application${total === 1 ? "" : "s"} so far. ` +
        `${reachedOA} reached online assessment, ` +
        `${reachedInterview} reached an interview, and ` +
        `${reachedOffer} received an offer. ` +
        "These milestones may overlap."
      );

      if (total < 10) {
        insights.push(
          "Your application history is still small. Record more outcomes before drawing strong conclusions."
        );
      }

      const comparable = categoryStats.filter(
        (category) =>
          category.category !== "Uncategorized" &&
          category.applicationCount >= 5
      );

      if (comparable.length >= 2) {
        const outcomeConfigs = [
          {
            label: "online assessment",
            countKey: "oaCount" as const,
            rateKey: "adjustedOaRate" as const,
          },
          {
            label: "interview",
            countKey: "interviewCount" as const,
            rateKey: "adjustedInterviewRate" as const,
          },
          {
            label: "offer",
            countKey: "offerCount" as const,
            rateKey: "adjustedOfferRate" as const,
          },
        ];

        for (const config of outcomeConfigs) {
          const ranked = [...comparable].sort(
            (a, b) =>
              b[config.rateKey] - a[config.rateKey]
          );

          const strongest = ranked[0];
          const runnerUp = ranked[1];

          // Avoid category rankings when there are
          // too few recorded positive outcomes.
          const totalPositive = overallCounts[
            config.label === "online assessment"
              ? "oa"
              : config.label === "interview"
                ? "interview"
                : "offer"
          ];

          if (totalPositive < 3) {
            continue;
          }

          const gap =
            strongest[config.rateKey] -
            runnerUp[config.rateKey];

          if (gap > 0.05) {
            insights.push(
              `${strongest.category} currently has the highest adjusted ${config.label} estimate among categories with at least five applications. ` +
              `It has ${strongest[config.countKey]} recorded ${config.label} outcomes from ${strongest.applicationCount} applications. ` +
              "The difference is descriptive, not proof that this category will perform better in the future."
            );
          }
        }
      } else if (categoryStats.length >= 2) {
        insights.push(
          "You have applications across several categories, but there isn't enough data yet for a meaningful category comparison."
        );
      }

      const largest = categoryStats[0];

      if (
        largest &&
        largest.applicationCount >= 5 &&
        largest.pendingCount / largest.applicationCount >= 0.6
      ) {
        insights.push(
          `Many ${largest.category} applications have no recorded interview, offer, or current rejection. ` +
          "Some may still be in progress or have incomplete histories, so avoid treating these as final outcomes."
        );
      }

      const offersWithoutInterview = jobs.filter(
        (job) =>
          hasReachedOffer(job) &&
          !hasReachedInterview(job)
      ).length;

      if (offersWithoutInterview > 0) {
        insights.push(
          `${offersWithoutInterview} application${offersWithoutInterview === 1 ? "" : "s"} ` +
          `${offersWithoutInterview === 1 ? "has" : "have"} a recorded offer without a recorded interview. ` +
          "These offers are counted as successful offer outcomes; missing interview history is not treated as evidence that no interview occurred."
        );
      }

      if (total < 15) {
        insights.push(
          "Bayesian-adjusted rates are especially sensitive to the shared baseline when the dataset is small. Treat them as exploratory summaries."
        );
      }
    }

    res.json({
      // Preserve fields used by existing frontend pages.
      totalSubmitted: total,
      awaitingResponse,
      onlineAssessment,
      interviewing,
      offers,
      rejected,

      oaInvitationRate: rate(reachedOA, total),
      interviewInvitationRate: rate(
        reachedInterview,
        total
      ),

      reachedOA,
      reachedInterview,
      reachedOffer,
      offerRate: rate(reachedOffer, total),
      rejectionRate: rate(rejected, total),

      categories: categoryStats,
      insights,

      methodology: {
        name: "Empirical-Bayes-style adjusted outcome rates",
        priorStrength: PRIOR_STRENGTH,
        baselineOaRate: baselines.oa,
        baselineInterviewRate: baselines.interview,
        baselineOfferRate: baselines.offer,
        description:
          "For each outcome (online assessment, interview, and offer), the observed category rate is the number of applications with that recorded milestone divided by the number of tracked applications in that category. " +
          "The adjusted rate is (category successes + 8 × smoothed overall outcome rate) / (category applications + 8). " +
          "The overall rate uses (overall successes + 1) / (total applications + 2). " +
          "The prior strength of eight is a heuristic, not a statistically fitted parameter. " +
          "All tracked applications are included in the denominator, including applications that may still be pending. " +
          "Outcomes can overlap, and missing stage records do not establish that a stage was skipped. " +
          "These estimates describe recorded data rather than predict future success.",
      },
    });
  } catch (error) {
    console.error("Failed to load analytics:", error);

    res.status(500).json({
      error: "Failed to load analytics.",
    });
  }
});


// ----------------------------------------
// GET /api/progress/:id/available-stages
// Default stages + job-specific stages
// ----------------------------------------

router.get("/:id/available-stages", async (req, res) => {
  const id = validId(req.params.id);

  if (id === null) {
    res.status(400).json({
      error: "Invalid job ID.",
    });
    return;
  }

  try {
    const job = await prisma.jobRecord.findUnique({
      where: { id },
    });

    if (!job) {
      res.status(404).json({
        error: "Job not found.",
      });
      return;
    }

    const stages = await prisma.stageDefinition.findMany({
      where: {
        OR: [
          { jobId: null },
          { jobId: id },
        ],
      },
      orderBy: { id: "asc" },
    });

    res.json(stages);
  } catch (error) {
    console.error("Failed to load stages:", error);

    res.status(500).json({
      error: "Failed to load available stages.",
    });
  }
});

// ----------------------------------------
// GET /api/progress/:id
// Get one job with its complete timeline
// ----------------------------------------

router.get("/:id", async (req, res) => {
  const id = validId(req.params.id);

  if (id === null) {
    res.status(400).json({
      error: "Invalid job ID.",
    });
    return;
  }

  try {
    const job = await prisma.jobRecord.findUnique({
      where: { id },
      include: jobDetailsInclude,
    });

    if (!job) {
      res.status(404).json({
        error: "Job not found.",
      });
      return;
    }

    res.json(job);
  } catch (error) {
    console.error("Failed to load job details:", error);

    res.status(500).json({
      error: "Failed to load job details.",
    });
  }
});

// ----------------------------------------
// PATCH /api/progress/:id/stage
// Record a stage event.
//
// If its effective date is earlier than the
// latest existing event, it is historical:
// the current stage stays unchanged.
//
// Otherwise, update the current stage.
// ----------------------------------------

router.patch("/:id/stage", async (req, res) => {
  const id = validId(req.params.id);

  if (id === null) {
    res.status(400).json({
      error: "Invalid job ID.",
    });
    return;
  }

  const { stage, date } = req.body ?? {};

  if (typeof stage !== "string" || !stage.trim()) {
    res.status(400).json({
      error: "Stage is required.",
    });
    return;
  }

  const effectiveDate = validDate(date);

  if (!effectiveDate) {
    res.status(400).json({
      error: "Date must be valid YYYY-MM-DD and cannot be in the future.",
    });
    return;
  }

  const stageName = stage.trim();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const job = await tx.jobRecord.findUnique({
        where: { id },
      });

      if (!job) {
        return {
          error: "Job not found.",
        } as const;
      }

      // Find the chronologically latest existing event.
      // For equal dates, the highest ID is latest.
      const latestEvent = await tx.stageEvent.findFirst({
        where: { jobId: id },
        orderBy: [
          { date: "desc" },
          { id: "desc" },
        ],
      });

      const isHistorical =
        latestEvent !== null &&
        effectiveDate.getTime() <
          latestEvent.date.getTime();

      // Allow a historical event to use the same
      // stage as the current stage.
      // Only reject an unchanged current-stage update.
      if (job.stage === stageName && !isHistorical) {
        return {
          error: "Job is already at this stage.",
        } as const;
      }

      const customStage =
        await tx.stageDefinition.findFirst({
          where: {
            jobId: id,
            name: stageName,
          },
        });

      if (
        !DEFAULT_STAGES.includes(stageName) &&
        !customStage
      ) {
        return {
          error: "Stage is not defined for this job.",
        } as const;
      }

      // Always record the event.
      // Only change the current stage if the event
      // is not earlier than the existing timeline.
      const updated = await tx.jobRecord.update({
        where: { id },
        data: {
          ...(isHistorical
            ? {}
            : { stage: stageName }),
          stageEvents: {
            create: {
              stage: stageName,
              date: effectiveDate,
            },
          },
        },
        include: jobDetailsInclude,
      });

      return {
        job: updated,
      } as const;
    });

    if ("error" in result) {
      res
        .status(
          result.error === "Job not found."
            ? 404
            : 400
        )
        .json({
          error: result.error,
        });
      return;
    }

    res.json(result.job);
  } catch (error) {
    console.error("Stage update failed:", error);

    res.status(500).json({
      error: "Failed to update stage.",
    });
  }
});

// ----------------------------------------
// POST /api/progress/:id/stages
// Create a custom recruitment stage
// ----------------------------------------

router.post("/:id/stages", async (req, res) => {
  const id = validId(req.params.id);

  if (id === null) {
    res.status(400).json({
      error: "Invalid job ID.",
    });
    return;
  }

  const name = req.body?.name;

  if (typeof name !== "string" || !name.trim()) {
    res.status(400).json({
      error: "Stage name is required.",
    });
    return;
  }

  const stageName = name.trim();

  try {
    const job = await prisma.jobRecord.findUnique({
      where: { id },
    });

    if (!job) {
      res.status(404).json({
        error: "Job not found.",
      });
      return;
    }

    const existing =
      await prisma.stageDefinition.findFirst({
        where: {
          jobId: id,
          name: {
            equals: stageName,
            mode: "insensitive",
          },
        },
      });

    if (
      existing ||
      DEFAULT_STAGES.some(
        (stage) =>
          stage.toLowerCase() ===
          stageName.toLowerCase()
      )
    ) {
      res.status(409).json({
        error: "Stage already exists.",
      });
      return;
    }

    const customStage =
      await prisma.stageDefinition.create({
        data: {
          jobId: id,
          name: stageName,
        },
      });

    res.status(201).json(customStage);
  } catch (error) {
    console.error(
      "Custom stage creation failed:",
      error
    );

    res.status(500).json({
      error: "Failed to create custom stage.",
    });
  }
});

// ----------------------------------------
// PATCH /api/progress/:id/notes
// Save application notes
// ----------------------------------------

router.patch("/:id/notes", async (req, res) => {
  const id = validId(req.params.id);

  if (id === null) {
    res.status(400).json({
      error: "Invalid job ID.",
    });
    return;
  }

  const notes = req.body?.notes;

  if (typeof notes !== "string") {
    res.status(400).json({
      error: "Notes must be text.",
    });
    return;
  }

  try {
    const existing = await prisma.jobRecord.findUnique({
      where: { id },
    });

    if (!existing) {
      res.status(404).json({
        error: "Job not found.",
      });
      return;
    }

    const updated = await prisma.jobRecord.update({
      where: { id },
      data: { notes },
    });

    res.json(updated);
  } catch (error) {
    console.error("Notes update failed:", error);

    res.status(500).json({
      error: "Failed to save notes.",
    });
  }
});

// ----------------------------------------
// PATCH /api/progress/:id/events/:eventId
// Edit an existing timeline event's date.
//
// Recalculate the current stage from the
// chronologically latest event afterward.
// ----------------------------------------

router.patch(
  "/:id/events/:eventId",
  async (req, res) => {
    const id = validId(req.params.id);
    const eventId = validId(req.params.eventId);

    if (id === null || eventId === null) {
      res.status(400).json({
        error: "Invalid ID.",
      });
      return;
    }

    const date = validDate(req.body?.date);

    if (!date) {
      res.status(400).json({
        error: "Date must be valid YYYY-MM-DD and cannot be in the future.",
      });
      return;
    }

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const job = await tx.jobRecord.findUnique({
            where: { id },
          });

          if (!job) {
            return {
              error: "Job not found.",
            } as const;
          }

          const event = await tx.stageEvent.findFirst({
            where: {
              id: eventId,
              jobId: id,
            },
          });

          if (!event) {
            return {
              error: "History event not found.",
            } as const;
          }

          const updated = await tx.stageEvent.update({
            where: { id: eventId },
            data: { date },
          });

          // Re-evaluate the timeline after the date edit.
          const latestEvent =
            await tx.stageEvent.findFirst({
              where: { jobId: id },
              orderBy: [
                { date: "desc" },
                { id: "desc" },
              ],
            });

          const currentStage =
            latestEvent?.stage ?? "Planned";

          if (job.stage !== currentStage) {
            await tx.jobRecord.update({
              where: { id },
              data: {
                stage: currentStage,
              },
            });
          }

          return {
            event: updated,
          } as const;
        }
      );

      if ("error" in result) {
        res.status(404).json({
          error: result.error,
        });
        return;
      }

      // Preserve the existing response shape:
      // the frontend expects the edited event.
      res.json(result.event);
    } catch (error) {
      console.error(
        "Timeline date update failed:",
        error
      );

      res.status(500).json({
        error: "Failed to update timeline date.",
      });
    }
  }
);

// ----------------------------------------
// DELETE /api/progress/:id/events/:eventId
//
// Delete an incorrect timeline event.
//
// - The event must belong to this job.
// - If deleting the latest event by effective date,
//   restore the previous chronological stage.
// - If no events remain, restore Planned.
// - Deleting an older event leaves the current
//   stage unchanged.
// - The operation is atomic.
// ----------------------------------------

router.delete(
  "/:id/events/:eventId",
  async (req, res) => {
    const id = validId(req.params.id);
    const eventId = validId(req.params.eventId);

    if (id === null || eventId === null) {
      res.status(400).json({
        error: "Invalid ID.",
      });
      return;
    }

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const job = await tx.jobRecord.findUnique({
            where: { id },
          });

          if (!job) {
            return {
              error: "Job not found.",
            } as const;
          }

          const event = await tx.stageEvent.findFirst({
            where: {
              id: eventId,
              jobId: id,
            },
          });

          if (!event) {
            return {
              error: "History event not found.",
            } as const;
          }

          // Determine the latest event by effective date,
          // not by the order in which it was recorded.
          const latestEvent =
            await tx.stageEvent.findFirst({
              where: { jobId: id },
              orderBy: [
                { date: "desc" },
                { id: "desc" },
              ],
            });

          const deletingLatest =
            latestEvent?.id === eventId;

          // Remove only the selected event.
          await tx.stageEvent.delete({
            where: { id: eventId },
          });

          if (deletingLatest) {
            // Restore the chronologically latest
            // remaining event, or Planned if empty.
            const previousEvent =
              await tx.stageEvent.findFirst({
                where: { jobId: id },
                orderBy: [
                  { date: "desc" },
                  { id: "desc" },
                ],
              });

            await tx.jobRecord.update({
              where: { id },
              data: {
                stage: previousEvent?.stage ?? "Planned",
              },
            });
          }

          const updated =
            await tx.jobRecord.findUnique({
              where: { id },
              include: jobDetailsInclude,
            });

          return {
            job: updated,
            deletedEventId: eventId,
            restoredStage: deletingLatest,
          } as const;
        }
      );

      if ("error" in result) {
        res.status(404).json({
          error: result.error,
        });
        return;
      }

      res.json({
        message: "Timeline event deleted.",
        deletedEventId: result.deletedEventId,
        restoredStage: result.restoredStage,
        job: result.job,
      });
    } catch (error) {
      console.error(
        "Timeline event deletion failed:",
        error
      );

      res.status(500).json({
        error: "Failed to delete timeline event.",
      });
    }
  }
);

export default router;
