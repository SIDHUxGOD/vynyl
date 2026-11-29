import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import pg from "pg";
import path from "path";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;

async function createDb() {
  if (databaseUrl) {
    const pool = new pg.Pool({
      connectionString: databaseUrl,
      ssl: { rejectUnauthorized: false },
      max: 5,
    });
    return drizzlePg(pool, { schema });
  }

  // Fallback to embedded PGlite only for local dev when DATABASE_URL is unset
  const { drizzle } = await import("drizzle-orm/pglite");
  const { PGlite } = await import("@electric-sql/pglite");
  const dbPath =
    process.env.DATABASE_DIR ||
    path.resolve(process.cwd(), "../../.data/vynyl-db");
  const client = new PGlite(dbPath);
  return drizzle(client, { schema });
}

export const db = await createDb();

export * from "./schema";
