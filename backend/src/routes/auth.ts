import { Router } from "express";
import { prisma } from "../lib/prisma";
import bcrypt from "bcryptjs";
import multer from "multer";
import { randomUUID } from "node:crypto";
import {
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { r2, R2_BUCKET_NAME } from "../lib/r2";

const router = Router();

// Register
router.post("/register", async (req, res) => {
  const { username, password } = req.body;

  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    username.trim() === "" ||
    password.length < 8
  ) {
    return res.status(400).json({
      error: "Invalid username or password. Password must be at least 8 characters."
    });
  }

  const cleanUsername = username.trim();

  try {
    const existingUser = await prisma.user.findUnique({
      where: { username: cleanUsername }
    });

    if (existingUser) {
      return res.status(409).json({
        error: "Username already exists."
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        username: cleanUsername,
        passwordHash
      }
    });

    return res.status(201).json({
      message: "Registration successful!",
      user: {
        id: user.id,
        username: user.username
      }
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      error: "Registration failed."
    });
  }
});

// Login
router.post("/login", async (req, res) => {
  const { username, password } = req.body;

  if (typeof username !== "string" || typeof password !== "string") {
    return res.status(400).json({
      error: "Username and password are required."
    });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { username: username.trim() }
    });

    if (!user) {
      return res.status(401).json({
        error: "Invalid username or password."
      });
    }

    const validPassword = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!validPassword) {
      return res.status(401).json({
        error: "Invalid username or password."
      });
    }

    req.session.regenerate((error) => {
      if (error) {
        return res.status(500).json({
          error: "Login failed."
        });
      }

      req.session.userId = user.id;

      req.session.save((error) => {
        if (error) {
          return res.status(500).json({
            error: "Login failed."
          });
        }

        return res.json({
          message: "Login successful!",
          user: {
            id: user.id,
            username: user.username
          }
        });
      });
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      error: "Login failed."
    });
  }
});

// Check current user
router.get("/me", async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      error: "Not logged in."
    });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
      select: {
        id: true,
        username: true
      }
    });

    if (!user) {
      return res.status(401).json({
        error: "User not found."
      });
    }

    return res.json({ user });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      error: "Failed to get user."
    });
  }
});

// Logout
router.post("/logout", (req, res) => {
  req.session.destroy((error) => {
    if (error) {
      return res.status(500).json({
        error: "Logout failed."
      });
    }

    res.clearCookie("connect.sid");
    return res.json({
      message: "Logout successful!"
    });
  });
});



 // Change Username
router.patch("/username", async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      error: "Please log in first."
    });
  }

  const { username } = req.body;

  if (typeof username !== "string" || username.trim() === "") {
    return res.status(400).json({
      error: "Please enter a valid username."
    });
  }

  const cleanUsername = username.trim();

  if (cleanUsername.length > 50) {
    return res.status(400).json({
      error: "Username must be 50 characters or less."
    });
  }

  try {
    const existingUser = await prisma.user.findUnique({
      where: { username: cleanUsername }
    });

    if (existingUser && existingUser.id !== req.session.userId) {
      return res.status(409).json({
        error: "Username already exists."
      });
    }

    const user = await prisma.user.update({
      where: { id: req.session.userId },
      data: { username: cleanUsername },
      select: {
        id: true,
        username: true
      }
    });

    return res.json({
      message: "Username updated successfully!",
      user
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      error: "Failed to update username."
    });
  }
});

// Change Password
router.patch("/password", async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      error: "Please log in first."
    });
  }

  const { currentPassword, newPassword } = req.body;

  if (
    typeof currentPassword !== "string" ||
    typeof newPassword !== "string" ||
    newPassword.length < 8
  ) {
    return res.status(400).json({
      error: "New password must be at least 8 characters."
    });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId }
    });

    if (!user) {
      return res.status(401).json({
        error: "User not found."
      });
    }

    const validPassword = await bcrypt.compare(
      currentPassword,
      user.passwordHash
    );

    if (!validPassword) {
      return res.status(401).json({
        error: "Current password is incorrect."
      });
    }

    const samePassword = await bcrypt.compare(
      newPassword,
      user.passwordHash
    );

    if (samePassword) {
      return res.status(400).json({
        error: "New password must be different from current password."
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await prisma.user.update({
      where: { id: req.session.userId },
      data: { passwordHash }
    });

    return res.json({
      message: "Password updated successfully!"
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      error: "Failed to update password."
    });
  }
});


const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
});

// Remove an avatar file from Cloudflare R2.
async function deleteAvatarObject(objectKey: string) {
  await r2.send(
    new DeleteObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: objectKey,
    })
  );
}

