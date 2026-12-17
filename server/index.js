import express from "express";
import { pool } from "./db.js";
import peopleRouter from "./people.js";

const app = express();
const port = Number(process.env.API_PORT || 3001);

app.use(express.json({ limit: "15mb" }));

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.use("/api/people", peopleRouter);

app.get("/api/health/db", async (_request, response) => {
  try {
    const [rows] = await pool.query(
      "SELECT DATABASE() AS databaseName, VERSION() AS serverVersion",
    );
    response.json({ status: "ok", ...rows[0] });
  } catch (error) {
    console.error("MySQL health check failed:", error.message);
    response.status(503).json({
      status: "error",
      message: "MySQL is unavailable. Check the local database settings and user grants.",
    });
  }
});

app.use((error, _request, response, _next) => {
  const statusCode = error.statusCode || 500;
  if (statusCode >= 500) console.error("API request failed:", error.message);
  response.status(statusCode).json({
    message: statusCode >= 500 ? "The API could not complete the request." : error.message,
  });
});

app.listen(port, "127.0.0.1", () => {
  console.log(`ResQSync API listening at http://127.0.0.1:${port}`);
});
