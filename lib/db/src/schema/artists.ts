import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";

export const artistsTable = pgTable("artists", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  bio: text("bio"),
  imageUrl: text("image_url"),
  genre: text("genre"),
  browseId: text("browse_id"),
  subscribers: text("subscribers"),
  followers: integer("followers").notNull().default(0),
  followed: boolean("followed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});
