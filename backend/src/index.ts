import express from "express";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { Pool } from "pg";
import jobsRouter from "./routes/jobs";
import authRouter from "./routes/auth";
import progressRouter from "./routes/progress";
import attachmentsRouter from "./routes/attachments";

const app = express();
const PORT = 3000;

const sessionSecret = process.env.SESSION_SECRET;

if (!sessionSecret) {
  throw new Error("SESSION_SECRET is missing.");
}

const PgSession = connectPgSimple(session);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

app.use(express.json());

app.use(
  session({
    store: new PgSession({
      pool: pool,
      schemaName: "auth",
      createTableIfMissing: true,
    }),
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 2 * 60 * 60 * 1000,
    },
  })
);

app.get("/", (_req, res) => {
  res.send("Trackly backend is running!");
});

// Freya's existing job CRUD endpoints
app.use("/api/jobs", jobsRouter);

// Monica's authentication
app.use("/api/auth", authRouter);

app.use("/api/attachments", attachmentsRouter);
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

// Jennifer's application progress endpoints
app.use("/api/progress", progressRouter);

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

