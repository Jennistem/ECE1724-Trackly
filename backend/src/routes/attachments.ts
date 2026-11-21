import { Router } from "express";
import multer from "multer";
import { randomUUID } from "node:crypto";
import {
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { prisma } from "../lib/prisma";
import { r2, R2_BUCKET_NAME } from "../lib/r2";

const router = Router();

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const allowedTypes = new Map([
  ["application/pdf", [".pdf"]],
  ["application/msword", [".doc"]],
  [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    [".docx"],
  ],
  ["text/plain", [".txt"]],
  ["image/png", [".png"]],
  ["image/jpeg", [".jpg", ".jpeg"]],
  [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    [".xlsx"],
  ],
  ["text/csv", [".csv"]],
  ["application/vnd.ms-excel", [".csv"]],
  [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    [".pptx"],
  ],
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
});

// Require login for all attachment APIs.
router.use((req, res, next) => {
  if (!req.session.userId) {
    res.status(401).json({ error: "Please log in first." });
    return;
  }

  next();
});

function validId(value: string | undefined): number | null {
  const id = Number(value);

  if (
    !value ||
    !/^\d+$/.test(value) ||
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    id > 2_147_483_647
  ) {
    return null;
  }

  return id;
}

// Check that this job belongs to the logged-in user.
async function ownsJob(jobId: number, userId: number) {
  const job = await prisma.jobRecord.findFirst({
    where: {
      id: jobId,
      userId,
    },
    select: { id: true },
  });

  return job !== null;
}

// List attachments for one job.
router.get("/jobs/:jobId", async (req, res) => {
  const jobId = validId(req.params.jobId);

  if (jobId === null) {
    res.status(400).json({ error: "Invalid job ID." });
    return;
  }

  if (!(await ownsJob(jobId, req.session.userId!))) {
    res.status(404).json({ error: "Job not found." });
    return;
  }

  const attachments = await prisma.attachment.findMany({
    where: { jobId },
    select: {
      id: true,
      jobId: true,
      filename: true,
      mimeType: true,
      size: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  res.json(attachments);
});

// Upload an attachment to one job.
router.post("/jobs/:jobId", async (req, res) => {
  const jobId = validId(req.params.jobId);

  if (jobId === null) {
    res.status(400).json({ error: "Invalid job ID." });
    return;
  }

  if (!(await ownsJob(jobId, req.session.userId!))) {
    res.status(404).json({ error: "Job not found." });
    return;
  }

  const userId = req.session.userId!;

  upload.single("file")(req, res, async (error) => {
    if (error) {
      if (error instanceof multer.MulterError) {
        res.status(400).json({
          error:
            error.code === "LIMIT_FILE_SIZE"
              ? "File must be 5 MB or smaller."
              : "Invalid file upload.",
        });
        return;
      }

      res.status(400).json({ error: "Upload failed." });
      return;
    }

    const file = req.file;

    if (!file) {
      res.status(400).json({ error: "Please select a file." });
      return;
    }

    const extension = file.originalname
      .toLowerCase()
      .match(/\.[^.]+$/)?.[0];

    if (
      !extension ||
      !allowedTypes.get(file.mimetype)?.includes(extension)
    ) {
      res.status(400).json({
        error: "Unsupported file type.",
      });
      return;
    }

    // Generate a unique storage key.
    const objectKey =
      `attachments/${userId}/${jobId}/${randomUUID()}${extension}`;

    let uploadedToR2 = false;

    try {
      // Upload the file to Cloudflare R2.
      await r2.send(
        new PutObjectCommand({
          Bucket: R2_BUCKET_NAME,
          Key: objectKey,
          Body: file.buffer,
          ContentType: file.mimetype,
        })
      );

      uploadedToR2 = true;

      // Save file information in PostgreSQL.
      const attachment = await prisma.attachment.create({
        data: {
          jobId,
          filename: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
          objectKey,
        },
        select: {
          id: true,
          jobId: true,
          filename: true,
          mimeType: true,
          size: true,
          createdAt: true,
        },
      });

      uploadedToR2 = false;

      res.status(201).json(attachment);
    } catch (error) {
      console.error("Failed to save attachment:", error);

      // Remove the uploaded file if the database operation fails.
      if (uploadedToR2) {
        try {
          await r2.send(
            new DeleteObjectCommand({
              Bucket: R2_BUCKET_NAME,
              Key: objectKey,
            })
          );
        } catch (cleanupError) {
          console.error("Failed to clean up R2 file:", cleanupError);
        }
      }

      res.status(500).json({ error: "Failed to save file." });
    }
  });
});

// Download or preview an attachment.
router.get("/:id/file", async (req, res) => {
  const id = validId(req.params.id);

  if (id === null) {
    res.status(400).json({ error: "Invalid attachment ID." });
    return;
  }

  const attachment = await prisma.attachment.findFirst({
    where: {
      id,
      job: {
        userId: req.session.userId!,
      },
    },
    select: {
      filename: true,
      mimeType: true,
      objectKey: true,
    },
  });

  if (!attachment) {
    res.status(404).json({ error: "Attachment not found." });
    return;
  }

  try {
    if (!attachment.objectKey) {
      res.status(404).json({ error: "File not found." });
      return;
    }

    // Download the file from Cloudflare R2.
    const result = await r2.send(
      new GetObjectCommand({
        Bucket: R2_BUCKET_NAME,
        Key: attachment.objectKey,
      })
    );

    if (!result.Body) {
      res.status(404).json({ error: "File not found." });
      return;
    }

    const fileData = Buffer.from(
      await result.Body.transformToByteArray()
    );

    const preview =
      req.query.preview === "true" &&
      attachment.mimeType === "application/pdf";

    const safeFilename = attachment.filename
      .replace(/[^\x20-\x7E]|["\\]/g, "_");

    const encodedFilename = encodeURIComponent(
      attachment.filename
    ).replace(
      /['()*]/g,
      (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
    );

    res.setHeader("Content-Type", attachment.mimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader(
      "Content-Disposition",
      `${preview ? "inline" : "attachment"}; filename="${safeFilename}"; filename*=UTF-8''${encodedFilename}`
    );

    res.send(fileData);
  } catch (error) {
    console.error("Failed to retrieve attachment:", error);

    res.status(500).json({
      error: "Failed to retrieve file.",
    });
  }
});

// Delete an attachment.
router.delete("/:id", async (req, res) => {
  const id = validId(req.params.id);

  if (id === null) {
    res.status(400).json({ error: "Invalid attachment ID." });
    return;
  }

  const attachment = await prisma.attachment.findFirst({
    where: {
      id,
      job: {
        userId: req.session.userId!,
      },
    },
    select: {
      id: true,
      objectKey: true,
    },
  });

  if (!attachment) {
    res.status(404).json({ error: "Attachment not found." });
    return;
  }

  try {
    // Delete the file from Cloudflare R2.
    if (attachment.objectKey) {
      await r2.send(
        new DeleteObjectCommand({
          Bucket: R2_BUCKET_NAME,
          Key: attachment.objectKey,
        })
      );
    }

    // Delete the attachment record from PostgreSQL.
    await prisma.attachment.delete({
      where: { id },
    });

    res.status(204).end();
  } catch (error) {
    console.error("Failed to delete attachment:", error);

    res.status(500).json({
      error: "Failed to delete attachment.",
    });
  }
});

export default router;