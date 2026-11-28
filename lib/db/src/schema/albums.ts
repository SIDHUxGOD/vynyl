import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { artistsTable } from "./artists";

export const albumsTable = pgTable("albums", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  artistId: integer("artist_id").notNull().references(() => artistsTable.id, { onDelete: "cascade" }),
  browseId: text("browse_id"),
  artworkUrl: text("artwork_url"),
  releaseYear: integer("release_year"),
  genre: text("genre"),
  saved: boolean("saved").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});
