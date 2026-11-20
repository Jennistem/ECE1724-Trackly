
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { classifyJobTitle, getCareerTaxonomy, normalizeJobTitle, UNCLASSIFIED } from "../utils/jobClassifier";

const router = Router();
router.use((req, res, next) => {
  if (!req.session.userId) {
    res.status(401).json({
      error: "Authentication required.",
    });
    return;
  }

  next();
});

const DEFAULT_STAGES = [
  "Planned",
  "Applied",
  "Online Assessment",
  "Interview Invitation",
  "Interview",
  "Offer",
  "Rejected",
  "Ghosted",
];

function validId(value: string | undefined): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2147483647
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

const submittedApplicationFilter = {
  stage: { not: "Planned" },
};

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

// ========================================
// TWO-LEVEL CLASSIFICATION
// ========================================

const TAXONOMY = getCareerTaxonomy();
const ROLE_TO_FIELD = new Map<string, string>();
for (const [field, roles] of Object.entries(TAXONOMY)) {
  for (const role of roles) ROLE_TO_FIELD.set(role.toLowerCase(), field);
}

// Previous versions saved category names directly in JobRecord.category.
// Keep them readable as manual role overrides without migrating existing rows.
const LEGACY_ROLES: Record<string, string> = {
  da: "Data Analysis", "data analyst": "Data Analysis", "data analytics": "Data Analysis",
  ba: "Business Analysis", "business analyst": "Business Analysis", "business analytics": "Business Analysis",
  ds: "Data Science", "data scientist": "Data Science",
  "data engineer": "Data Engineering", "software engineer": "Software Engineering",
  "software developer": "Software Engineering", swe: "Software Engineering",
  "machine learning engineer": "Machine Learning & AI", "ml engineer": "Machine Learning & AI",
  "ai engineer": "Machine Learning & AI", "credit risk": "Credit Risk",
  "risk analyst": "Risk Management", "product manager": "Product Management",
  "accounting": "Accounting", "auditing": "Auditing", "finance": "Financial Analysis",
  "tech": "Software Engineering", "technology": "Software Engineering",
  "uncategorized": UNCLASSIFIED, "unclassified": UNCLASSIFIED,
};

type CategoryJob = {
  title: string;
  category: string | null;
  analyticsCategoryOverride: string | null;
};
type ResolvedCategory = {
  field: string;
  role: string;
  source: "manual" | "rule" | "unclassified";
  confidence: number;
  normalizedTitle: string;
};

function classifyImportedCategory(category: string | null) {
  const saved = category?.trim().toLowerCase();
  if (!saved) return null;

  const mapped = LEGACY_ROLES[saved] ?? saved;
  const field = ROLE_TO_FIELD.get(mapped.toLowerCase());

  if (!field) return null;

  const role = TAXONOMY[field].find(
    (candidate) => candidate.toLowerCase() === mapped.toLowerCase()
  )!;

  return { field, role };
}

function resolveCategory(job: CategoryJob): ResolvedCategory {
  const inferred = classifyJobTitle(job.title);
  const saved = job.analyticsCategoryOverride?.trim();

  if (!saved) {
    const imported =
      inferred.role === UNCLASSIFIED
        ? classifyImportedCategory(job.category)
        : null;

    if (imported) {
      return {
        field: imported.field,
        role: imported.role,
        source: "rule",
        confidence: 0.8,
        normalizedTitle: inferred.normalizedTitle,
      };
    }

    return {
      field: inferred.field,
      role: inferred.role,
      source: inferred.source,
      confidence: inferred.confidence,
      normalizedTitle: inferred.normalizedTitle,
    };
  }
  const role = LEGACY_ROLES[saved.toLowerCase()] ?? saved;
  if (role === UNCLASSIFIED || saved.toLowerCase() === "cross-functional / hybrid") {
    return {
      field: UNCLASSIFIED, role: UNCLASSIFIED,
      source: "manual", confidence: 1,
      normalizedTitle: inferred.normalizedTitle,
    };
  }
  const canonicalRole = Array.from(ROLE_TO_FIELD.keys()).find(
    (candidate) => candidate === role.toLowerCase()
  );
  if (canonicalRole) {
    const field = ROLE_TO_FIELD.get(canonicalRole)!;
    const exactRole = TAXONOMY[field].find((candidate) => candidate.toLowerCase() === canonicalRole)!;
    return { field, role: exactRole, source: "manual", confidence: 1, normalizedTitle: inferred.normalizedTitle };
  }
  // Unknown legacy manual labels must not be silently misclassified.
  return { field: UNCLASSIFIED, role: UNCLASSIFIED, source: "manual", confidence: 1, normalizedTitle: inferred.normalizedTitle };
}

