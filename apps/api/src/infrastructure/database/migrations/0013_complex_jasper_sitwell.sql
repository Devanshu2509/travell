CREATE TYPE "public"."booking_duration_type" AS ENUM('HOURLY', 'HALF_DAY', 'FULL_DAY', 'CUSTOM', 'MULTI_DAY');--> statement-breakpoint
CREATE TYPE "public"."booking_status" AS ENUM('PENDING', 'ACCEPTED', 'PAYMENT_PROCESSING', 'CONFIRMED', 'CHECK_IN_PENDING', 'IN_PROGRESS', 'CHECK_OUT_PENDING', 'COMPLETED', 'REJECTED', 'EXPIRED', 'WITHDRAWN', 'PAYMENT_EXPIRED', 'CANCELLED', 'NO_SHOW', 'DISPUTED');--> statement-breakpoint
CREATE TYPE "public"."booking_meeting_preference" AS ENUM('HOST_SUGGESTS', 'TRAVELLER_SUGGESTS', 'SPECIFIC_PLACE');--> statement-breakpoint
CREATE TABLE "booking_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"booking_id" uuid NOT NULL,
	"type" text NOT NULL,
	"actor_type" text NOT NULL,
	"actor_id" uuid,
	"from_status" text,
	"to_status" text,
	"message" text,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "booking_slots" (
	"id" uuid PRIMARY KEY NOT NULL,
	"booking_id" uuid NOT NULL,
	"host_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"sequence" integer NOT NULL,
	"blocking" boolean DEFAULT false NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bookings" (
	"id" uuid PRIMARY KEY NOT NULL,
	"reference" text NOT NULL,
	"traveller_id" uuid NOT NULL,
	"host_id" uuid NOT NULL,
	"experience_id" uuid,
	"status" "booking_status" DEFAULT 'PENDING' NOT NULL,
	"duration_type" "booking_duration_type" NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"timezone" text NOT NULL,
	"group_size" integer NOT NULL,
	"adults" integer NOT NULL,
	"children" integer DEFAULT 0 NOT NULL,
	"infants" integer DEFAULT 0 NOT NULL,
	"languages" text[],
	"accessibility_needs" text[],
	"meeting_preference" "booking_meeting_preference" NOT NULL,
	"meeting_point_note" text,
	"request_details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"request_schema_version" integer DEFAULT 1 NOT NULL,
	"decision_due_at" timestamp with time zone NOT NULL,
	"accepted_at" bigint,
	"rejected_at" bigint,
	"rejection_reason" text,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	"deleted_at" bigint,
	CONSTRAINT "bookings_reference_unique" UNIQUE("reference")
);
--> statement-breakpoint
ALTER TABLE "booking_events" ADD CONSTRAINT "booking_events_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_slots" ADD CONSTRAINT "booking_slots_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_slots" ADD CONSTRAINT "booking_slots_host_id_host_profiles_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."host_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_traveller_id_users_id_fk" FOREIGN KEY ("traveller_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_host_id_host_profiles_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."host_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_experience_id_experiences_id_fk" FOREIGN KEY ("experience_id") REFERENCES "public"."experiences"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "booking_events_booking_idx" ON "booking_events" USING btree ("booking_id","created_at");--> statement-breakpoint
CREATE INDEX "booking_slots_host_idx" ON "booking_slots" USING btree ("host_id","starts_at");--> statement-breakpoint
CREATE INDEX "booking_slots_booking_idx" ON "booking_slots" USING btree ("booking_id");--> statement-breakpoint
CREATE UNIQUE INDEX "booking_slots_sequence_idx" ON "booking_slots" USING btree ("booking_id","sequence");--> statement-breakpoint
CREATE INDEX "bookings_host_idx" ON "bookings" USING btree ("host_id","status","starts_at");--> statement-breakpoint
CREATE INDEX "bookings_traveller_idx" ON "bookings" USING btree ("traveller_id","status","starts_at");--> statement-breakpoint
CREATE INDEX "bookings_decision_due_idx" ON "bookings" USING btree ("status","decision_due_at");--> statement-breakpoint
-- Double-booking prevention (design doc §9.4 / §15.1).
-- btree_gist lets a GiST index combine uuid equality with range overlap.
CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
-- A host can never hold two calendar-blocking bookings over the same interval.
-- Application checks lose races; this constraint does not. Only slots flagged
-- `blocking` participate, so PENDING requests never reserve the calendar.
ALTER TABLE "booking_slots"
  ADD CONSTRAINT "booking_slots_no_overlap"
  EXCLUDE USING gist (
    "host_id" WITH =,
    tstzrange("starts_at", "ends_at", '[)') WITH &&
  ) WHERE ("blocking");
