import dotenv from "dotenv";
import mysql from "mysql2/promise";

dotenv.config({ path: new URL("./.env", import.meta.url) });

const host = process.env.DB_HOST || "127.0.0.1";

export const pool = mysql.createPool({
  host,
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME || "resqsync_sandbox",
  user: process.env.DB_USER || "resqsync_app",
  password: process.env.DB_PASSWORD || "",
  // Limit public-key retrieval to the local development connection; remote MySQL should use TLS.
  allowPublicKeyRetrieval:
    host === "127.0.0.1" && process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "true",
  waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 0,
});
