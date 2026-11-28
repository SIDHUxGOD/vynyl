import { PGlite } from "./node_modules/.pnpm/@electric-sql+pglite@0.5.4/node_modules/@electric-sql/pglite/dist/index.js";
import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.resolve(__dirname, "data/vynyl-db");
const client = new PGlite(dbPath);

const migrationFiles = [
  "0000_spooky_arachne.sql",
  "0001_add_artist_browse_id.sql",
  "0002_add_album_browse_id_saved.sql",
  "0003_add_user_data_isolation.sql",
];

async function main() {
  console.log("Database path:", dbPath);
  console.log("Running migrations...\n");

  for (const file of migrationFiles) {
    const sqlPath = path.join(__dirname, "lib/db/drizzle", file);
    console.log(`--- ${file} ---`);
    const sql = readFileSync(sqlPath, "utf-8");
    const statements = sql.split("--> statement-breakpoint").map(s => s.trim()).filter(Boolean);

    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];
      if (!stmt) continue;
      try {
        await client.exec(stmt);
        console.log(`  OK`);
      } catch (e) {
        if (e.message?.includes("already exists") || e.message?.includes("duplicate key")) {
          console.log(`  Skipped`);
        } else {
          console.error(`  Error: ${e.message}`);
        }
      }
    }
  }

  console.log("\nDone!");
  await client.close();
}

main().catch(console.error);
