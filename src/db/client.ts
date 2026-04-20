import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) {
  // Allow import during build without throwing; runtime calls will fail clearly.
  // eslint-disable-next-line no-console
  console.warn("[db] DATABASE_URL not set — DB calls will fail at runtime");
}

// Supabase transaction pooler (port 6543) works best in serverless.
// prepare: false is required for pgBouncer transaction mode.
const client = postgres(url ?? "postgres://invalid", {
  prepare: false,
  max: 1,
  idle_timeout: 20,
  connect_timeout: 10,
});

export const db = drizzle(client, { schema });
export { schema };
