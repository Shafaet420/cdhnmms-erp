import { defineConfig } from "drizzle-kit";
import * as dotenv from "dotenv";

dotenv.config();

const rawConnectionUrl = String(process.env.DIRECT_URL || process.env.DATABASE_URL || "").trim();
function normalizeDrizzleUrl(rawUrl: string): string {
  if (!rawUrl) return "";
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const isManagedCloud =
      host.includes("supabase.co") ||
      host.includes("supabase.com") ||
      host.includes("neon.tech") ||
      host.includes("render.com");
    if (isManagedCloud && !parsed.searchParams.has("sslmode")) {
      parsed.searchParams.set("sslmode", "require");
      return parsed.toString();
    }
  } catch {
    // Preserve raw URL if not parseable
  }
  return rawUrl;
}
const connectionUrl = normalizeDrizzleUrl(rawConnectionUrl);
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

