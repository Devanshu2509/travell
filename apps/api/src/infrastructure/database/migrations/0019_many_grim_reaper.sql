CREATE TYPE "public"."review_status" AS ENUM('VISIBLE', 'HIDDEN', 'REMOVED');--> statement-breakpoint
CREATE TABLE "review_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"review_id" uuid NOT NULL,
	"type" text NOT NULL,
	"actor_type" text NOT NULL,
	"actor_id" uuid,
	"message" text,
	"metadata" jsonb,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_replies" (
	"id" uuid PRIMARY KEY NOT NULL,
	"review_id" uuid NOT NULL,
	"host_id" uuid NOT NULL,
	"author_user_id" uuid NOT NULL,
	"reply" text NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	CONSTRAINT "review_replies_review_id_unique" UNIQUE("review_id")
);
--> statement-breakpoint
CREATE TABLE "reviews" (
	"id" uuid PRIMARY KEY NOT NULL,
	"review_reference" text NOT NULL,
	"booking_id" uuid NOT NULL,
	"host_id" uuid NOT NULL,
	"traveller_id" uuid NOT NULL,
	"overall_rating" integer NOT NULL,
	"communication_rating" integer,
	"friendliness_rating" integer,
	"knowledge_rating" integer,
	"punctuality_rating" integer,
	"review_text" text,
	"would_book_again" boolean,
	"status" "review_status" DEFAULT 'VISIBLE' NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	"edited_at" bigint,
	CONSTRAINT "reviews_review_reference_unique" UNIQUE("review_reference"),
	CONSTRAINT "reviews_booking_id_unique" UNIQUE("booking_id")
);
--> statement-breakpoint
ALTER TABLE "session_verifications" ADD COLUMN "session_reference" text NOT NULL;--> statement-breakpoint
ALTER TABLE "review_events" ADD CONSTRAINT "review_events_review_id_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."reviews"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_replies" ADD CONSTRAINT "review_replies_review_id_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."reviews"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_replies" ADD CONSTRAINT "review_replies_host_id_host_profiles_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."host_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_replies" ADD CONSTRAINT "review_replies_author_user_id_users_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_host_id_host_profiles_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."host_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_traveller_id_users_id_fk" FOREIGN KEY ("traveller_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "review_events_review_idx" ON "review_events" USING btree ("review_id","created_at");--> statement-breakpoint
CREATE INDEX "review_replies_host_idx" ON "review_replies" USING btree ("host_id");--> statement-breakpoint
CREATE INDEX "reviews_host_idx" ON "reviews" USING btree ("host_id","status","created_at");--> statement-breakpoint
CREATE INDEX "reviews_traveller_idx" ON "reviews" USING btree ("traveller_id","created_at");--> statement-breakpoint
ALTER TABLE "session_verifications" ADD CONSTRAINT "session_verifications_session_reference_unique" UNIQUE("session_reference");--> statement-breakpoint
-- Counters for the remaining human-readable references. A database sequence
-- means concurrent creates can never take the same number.
CREATE SEQUENCE IF NOT EXISTS booking_reference_seq START 1;--> statement-breakpoint
CREATE SEQUENCE IF NOT EXISTS session_reference_seq START 1;--> statement-breakpoint
CREATE SEQUENCE IF NOT EXISTS review_reference_seq START 1;
