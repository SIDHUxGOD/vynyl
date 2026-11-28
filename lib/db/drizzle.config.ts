import { defineConfig } from "drizzle-kit";
import path from "path";

export default defineConfig({
  schema: "./src/schema/*",
  dialect: "postgresql",
  out: "./drizzle",
});
