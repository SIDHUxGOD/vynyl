import { pgTable, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { tracksTable } from "./tracks";

export const playEventsTable = pgTable("play_events", {
  id: serial("id").primaryKey(),
  trackId: integer("track_id").notNull().references(() => tracksTable.id, { onDelete: "cascade" }),
  durationListenedMs: integer("duration_listened_ms").notNull().default(0),
  positionMs: integer("position_ms").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
