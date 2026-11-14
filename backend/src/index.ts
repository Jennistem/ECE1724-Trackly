import express from "express";
import jobsRouter from "./routes/jobs";

const app = express();
const PORT = 3000;

app.use(express.json());

app.get("/", (_req, res) => {
  res.send("Trackly backend is running!");
});

app.use("/api/jobs", jobsRouter);

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
