import { Router } from "express";
import { prisma } from "../lib/prisma";
import { Prisma } from "../generated/prisma/client";
import { parseJobInput } from "../lib/jobInput";

const router = Router();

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