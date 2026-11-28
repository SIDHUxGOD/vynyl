ALTER TABLE "albums" ADD COLUMN "browse_id" text;--> statement-breakpoint
ALTER TABLE "albums" ADD COLUMN "saved" boolean DEFAULT false NOT NULL;
