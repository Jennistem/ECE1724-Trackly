import { parse } from "csv-parse/sync";
import { parseJobInput } from "./jobInput";
export class CsvImportError extends Error {}

export const JOB_CSV_HEADERS = [
    "Company",
    "Position",
    "Location",
    "Industry",
    "Category",
    "Salary",
    "Deadline",
    "Application URL",
    "Description",
];

export function parseJobCsv(content: string) {
    const records = parse(content, {
        bom: true,
        skip_empty_lines: true,
        trim: true,
        // Report column-count errors per row so valid rows can still be imported.
        relax_column_count: true,
    });

    if (records.length === 0) {
        throw new CsvImportError("The CSV file is empty.");
    }

    const [headers, ...rows] = records;

    const validHeaders =
        headers.length === JOB_CSV_HEADERS.length &&
        JOB_CSV_HEADERS.every((header) => headers.includes(header));

    if (!validHeaders) {
        throw new CsvImportError(
            `CSV headers must be: ${JOB_CSV_HEADERS.join(", ")}.`
        );
    }

    if (rows.length === 0) {
        throw new CsvImportError("The CSV file contains no job records.");
    }

    return { headers, rows };
}

export function parseJobCsvRow(headers: string[], row: string[]) {
    if (row.length !== headers.length) {
        return {
            error: `Expected ${headers.length} columns, but found ${row.length}.`,
        };
    }
    // Map fields by header name so users can reorder the CSV columns.
    const record = Object.fromEntries(
        headers.map((header, index) => [header, row[index]])
    );

    return parseJobInput({
        company: record["Company"],
        title: record["Position"],
        location: record["Location"],
        industry: record["Industry"],
        category: record["Category"],
        salary: record["Salary"],
        deadline: record["Deadline"],
        applicationUrl: record["Application URL"],
        description: record["Description"],
    });
}

type JobIdentity = {
    company: string;
    title: string;
    location?: string | null;
    applicationUrl?: string | null;
};

export function isDuplicateJob(job: JobIdentity, existingJob: JobIdentity) {
    const jobUrl = job.applicationUrl?.trim();
    const existingUrl = existingJob.applicationUrl?.trim();
    // Different postings can share a company, title, and location, so compare URLs when both are present.
    if (jobUrl && existingUrl) {
        return jobUrl === existingUrl;
    }

    const fields = ["company", "title", "location"] as const;

    return fields.every((field) => {
        const jobValue = (job[field] ?? "").trim().toLowerCase();
        const existingValue = (existingJob[field] ?? "").trim().toLowerCase();

        return jobValue === existingValue;
    });
}