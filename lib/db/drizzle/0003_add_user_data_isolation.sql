-- Add userId to playlists table
ALTER TABLE "playlists" ADD COLUMN "user_id" varchar NOT NULL DEFAULT 'global';

-- Create per-user library tables
CREATE TABLE "user_liked_tracks" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar NOT NULL,
	"track_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_saved_albums" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar NOT NULL,
	"album_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_followed_artists" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar NOT NULL,
	"artist_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- Add foreign keys
ALTER TABLE "user_liked_tracks" ADD CONSTRAINT "user_liked_tracks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "user_liked_tracks" ADD CONSTRAINT "user_liked_tracks_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "user_saved_albums" ADD CONSTRAINT "user_saved_albums_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "user_saved_albums" ADD CONSTRAINT "user_saved_albums_album_id_albums_id_fk" FOREIGN KEY ("album_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "user_followed_artists" ADD CONSTRAINT "user_followed_artists_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "user_followed_artists" ADD CONSTRAINT "user_followed_artists_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- Add unique constraints
CREATE UNIQUE INDEX "user_liked_tracks_user_track_idx" ON "user_liked_tracks" USING btree ("user_id", "track_id");
CREATE UNIQUE INDEX "user_saved_albums_user_album_idx" ON "user_saved_albums" USING btree ("user_id", "album_id");
CREATE UNIQUE INDEX "user_followed_artists_user_artist_idx" ON "user_followed_artists" USING btree ("user_id", "artist_id");