function validRole(value: unknown): value is string {
  return typeof value === "string" && (
    value === UNCLASSIFIED || Array.from(ROLE_TO_FIELD.keys()).includes(value.toLowerCase())
  );
}

function canonicalRole(value: string): string {
  if (value === UNCLASSIFIED) return UNCLASSIFIED;
  const field = ROLE_TO_FIELD.get(value.toLowerCase())!;
  return TAXONOMY[field].find((role) => role.toLowerCase() === value.toLowerCase())!;
}

// ========================================
// ANALYTICS HELPERS
// ========================================

type AnalyticsJob = CategoryJob & {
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
    (stage) =>
      stage.trim().toLowerCase() === "online assessment"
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

function rate(successes: number, total: number): number {
  return total > 0 ? successes / total : 0;
}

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

// ========================================
// GET /api/progress
// ========================================

router.get("/", async (req, res) => {
  try {
    const jobs = await prisma.jobRecord.findMany({
      where: {
        AND: [
          submittedApplicationFilter,
          { userId: req.session.userId! },
        ],
      },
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

// ========================================
// GET /api/progress/analytics
// ========================================

router.get("/analytics", async (req, res) => {
  try {
    const jobs = await prisma.jobRecord.findMany({
      where: {
        AND: [
          submittedApplicationFilter,
          { userId: req.session.userId! },
        ],
      },
      include: {
        stageEvents: true,
      },
    });

    const total = jobs.length;

    const completedStages = new Set(["Offer", "Rejected", "Ghosted"]);

const activeApplications = jobs.filter(
  (job) => !completedStages.has(job.stage)
);

const now = Date.now();
const DAY_MS = 24 * 60 * 60 * 1000;

const staleAppliedCount = activeApplications.filter((job) => {
  if (job.stage !== "Applied") return false;

  const latestEvent = job.stageEvents.reduce<Date | null>(
    (latest, event) =>
      !latest || event.date > latest ? event.date : latest,
    null
  );

  if (!latestEvent) return false;

  return (now - latestEvent.getTime()) / DAY_MS > 30;
}).length;

const activeApplicationCount = activeApplications.length;

const staleAppliedShare =
  activeApplicationCount > 0
    ? staleAppliedCount / activeApplicationCount
    : 0;

    const reachedOA = jobs.filter(hasReachedOA).length;
    const reachedInterview =
      jobs.filter(hasReachedInterview).length;
    const reachedOffer =
      jobs.filter(hasReachedOffer).length;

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

    const baselines: Record<OutcomeKey, number> = {
      oa: (reachedOA + 1) / (total + 2),
      interview: (reachedInterview + 1) / (total + 2),
      offer: (reachedOffer + 1) / (total + 2),
    };

    // Resolve classification once per application. Existing saved overrides win.
    const classified = jobs.map((job) => ({ job, classification: resolveCategory(job) }));
    const jobCategories = classified
      .map(({ job, classification }) => ({
        id: job.id, company: job.company, title: job.title,
        category: classification.role === UNCLASSIFIED ? "Uncategorized" : classification.role,
        savedCategory: job.analyticsCategoryOverride,
        source: classification.source === "rule" ? "inferred" : classification.source === "unclassified" ? "uncategorized" : "manual",
        field: classification.field, role: classification.role,
        // Preview the rule-based result even when a manual override is saved.
        autoField: resolveCategory({
          ...job,
          analyticsCategoryOverride: null,
        }).field,
        autoRole: resolveCategory({
          ...job,
          analyticsCategoryOverride: null,
        }).role,
        confidence: classification.confidence,
        normalizedTitle: classification.normalizedTitle,
      }))
      .sort((a, b) => a.id - b.id);

    function makeStats(level: "field" | "role") {
      const groups = new Map<string, typeof jobs>();
      for (const { job, classification } of classified) {
        const label = classification[level];
        const group = groups.get(label) ?? [];
        group.push(job);
        groups.set(label, group);
      }
      return Array.from(groups, ([category, categoryJobs]) => {
        const applicationCount = categoryJobs.length;
        const oaCount = categoryJobs.filter(hasReachedOA).length;
        const interviewCount = categoryJobs.filter(hasReachedInterview).length;
        const offerCount = categoryJobs.filter(hasReachedOffer).length;
        const rejectionCount = categoryJobs.filter((job) => job.stage === "Rejected").length;
        const pendingCount = categoryJobs.filter((job) =>
          job.stage !== "Rejected" && !hasReachedInterview(job) && !hasReachedOffer(job)
        ).length;
        const field = level === "field" ? category : resolveCategory(categoryJobs[0]).field;
        return {
          key: category.toLowerCase(), category, field,
          applicationCount, oaCount, interviewCount, offerCount, rejectionCount, pendingCount,
          oaRate: rate(oaCount, applicationCount),
          interviewRate: rate(interviewCount, applicationCount),
          offerRate: rate(offerCount, applicationCount),
          adjustedOaRate: adjustedRate(oaCount, applicationCount, baselines.oa),
          adjustedInterviewRate: adjustedRate(interviewCount, applicationCount, baselines.interview),
          adjustedOfferRate: adjustedRate(offerCount, applicationCount, baselines.offer),
          evidenceLevel: evidenceLevel(applicationCount),
        };
      }).sort((a, b) => b.applicationCount - a.applicationCount || a.category.localeCompare(b.category));
    }

    const fieldStats = makeStats("field");
    const roleStats = makeStats("role");
    const leadingField = fieldStats.find((entry) => entry.category !== UNCLASSIFIED);
    const defaultCategoryLevel = leadingField && leadingField.applicationCount / Math.max(total, 1) >= 0.7
      ? "role" : "field";
    // Preserve the existing `categories` contract until AnalyticsPage is updated.
    const categoryStats = roleStats.map((entry) => ({
      ...entry,
      category: entry.category === UNCLASSIFIED ? "Uncategorized" : entry.category,
    }));

    const titleGroups = new Map<string, typeof jobCategories>();
    for (const entry of jobCategories) {
      const group = titleGroups.get(entry.normalizedTitle) ?? [];
      group.push(entry);
      titleGroups.set(entry.normalizedTitle, group);
    }
    const groupedTitles = Array.from(titleGroups, ([normalizedTitle, entries]) => ({
      normalizedTitle,
      exampleTitle: entries[0].title,
      count: entries.length,
      jobIds: entries.map((entry) => entry.id),
      field: entries.every((entry) => entry.field === entries[0].field) ? entries[0].field : null,
      role: entries.every((entry) => entry.role === entries[0].role) ? entries[0].role : null,
      hasManualOverrides: entries.some((entry) => entry.source === "manual"),
    })).sort((a, b) => b.count - a.count || a.exampleTitle.localeCompare(b.exampleTitle));

    // Keep recommendations separate from diagnostics and statistical caveats.
    const insights: string[] = [];
    const dataQualityNotes: string[] = [];
    const uncategorizedCount = classified.filter(
      ({ classification }) => classification.role === UNCLASSIFIED
    ).length;
    const offersWithoutInterview = jobs.filter(
      (job) => hasReachedOffer(job) && !hasReachedInterview(job)
    ).length;

    if (offersWithoutInterview > 0) {
      dataQualityNotes.push(
        `${offersWithoutInterview} offer${offersWithoutInterview === 1 ? "" : "s"} ` +
        `recorded without an interview milestone. These offers remain counted; ` +
        `missing history does not prove an interview was skipped.`
      );
    }
    if (uncategorizedCount > 0) {
      dataQualityNotes.push(
        `${uncategorizedCount} of ${total} submitted applications are Unclassified. ` +
        `They remain in overall statistics but are excluded from category comparisons. ` +
        `Use Manage categories to classify them.`
      );
    }
    if (total > 0 && total < 15) {
      dataQualityNotes.push(
        `Only ${total} submitted applications are recorded. Small samples make ` +
        `category comparisons unstable and adjusted estimates sensitive to the shared baseline.`
      );
    }

    if (total === 0) {
      insights.push("Add submitted applications to start identifying recruitment patterns.");
    } else {
      // These are descriptive patterns, not predictions or causal claims.
      if (total >= 5) {
        const waiting = jobs.filter((job) =>
          job.stage !== "Rejected" && !hasReachedOA(job) &&
          !hasReachedInterview(job) && !hasReachedOffer(job)
        ).length;
        if (waiting / total >= 0.6) {
          insights.push(
            `${waiting} of ${total} applications have no recorded assessment, interview, ` +
            `offer, or rejection. Review their current statuses and consider follow-ups ` +
            `where appropriate; some may simply still be in progress.`
          );
        }
      }

      // Use distinct, classified roles to avoid broad-field/role duplication.
      const comparable = roleStats.filter((entry) =>
        entry.category !== UNCLASSIFIED && entry.applicationCount >= 5
      );
      if (comparable.length >= 2) {
        const outcomes = [
          { label: "online assessment", count: "oaCount" as const, adjusted: "adjustedOaRate" as const },
          { label: "interview", count: "interviewCount" as const, adjusted: "adjustedInterviewRate" as const },
          { label: "offer", count: "offerCount" as const, adjusted: "adjustedOfferRate" as const },
        ];
        for (const outcome of outcomes) {
          const ranked = [...comparable].sort((x, y) => y[outcome.adjusted] - x[outcome.adjusted]);
          const first = ranked[0];
          const second = ranked[1];
          const gap = first[outcome.adjusted] - second[outcome.adjusted];
          if (first[outcome.count] >= 3 && gap >= 0.10) {
            insights.push(
              `${first.category} has the highest adjusted ${outcome.label} rate among ` +
              `roles with at least five applications (${first[outcome.count]} of ` +
              `${first.applicationCount} recorded milestones). Its adjusted rate is ` +
              `${Math.round(gap * 100)} percentage points above the next role, ` +
              `${second.category}. This is a pattern worth monitoring, not evidence ` +
              `that one role offers better future prospects.`
            );
            break; // Prioritize one interpretable comparison rather than repetitive rankings.
          }
        }
      }

      if (insights.length === 0) {
        insights.push(
          "There is not yet a clear, actionable pattern in your recorded outcomes. " +
          "Keep stage histories up to date and revisit this section as more applications progress."
        );
      }
    }

    res.json({
      totalSubmitted: total,
      activeApplicationCount,
      staleAppliedCount,
      staleAppliedShare,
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
      fieldCategories: fieldStats,
      roleCategories: roleStats,
      defaultCategoryLevel,
      taxonomy: TAXONOMY,
      groupedTitles,
      jobCategories,
      categoryOptions: ["Uncategorized", ...Object.values(TAXONOMY).flat()],
      insights,
      dataQualityNotes,
      classificationCoverage: { classified: total - uncategorizedCount, unclassified: uncategorizedCount, total },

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
          "Saved manual role overrides take precedence over rule-based title classification. " +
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

// ========================================
// PATCH /api/progress/category-by-title
// Bulk-update all submitted and planned jobs with the same normalized title.
// Body: { title: string, role: string | null }
// null resets matching jobs to automatic classification.
// ========================================
// Reset saved category overrides for the authenticated user's jobs only.
router.patch("/categories/reset-auto", async (req, res) => {
  try {
    const result = await prisma.jobRecord.updateMany({
      where: {
        userId: req.session.userId!,
        stage: { not: "Planned" },
        analyticsCategoryOverride: { not: null },
      },
      data: {
        analyticsCategoryOverride: null,
      },
    });
    res.json({ updatedCount: result.count });
  } catch (error) {
    console.error("Reset all categories failed:", error);
    res.status(500).json({ error: "Failed to reset categories." });
  }
});

router.patch("/category-by-title", async (req, res) => {
  const { title, role } = req.body ?? {};
  if (typeof title !== "string" || !normalizeJobTitle(title)) {
    res.status(400).json({ error: "A valid title is required." });
    return;
  }
  const requestedRole = role === "Uncategorized" ? UNCLASSIFIED : role;
  if (requestedRole !== null && !validRole(requestedRole)) {
    res.status(400).json({ error: "Role must be a taxonomy role, Unclassified, or null." });
    return;
  }
  try {
    const normalizedTitle = normalizeJobTitle(title);
    const candidates = await prisma.jobRecord.findMany({ where: { userId: req.session.userId! }, select: { id: true, title: true } });
    const ids = candidates.filter((job) => normalizeJobTitle(job.title) === normalizedTitle).map((job) => job.id);
    if (ids.length === 0) {
      res.status(404).json({ error: "No matching job titles found." });
      return;
    }
    const result = await prisma.jobRecord.updateMany({
      where: { userId: req.session.userId!, id: { in: ids } },
      data: {
        analyticsCategoryOverride:
          requestedRole === null ? null : canonicalRole(requestedRole),
      },
    });
    res.json({ updatedCount: result.count, normalizedTitle, role: requestedRole });
  } catch (error) {
    console.error("Bulk category update failed:", error);
    res.status(500).json({ error: "Failed to update matching titles." });
  }
});

// ========================================
// PATCH /api/progress/:id/category
// Backward-compatible single-application override.
// Body: { category: "Data Analysis" } or { category: null }
// ========================================
router.patch("/:id/category", async (req, res) => {
  const id = validId(req.params.id);
  if (id === null) {
    res.status(400).json({ error: "Invalid job ID." });
    return;
  }
  const raw = req.body?.category;
  const category = raw === "Uncategorized" ? UNCLASSIFIED : raw;
  if (category !== null && !validRole(category)) {
    res.status(400).json({ error: "Category must be a supported role, Unclassified, or null." });
    return;
  }
  try {
    const existing = await prisma.jobRecord.findFirst({ where: { id, userId: req.session.userId! } });
    if (!existing) {
      res.status(404).json({ error: "Job not found." });
      return;
    }
    const updated = await prisma.jobRecord.update({
      where: { id, userId: req.session.userId! },
      data: {
        analyticsCategoryOverride:
          category === null ? null : canonicalRole(category),
      },
    });
    const classification = resolveCategory(updated);
    res.json({
      id: updated.id, company: updated.company, title: updated.title,
      category: classification.role === UNCLASSIFIED ? "Uncategorized" : classification.role,
      savedCategory: updated.analyticsCategoryOverride,
      source: classification.source === "rule" ? "inferred" : classification.source === "unclassified" ? "uncategorized" : "manual",
      field: classification.field, role: classification.role,
    });
  } catch (error) {
    console.error("Category update failed:", error);
    res.status(500).json({ error: "Failed to update category." });
  }
});

// ========================================
// GET /api/progress/:id/available-stages
// ========================================

router.get("/:id/available-stages", async (req, res) => {
  const id = validId(req.params.id);

  if (id === null) {
    res.status(400).json({
      error: "Invalid job ID.",
    });
    return;
  }

  try {
    const job = await prisma.jobRecord.findFirst({
      where: {
        id,
        userId: req.session.userId!,
      },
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

// ========================================
// GET /api/progress/:id
// ========================================

router.get("/:id", async (req, res) => {
  const id = validId(req.params.id);

  if (id === null) {
    res.status(400).json({
      error: "Invalid job ID.",
    });
    return;
  }

  try {
    const job = await prisma.jobRecord.findFirst({
      where: {
        id,
        userId: req.session.userId!,
      },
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

// ========================================
// PATCH /api/progress/:id/stage
// ========================================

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
      error:
        "Date must be valid YYYY-MM-DD and cannot be in the future.",
    });
    return;
  }

  const stageName = stage.trim();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const job = await tx.jobRecord.findFirst({
        where: {
          id,
          userId: req.session.userId!,
        },
      });

      if (!job) {
        return {
          error: "Job not found.",
        } as const;
      }

      const latestEvent = await tx.stageEvent.findFirst({
        where: { jobId: id },
        orderBy: [
          { date: "desc" },
          { id: "desc" },
        ],
      });

      const duplicateEvent = await tx.stageEvent.findFirst({
        where: {
          jobId: id,
          stage: stageName,
          date: effectiveDate,
        },
      });
      
      if (duplicateEvent) {
        return {
          error: "This stage is already recorded on this date.",
        } as const;
      }

      const isHistorical =
        latestEvent !== null &&
        effectiveDate.getTime() <
          latestEvent.date.getTime();
      
      if (stageName === "Planned" && isHistorical) {
        return {
          error: "Returning to Planned requires an effective date on or after the latest timeline event.",
        } as const;
      }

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

// ========================================
// POST /api/progress/:id/events
// Record a timeline milestone without changing the current application stage.
// ========================================
router.post("/:id/events", async (req, res) => {
  const id = validId(req.params.id);
  if (id === null) {
    res.status(400).json({ error: "Invalid job ID." });
    return;
  }
  const stage = typeof req.body?.stage === "string" ? req.body.stage.trim() : "";
  const date = validDate(req.body?.date);
  if (!stage || !date) {
    res.status(400).json({ error: "A valid stage and date are required." });
    return;
  }
  try {
    const result = await prisma.$transaction(async (tx) => {
      const job = await tx.jobRecord.findFirst({ where: { id, userId: req.session.userId! } });
      if (!job) return { error: "Job not found." } as const;
      const customStage = await tx.stageDefinition.findFirst({ where: { jobId: id, name: stage } });
      const previouslyRecorded = await tx.stageEvent.findFirst({ where: { jobId: id, stage } });
      if (!DEFAULT_STAGES.includes(stage) && !customStage && !previouslyRecorded && job.stage !== stage) {
        return { error: "Stage is not defined for this job." } as const;
      }

      const duplicateEvent = await tx.stageEvent.findFirst({
        where: {
          jobId: id,
          stage,
          date,
        },
      });
      
      if (duplicateEvent) {
        return {
          error: "This stage is already recorded on this date.",
        } as const;
      }
      
await tx.stageEvent.create({
  data: { jobId: id, stage, date },
});

const latestEvent = await tx.stageEvent.findFirst({
  where: { jobId: id },
  orderBy: [
    { date: "desc" },
    { id: "desc" },
  ],
});



const updated = await tx.jobRecord.update({
  where: { id },
  data: {
    stage: latestEvent?.stage ?? "Planned",
  },
  include: jobDetailsInclude,
});
      return { job: updated } as const;
    });
    if ("error" in result) {
      res.status(result.error === "Job not found." ? 404 : 400).json({ error: result.error });
      return;
    }
    res.status(201).json(result.job);
  } catch (error) {
    console.error("Timeline event creation failed:", error);
    res.status(500).json({ error: "Failed to add timeline event." });
  }
});

// ========================================
// POST /api/progress/:id/stages
// ========================================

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
    const job = await prisma.jobRecord.findFirst({
      where: {
        id,
        userId: req.session.userId!,
      },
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

// ========================================
// PATCH /api/progress/:id/notes
// ========================================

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
    const existing = await prisma.jobRecord.findFirst({
      where: {
        id,
        userId: req.session.userId!,
      },
    });

    if (!existing) {
      res.status(404).json({
        error: "Job not found.",
      });
      return;
    }

    const updated = await prisma.jobRecord.update({
      where: {
        id,
        userId: req.session.userId!,
      },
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

// ========================================
// PATCH /api/progress/:id/events/:eventId
// ========================================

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
        error:
          "Date must be valid YYYY-MM-DD and cannot be in the future.",
      });
      return;
    }

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const job = await tx.jobRecord.findFirst({
            where: {
              id,
              userId: req.session.userId!,
            },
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

          const previousLatest = await tx.stageEvent.findFirst({
            where: { jobId: id }, orderBy: [{ date: "desc" }, { id: "desc" }],
          });
          const updated = await tx.stageEvent.update({
            where: { id: eventId },
            data: { date },
          });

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

          if (previousLatest?.id === eventId && previousLatest.stage === job.stage && job.stage !== currentStage) {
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

// ========================================
// DELETE /api/progress/:id/events/:eventId
// ========================================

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
          const job = await tx.jobRecord.findFirst({
            where: {
              id,
              userId: req.session.userId!,
            },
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

          await tx.stageEvent.delete({
            where: { id: eventId },
          });

          if (deletingLatest && latestEvent?.stage === job.stage) {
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
                stage:
                  previousEvent?.stage ?? "Planned",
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
