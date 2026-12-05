
import type { Prisma } from "../generated/prisma/client";
import { prisma } from "./prisma";
import { parseJobCsv, parseJobCsvRow, isDuplicateJob } from "./jobCsv";

export async function importJobCsv(content: string, userId: number) {
    const { headers, rows } = parseJobCsv(content);
    const validationResults = rows.map((row) => parseJobCsvRow(headers, row));

    // Use serializable isolation so concurrent imports cannot both accept the same job.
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
            // Report the data record number because a CSV record can span multiple lines.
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
