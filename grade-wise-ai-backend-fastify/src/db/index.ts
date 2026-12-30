import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { isDevelopment } from "../config/env.js";
import * as schema from "./schema.js";

if (!process.env["DATABASE_URL"]) {
  throw new Error("DATABASE_URL environment variable is required");
}

const client = postgres(process.env["DATABASE_URL"], {
  max: 20,
  idle_timeout: 30,
  connect_timeout: 10,
  onnotice: () => {},
});

export const db = drizzle(client, { schema, logger: isDevelopment() });

export type Database = typeof db;

export * from "./schema.js";
