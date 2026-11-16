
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

 type AnalyticsJob = {
  category: string | null;
  stage: string;
  stageEvents: { stage: string }[];
};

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
    (stage) => stage.toLowerCase() === "online assessment"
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
    (stage) => stage.toLowerCase() === "offer"
  );
}

function getAnalyticsGroup(job: AnalyticsJob): string {
  return job.category?.trim() || "Uncategorized";
}

function rate(successes: number, total: number): number {
  return total > 0 ? successes / total : 0;
}

// Empirical-Bayes-style smoothing:
// use the overall interview rate as a shared baseline,
// with light smoothing to avoid extreme 0%/100% priors.
//
// Prior strength = 8 equivalent observations.
// This is a practical heuristic, not a fully fitted
// hierarchical Bayesian model.
function adjustedInterviewRate(
  successes: number,
  total: number,
  baseline: number
): number {
  const priorStrength = 8;

  return (
    (successes + priorStrength * baseline) /
    (total + priorStrength)
  );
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

    // Preserve existing frontend response fields.
    const awaitingResponse = count("Applied");
    const onlineAssessment = count("Online Assessment");
    const interviewing = jobs.filter((job) =>
      job.stage.toLowerCase().includes("interview")
    ).length;
    const offers = count("Offer");

    // The overall baseline is deliberately smoothed.
    // With no applications, it is not interpreted as
    // evidence of a 50% interview probability.
    const baseline =
      (reachedInterview + 1) / (total + 2);

    // Group by existing category labels.
    // Case and surrounding whitespace are normalized,
    // but different role names are not merged yet.
    const groupedJobs = new Map<
      string,
      typeof jobs
    >();

    for (const job of jobs) {
      const name = getAnalyticsGroup(job);
      const key = name.toLocaleLowerCase("en");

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

      const pendingCount = categoryJobs.filter(
        (job) =>
          job.stage !== "Rejected" &&
          !hasReachedInterview(job) &&
          !hasReachedOffer(job)
      ).length;

      return {
        key,
        category: getAnalyticsGroup(categoryJobs[0]),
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
        adjustedInterviewRate: adjustedInterviewRate(
          interviewCount,
          applicationCount,
          baseline
        ),
        evidenceLevel:
          applicationCount < 5
            ? "very_limited"
            : applicationCount < 15
              ? "limited"
              : "developing",
      };
    });

    // Show the largest categories first.
    // The frontend can later display only the top five.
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
        `${reachedInterview} ${reachedInterview === 1 ? "has" : "have"} reached an interview stage.`
      );

      if (total < 10) {
        insights.push(
          "Your application history is still small. Keep tracking outcomes before drawing strong conclusions."
        );
      }

      const comparable = categoryStats.filter(
        (category) =>
          category.category !== "Uncategorized" &&
          category.applicationCount >= 5
      );

      if (comparable.length >= 2) {
        const ranked = [...comparable].sort(
          (a, b) =>
            b.adjustedInterviewRate -
            a.adjustedInterviewRate
        );

        const strongest = ranked[0];
        const runnerUp = ranked[1];

        if (
          strongest.adjustedInterviewRate >
          runnerUp.adjustedInterviewRate + 0.05
        ) {
          insights.push(
            `${strongest.category} currently has the highest adjusted interview estimate among your categories with at least five applications. ` +
            `It has ${strongest.interviewCount} interview invitations from ${strongest.applicationCount} applications. ` +
            "This is a promising pattern, not proof that this category guarantees better results."
          );
        } else {
          insights.push(
            "Your leading categories have similar adjusted interview estimates. " +
            "There isn't a clear reason to prioritize one based on interview outcomes alone."
          );
        }
      } else if (categoryStats.length >= 2) {
        insights.push(
          "You have applications across several categories, but there isn't enough data yet for a meaningful comparison. " +
          "Keep recording outcomes as employers respond."
        );
      }

      const largest = categoryStats[0];

      if (
        largest &&
        largest.applicationCount >= 5 &&
        largest.pendingCount / largest.applicationCount >= 0.6
      ) {
        insights.push(
          `Many ${largest.category} applications have not yet reached an interview or offer, or a recorded rejection. ` +
          "Some may still be in progress, so avoid interpreting the current response rate as a final result."
        );
      }

      const tinyExtreme = categoryStats.find(
        (category) =>
          category.applicationCount <= 3 &&
          category.interviewRate === 1
      );

      if (tinyExtreme) {
        insights.push(
          `${tinyExtreme.category} has a 100% observed interview rate, but that's based on only ${tinyExtreme.applicationCount} application${tinyExtreme.applicationCount === 1 ? "" : "s"}. ` +
          "The adjusted estimate is more cautious because the sample is very small."
        );
      }
    }

    res.json({
      // Existing fields — unchanged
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

      // New overall outcome fields
      reachedOA,
      reachedInterview,
      reachedOffer,
      offerRate: rate(reachedOffer, total),
      rejectionRate: rate(rejected, total),

      // New category analysis
      categories: categoryStats,
      insights,

      // Explain the estimation method to the frontend
      methodology: {
        name: "Bayesian-adjusted interview estimate",
        priorStrength: 8,
        baselineInterviewRate: baseline,
        description:
          "Adjusted estimates combine each category's observed interview rate with a smoothed overall baseline. " +
          "Categories with fewer applications receive more adjustment. " +
          "These estimates are descriptive and should not be interpreted as guaranteed future outcomes.",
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
