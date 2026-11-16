
import { Router } from "express";
import { prisma } from "../lib/prisma";
import bcrypt from "bcryptjs";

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

export default router;
