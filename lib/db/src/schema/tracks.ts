import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { artistsTable } from "./artists";
import { albumsTable } from "./albums";

export const tracksTable = pgTable("tracks", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  artistId: integer("artist_id").notNull().references(() => artistsTable.id, { onDelete: "cascade" }),
  albumId: integer("album_id").references(() => albumsTable.id, { onDelete: "set null" }),
  artworkUrl: text("artwork_url"),
  audioUrl: text("audio_url"),
  durationMs: integer("duration_ms").notNull().default(0),
  genre: text("genre"),
  year: integer("year"),
  playCount: integer("play_count").notNull().default(0),
  liked: boolean("liked").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});
