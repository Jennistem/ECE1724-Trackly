import { Router, text } from "express";
import { CsvError } from "csv-parse";
import { prisma } from "../lib/prisma";
import { Prisma } from "../generated/prisma/client";
import { parseJobInput } from "../lib/jobInput";
import { CsvImportError } from "../lib/jobCsv";
import { importJobCsv } from "../lib/jobImports";

import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { r2, R2_BUCKET_NAME } from "../lib/r2";

const router = Router();

// Require login for all Jobs APIs
router.use((req, res, next) => {
    if (!req.session.userId) {
        res.status(401).json({ error: "Please log in first." });
        return;
    }

    next();
});

// Import CSV jobs for the current user
router.post(
    "/import",
    text({ type: "text/csv", limit: "1mb" }),
    async (req, res) => {
        if (!req.is("text/csv")) {
            res.status(415).json({
                error: "Send the CSV file with Content-Type: text/csv.",
            });
            return;
        }

        if (typeof req.body !== "string" || req.body.trim() === "") {
            res.status(400).json({ error: "The CSV file is empty." });
            return;
        }

        try {
            const result = await importJobCsv(
                req.body,
                req.session.userId!
            );

            res.json(result);
        } catch (error) {
            if (
                error instanceof CsvImportError ||
                error instanceof CsvError
            ) {
                res.status(400).json({ error: error.message });
                return;
            }

            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === "P2034"
            ) {
                res.status(409).json({
                    error: "Another import changed the data. Please retry this import.",
                });
                return;
            }

            console.error("CSV import failed:", error);
            res.status(500).json({
                error: "Could not import jobs. Please try again.",
            });
        }
    }
);

// Get current user's jobs
router.get("/", async (req, res) => {
    const jobs = await prisma.jobRecord.findMany({
        where: { userId: req.session.userId },
        orderBy: { id: "asc" },
    });

    res.json(jobs);
});

// Get one job belonging to current user
router.get("/:id", async (req, res) => {
    const id = Number(req.params.id);
    const isValidId =
        Number.isInteger(id) &&
        id > 0 &&
        id <= 2_147_483_647;

    if (!isValidId) {
        res.status(400).json({ error: "Invalid job ID." });
        return;
    }

    const job = await prisma.jobRecord.findFirst({
        where: {
            id,
            userId: req.session.userId,
        },
    });

    if (job === null) {
        res.status(404).json({ error: "Job not found." });
        return;
    }

    res.json(job);
});

// Create a job for current user
router.post("/", async (req, res) => {
    const result = parseJobInput(req.body);

    if ("error" in result) {
        res.status(400).json({ error: result.error });
        return;
    }

    const { user: _user, ...jobData } = result.data;

    const job = await prisma.jobRecord.create({
        data: {
            ...jobData,
            user: {
                connect: { id: req.session.userId! },
            },
        },
    });

    res.status(201).json(job);
});

// Update only current user's job
router.put("/:id", async (req, res) => {
    const id = Number(req.params.id);
    const isValidId =
        Number.isInteger(id) &&
        id > 0 &&
        id <= 2_147_483_647;

    if (!isValidId) {
        res.status(400).json({ error: "Invalid job ID." });
        return;
    }

    const result = parseJobInput(req.body);

    if ("error" in result) {
        res.status(400).json({ error: result.error });
        return;
    }

    const { user: _user, ...jobData } = result.data;

    try {
        const job = await prisma.jobRecord.update({
            where: {
                id,
                userId: req.session.userId,
            },
            data: jobData,
        });

        res.json(job);
    } catch (error) {
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2025"
        ) {
            res.status(404).json({ error: "Job not found." });
            return;
        }

        throw error;
    }
});

// Permanently delete a Planned job belonging to the current user.
// Permanently delete a Planned job belonging to the current user.
router.delete("/:id", async (req, res) => {
    const id = Number(req.params.id);
    const isValidId =
        Number.isInteger(id) &&
        id > 0 &&
        id <= 2_147_483_647;

    if (!isValidId) {
        res.status(400).json({ error: "Invalid job ID." });
        return;
    }

    const userId = req.session.userId!;

    try {
        const result = await prisma.$transaction(async (tx) => {
            const job = await tx.jobRecord.findUnique({
                where: { id, userId },
                select: {
                    stage: true,
                    attachments: {
                        select: { objectKey: true },
                    },
                },
            });

            if (!job) {
                return { status: "not-found" as const };
            }

            if (job.stage !== "Planned") {
                return { status: "not-planned" as const };
            }

            await tx.stageEvent.deleteMany({ where: { jobId: id } });
            await tx.stageDefinition.deleteMany({ where: { jobId: id } });

            // Attachment database records are deleted by cascade.
            await tx.jobRecord.delete({
                where: { id, userId, stage: "Planned" },
            });

            return {
                status: "deleted" as const,
                objectKeys: job.attachments.map((a) => a.objectKey),
            };
        }, { isolationLevel: "Serializable" });

        if (result.status === "not-found") {
            res.status(404).json({ error: "Job not found." });
            return;
        }

        if (result.status === "not-planned") {
            res.status(409).json({
                error: "Return this job to Planned before deleting it.",
            });
            return;
        }

        // The database transaction has committed.
        // R2 cleanup is best-effort because it cannot be rolled back.
        for (const objectKey of result.objectKeys) {
            try {
                await r2.send(
                    new DeleteObjectCommand({
                        Bucket: R2_BUCKET_NAME,
                        Key: objectKey,
                    })
                );
            } catch (cleanupError) {
                console.error("Failed to delete R2 attachment:", cleanupError);
            }
        }

        res.status(204).end();
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
            if (error.code === "P2025") {
                res.status(404).json({ error: "Job not found." });
                return;
            }

            if (error.code === "P2034" || error.code === "P2003") {
                res.status(409).json({
                    error: "Could not delete the job. Refresh the list and try again.",
                });
                return;
            }
        }

        console.error("Failed to delete job:", error);
        res.status(500).json({
            error: "Failed to delete job. Please try again.",
        });
    }
});

export default router;
