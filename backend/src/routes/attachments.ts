import { Router } from "express";
import multer from "multer";
import { prisma } from "../lib/prisma";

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


    try {
      const attachment = await prisma.attachment.create({
        data: {
          jobId,
          filename: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
          data: new Uint8Array(file.buffer),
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

      res.status(201).json(attachment);
    } catch {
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
  });

  if (!attachment) {
    res.status(404).json({ error: "Attachment not found." });
    return;
  }

  const preview =
    req.query.preview === "true" &&
    attachment.mimeType === "application/pdf";

  const safeFilename = attachment.filename
    .replace(/[\r\n"\\]/g, "_");

  res.setHeader("Content-Type", attachment.mimeType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader(
    "Content-Disposition",
    `${preview ? "inline" : "attachment"}; filename="${safeFilename}"`
  );

  res.send(Buffer.from(attachment.data));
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
    select: { id: true },
  });

  if (!attachment) {
    res.status(404).json({ error: "Attachment not found." });
    return;
  }

  await prisma.attachment.delete({
    where: { id },
  });

  res.status(204).end();
});

export default router;
