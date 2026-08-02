ALTER TABLE "host_profiles" ADD COLUMN "years_of_experience" integer;--> statement-breakpoint
ALTER TABLE "host_profiles" ADD COLUMN "meeting_point_notes" text;--> statement-breakpoint
ALTER TABLE "experiences" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "experiences" ADD COLUMN "deleted_at" bigint;