// Upload or replace current user's avatar
router.post("/avatar", (req, res) => {
  const userId = req.session.userId;

  if (!userId) {
    res.status(401).json({ error: "Please log in first." });
    return;
  }

  avatarUpload.single("avatar")(req, res, async (error) => {
    if (error) {
      res.status(400).json({
        error: error instanceof multer.MulterError &&
          error.code === "LIMIT_FILE_SIZE"
          ? "Image must be 2 MB or smaller."
          : "Upload failed.",
      });
      return;
    }

    const file = req.file;

    if (!file) {
      res.status(400).json({ error: "Please select an image." });
      return;
    }

    const signatures = [
      {
        mime: "image/png",
        valid: file.buffer.subarray(0, 8).equals(
          Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
        ),
      },
      {
        mime: "image/jpeg",
        valid: file.buffer.length >= 3 &&
          file.buffer[0] === 0xff &&
          file.buffer[1] === 0xd8 &&
          file.buffer[2] === 0xff,
      },
      {
        mime: "image/webp",
        valid: file.buffer.toString("ascii", 0, 4) === "RIFF" &&
          file.buffer.toString("ascii", 8, 12) === "WEBP",
      },
    ];

    if (!signatures.some(
      (item) => item.mime === file.mimetype && item.valid
    )) {
      res.status(400).json({
        error: "Only valid JPG, PNG, and WebP images are allowed.",
      });
      return;
    }

    const extension =
      file.mimetype === "image/png"
        ? ".png"
        : file.mimetype === "image/jpeg"
          ? ".jpg"
          : ".webp";

    // Generate a unique storage key.
    const avatarKey =
      `avatars/${userId}/${randomUUID()}${extension}`;

    let uploadedToR2 = false;

    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { avatarKey: true },
      });

      if (!user) {
        res.status(401).json({ error: "User not found." });
        return;
      }

      // Upload the new avatar to Cloudflare R2.
      await r2.send(
        new PutObjectCommand({
          Bucket: R2_BUCKET_NAME,
          Key: avatarKey,
          Body: file.buffer,
          ContentType: file.mimetype,
        })
      );

      uploadedToR2 = true;

      // Save avatar information in PostgreSQL.
      const updated = await prisma.user.updateMany({
        where: {
          id: userId,
          avatarKey: user.avatarKey,
        },
        data: {
          avatarKey,
          avatarMime: file.mimetype,
        },
      });

      if (updated.count !== 1) {
        throw new Error("Profile picture changed during upload.");
      }

      uploadedToR2 = false;

      // Remove the previous avatar from Cloudflare R2.
      if (user.avatarKey) {
        try {
          await deleteAvatarObject(user.avatarKey);
        } catch (cleanupError) {
          console.error("Failed to delete old avatar:", cleanupError);
        }
      }

      res.json({ message: "Profile picture updated successfully!" });

    } catch (error) {
      console.error("Failed to save profile picture:", error);

      // Remove the new file if the database operation fails.
      if (uploadedToR2) {
        try {
          await deleteAvatarObject(avatarKey);
        } catch (cleanupError) {
          console.error("Failed to clean up avatar:", cleanupError);
        }
      }

      res.status(500).json({ error: "Failed to save profile picture." });
    }
  });
});

// Get current user's avatar
router.get("/avatar", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ error: "Please log in first." });
    return;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
      select: {
        avatarKey: true,
        avatarMime: true,
      },
    });

    if (!user || !user.avatarKey || !user.avatarMime) {
      res.status(404).json({ error: "No profile picture." });
      return;
    }

    // Download the avatar from Cloudflare R2.
    const result = await r2.send(
      new GetObjectCommand({
        Bucket: R2_BUCKET_NAME,
        Key: user.avatarKey,
      })
    );

    if (!result.Body) {
      res.status(404).json({ error: "No profile picture." });
      return;
    }

    const avatarData = Buffer.from(
      await result.Body.transformToByteArray()
    );

    res.setHeader("Content-Type", user.avatarMime);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.send(avatarData);

  } catch (error) {
    console.error("Failed to load profile picture:", error);

    res.status(500).json({ error: "Failed to load profile picture." });
  }
});

// Remove current user's avatar
router.delete("/avatar", async (req, res) => {
  const userId = req.session.userId;

  if (!userId) {
    res.status(401).json({ error: "Please log in first." });
    return;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { avatarKey: true },
    });

    if (!user) {
      res.status(401).json({ error: "User not found." });
      return;
    }

    // Remove avatar information from PostgreSQL.
    const updated = await prisma.user.updateMany({
      where: {
        id: userId,
        avatarKey: user.avatarKey,
      },
      data: {
        avatarKey: null,
        avatarMime: null,
      },
    });

    if (updated.count !== 1) {
      res.status(409).json({
        error: "Profile picture changed. Please try again.",
      });
      return;
    }

    // Remove the avatar from Cloudflare R2.
    if (user.avatarKey) {
      try {
        await deleteAvatarObject(user.avatarKey);
      } catch (cleanupError) {
        console.error("Failed to delete avatar file:", cleanupError);
      }
    }

    res.status(204).end();

  } catch (error) {
    console.error("Failed to remove profile picture:", error);

    res.status(500).json({ error: "Failed to remove profile picture." });
  }
});

export default router;