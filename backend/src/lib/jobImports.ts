
import type { Prisma } from "../generated/prisma/client";
import { prisma } from "./prisma";
import { parseJobCsv, parseJobCsvRow, isDuplicateJob } from "./jobCsv";
import { getCareerTaxonomy } from "../utils/jobClassifier";

// CSV categories are external labels, not trusted manual role overrides.
// Preserve recognized roles; use title-based classification for everything else.
const taxonomy = getCareerTaxonomy();
const canonicalRoles = new Map(
    Object.values(taxonomy).flat().map((role) => [role.toLowerCase(), role] as const)
);
const legacyRoles: Record<string, string> = {
    da: "Data Analysis",
    "data analyst": "Data Analysis",
    "data analytics": "Data Analysis",
    ba: "Business Analysis",
    "business analyst": "Business Analysis",
    "business analytics": "Business Analysis",
    ds: "Data Science",
    "data scientist": "Data Science",
    "data engineer": "Data Engineering",
    "software engineer": "Software Engineering",
    "software developer": "Software Engineering",
    swe: "Software Engineering",
    "machine learning engineer": "Machine Learning & AI",
    "ml engineer": "Machine Learning & AI",
    "ai engineer": "Machine Learning & AI",
    "credit risk": "Credit Risk",
    "risk analyst": "Risk Management",
    "product manager": "Product Management",
    accounting: "Accounting",
    auditing: "Auditing",
    finance: "Financial Analysis",
    tech: "Software Engineering",
    technology: "Software Engineering",
};

function normalizeImportedCategory(value: string | null | undefined): string | null {
    const label = value?.trim().toLowerCase();
    if (!label) return null;
    const role = legacyRoles[label] ?? label;
    return canonicalRoles.get(role.toLowerCase()) ?? null;
}


export async function importJobCsv(content: string, userId: number) {
    const { headers, rows } = parseJobCsv(content);
    const validationResults = rows.map((row) => parseJobCsvRow(headers, row));

    return prisma.$transaction(async (tx) => {
        const existingJobs = await tx.jobRecord.findMany({
            where: { userId },
            select: {
                company: true,
                title: true,
                location: true,
                applicationUrl: true,
            },
        });

        const jobsToCreate: Prisma.JobRecordCreateManyInput[] = [];
        const issues: { record: number; reason: string }[] = [];

        for (const [index, result] of validationResults.entries()) {
            const record = index + 1;

            if ("error" in result) {
                issues.push({ record, reason: result.error });
                continue;
            }

            const duplicateInDatabase = existingJobs.some((job) =>
                isDuplicateJob(result.data, job)
            );
            const duplicateInFile = jobsToCreate.some((job) =>
                isDuplicateJob(result.data, job)
            );

            if (duplicateInDatabase || duplicateInFile) {
                issues.push({
                    record,
                    reason: duplicateInDatabase
                        ? "This job already exists."
                        : "Duplicate job in this CSV file.",
                });
                continue;
            }

            jobsToCreate.push({
                ...result.data,
                category: normalizeImportedCategory(result.data.category),
                stage: "Planned",
                userId,
            });
        }

        if (jobsToCreate.length > 0) {
            await tx.jobRecord.createMany({ data: jobsToCreate });
        }

        return {
            total: rows.length,
            imported: jobsToCreate.length,
            skipped: issues.length,
            issues,
        };
    }, {
        isolationLevel: "Serializable",
    });
}
