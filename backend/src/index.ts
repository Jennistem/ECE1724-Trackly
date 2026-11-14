
import express from "express";
import jobsRouter from "./routes/jobs";
import progressRouter from "./routes/progress";

const app = express();
const PORT = 3000;

app.use(express.json());

app.get("/", (_req, res) => {
  res.send("Trackly backend is running!");
});

// Freya's existing job CRUD endpoints
app.use("/api/jobs", jobsRouter);

// Jennifer's application progress endpoints
app.use("/api/progress", progressRouter);

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

