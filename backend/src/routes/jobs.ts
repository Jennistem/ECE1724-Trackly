import { Router, text } from "express";
import { CsvError } from "csv-parse";
import { prisma } from "../lib/prisma";
import { Prisma } from "../generated/prisma/client";
import { parseJobInput } from "../lib/jobInput";
import { CsvImportError } from "../lib/jobCsv";
import { importJobCsv } from "../lib/jobImports";

const router = Router();

router.post("/import", text({ type: "text/csv", limit: "1mb" }), async (req, res) => {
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
        const result = await importJobCsv(req.body);
        res.json(result);
    } catch (error) {
        if (error instanceof CsvImportError || error instanceof CsvError) {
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
});

router.get("/", async (_req, res) => {
    const jobs = await prisma.jobRecord.findMany({
        orderBy: { id: "asc" },
    });

    res.json(jobs);
});

router.get("/:id", async (req, res) => {
    const id = Number(req.params.id);
    const isValidId = Number.isInteger(id) && id > 0 && id <= 2_147_483_647;

    if (!isValidId) {
        res.status(400).json({ error: "Invalid job ID." });
        return;
    }

    const job = await prisma.jobRecord.findUnique({
        where: { id },
    });

    if (job === null) {
        res.status(404).json({ error: "Job not found." });
        return;
    }

    res.json(job);
});

router.post("/", async (req, res) => {
    const result = parseJobInput(req.body);

    if ("error" in result) {
        res.status(400).json({ error: result.error });
        return;
    }

    const job = await prisma.jobRecord.create({
        data: result.data,
    });

    res.status(201).json(job);
});

router.put("/:id", async (req, res) => {
    const id = Number(req.params.id);
    const isValidId = Number.isInteger(id) && id > 0 && id <= 2_147_483_647;

    if (!isValidId) {
        res.status(400).json({ error: "Invalid job ID." });
        return;
    }

    const result = parseJobInput(req.body);

    if ("error" in result) {
        res.status(400).json({ error: result.error });
        return;
    }

    try {
        const job = await prisma.jobRecord.update({
            where: { id },
            data: result.data,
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

router.delete("/:id", async (req, res) => {
    const id = Number(req.params.id);
    const isValidId = Number.isInteger(id) && id > 0 && id <= 2_147_483_647;

    if (!isValidId) {
        res.status(400).json({ error: "Invalid job ID." });
        return;
    }

    try {
        await prisma.jobRecord.delete({
            where: { id },
        });

        res.status(204).end();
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

export default router;