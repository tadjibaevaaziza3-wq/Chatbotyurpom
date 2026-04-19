import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) {
  // Allow import during build without throwing; runtime calls will fail clearly.
  // eslint-disable-next-line no-console
  console.warn("[db] DATABASE_URL not set — DB calls will fail at runtime");
}

const sql = neon(url ?? "postgres://invalid");
export const db = drizzle(sql, { schema });
export { schema };
