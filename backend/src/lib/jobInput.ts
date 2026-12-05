import type { Prisma } from "../generated/prisma/client";

type JobInputResult = { data: Prisma.JobRecordCreateInput } | { error: string };

const optionalTextFields = [
    "location",
    "industry",
    "category",
    "salary",
    "applicationUrl",
    "description",
] as const;

export function parseJobInput(input: unknown): JobInputResult {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
        return { error: "Expected a job object." };
    }

    const body = input as Record<string, unknown>;
    const { company, title, deadline } = body;

    if (
        typeof company !== "string" || company.trim() === "" ||
        typeof title !== "string" || title.trim() === ""
    ) {
        return { error: "Company and title are required." };
    }

    const data: Prisma.JobRecordCreateInput = {
        company: company.trim(),
        title: title.trim(),
    };

    for (const field of optionalTextFields) {
        const value = body[field];
        // Omitted fields keep their values on update. A blank string or null clears the field.
        if (value === undefined) continue;

        if (value !== null && typeof value !== "string") {
            return { error: `${field} must be text or null.` };
        }

        data[field] = value?.trim() || null;
    }

    if (data.applicationUrl) {
        const url = URL.parse(data.applicationUrl);

        if (!url || (url.protocol !== "http:" && url.protocol !== "https:")) {
            return { error: "Application URL must be an HTTP or HTTPS URL." };
        }
    }

    if (deadline !== undefined) {
        if (deadline === null || (typeof deadline === "string" && deadline.trim() === "")) {
            data.deadline = null;
        } else {
            if (typeof deadline !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(deadline) || deadline.startsWith("0000")) {
                return { error: "Deadline must be a valid date in YYYY-MM-DD format." };
            }

            const date = new Date(`${deadline}T00:00:00.000Z`);
            // Compare the parsed date with the input to catch dates JavaScript normalizes, such as February 30.
            if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== deadline) {
                return { error: "Deadline must be a valid date in YYYY-MM-DD format." };
            }

            data.deadline = date;
        }
    }

    return { data };
}