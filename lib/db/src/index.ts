import { drizzle } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import path from "path";
import * as schema from "./schema";

// We store the database locally in the project root
const dbPath = process.env.DATABASE_DIR || path.resolve(process.cwd(), "../../.data/vynyl-db");

const client = new PGlite(dbPath);

// Create the DB instance
export const db = drizzle(client, { schema });

export * from "./schema";
