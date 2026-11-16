import { Router } from "express";
import { prisma } from "../lib/prisma";
import { Prisma } from "../generated/prisma/client";
import { parseJobInput } from "../lib/jobInput";

const router = Router();

// Require login for all Jobs APIs
router.use((req, res, next) => {
    if (!req.session.userId) {
        res.status(401).json({ error: "Please log in first." });
        return;
    }

    next();
});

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
    const isValidId = Number.isInteger(id) && id > 0 && id <= 2_147_483_647;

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

// Delete only current user's job
router.delete("/:id", async (req, res) => {
    const id = Number(req.params.id);
    const isValidId = Number.isInteger(id) && id > 0 && id <= 2_147_483_647;

    if (!isValidId) {
        res.status(400).json({ error: "Invalid job ID." });
        return;
    }

    try {
        await prisma.jobRecord.delete({
            where: {
                id,
                userId: req.session.userId,
            },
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
