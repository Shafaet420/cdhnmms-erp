import { defineConfig } from "drizzle-kit";
import * as dotenv from "dotenv";

dotenv.config();

const connectionUrl = String(process.env.DIRECT_URL || process.env.DATABASE_URL || "").trim();
const sqlHost = process.env.SQL_HOST;
const sqlPort = process.env.SQL_PORT ? parseInt(process.env.SQL_PORT, 10) : 5432;
const sqlDbName = process.env.SQL_DB_NAME;
const user = process.env.SQL_ADMIN_USER || process.env.SQL_USER;
const password = process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD;
const useSsl =
  process.env.SQL_SSL === "true"
    ? { rejectUnauthorized: process.env.SQL_SSL_REJECT_UNAUTHORIZED !== "false" }
    : false;

if (!connectionUrl && (!sqlHost || !sqlDbName || !user || !password)) {
  console.warn("Missing DATABASE_URL / DIRECT_URL or SQL_* credentials. Drizzle Kit may fail.");
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  schemaFilter: ["public"],
  dbCredentials: connectionUrl
    ? { url: connectionUrl }
    : {
        host: sqlHost || "",
        port: sqlPort,
        user: user || "",
        password: password || "",
        database: sqlDbName || "",
        ssl: useSsl,
      },
  verbose: true,
});

