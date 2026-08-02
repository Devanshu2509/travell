CREATE TYPE "public"."booking_reject_reason_code" AS ENUM('HOST_UNAVAILABLE', 'OUTSIDE_SERVICE_AREA', 'NOT_A_GOOD_MATCH', 'PERSONAL_EMERGENCY', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."payment_provider" AS ENUM('SIMULATED', 'STRIPE', 'RAZORPAY');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'EXPIRED');--> statement-breakpoint
CREATE TABLE "payment_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"payment_id" uuid NOT NULL,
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
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"booking_id" uuid NOT NULL,
	"traveller_id" uuid NOT NULL,
	"amount" integer NOT NULL,
	"currency" text NOT NULL,
	"status" "payment_status" DEFAULT 'PENDING' NOT NULL,
	"provider" "payment_provider" DEFAULT 'SIMULATED' NOT NULL,
	"provider_reference" text,
	"payment_method" text,
	"expires_at" timestamp with time zone NOT NULL,
	"paid_at" bigint,
	"failure_reason" text,
	"metadata" jsonb,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "quoted_amount" integer;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "quoted_currency" text;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "host_acceptance_note" text;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "payment_due_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "confirmed_at" bigint;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "reject_reason_code" "booking_reject_reason_code";--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "reject_reason_note" text;--> statement-breakpoint
ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_traveller_id_users_id_fk" FOREIGN KEY ("traveller_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payment_events_payment_idx" ON "payment_events" USING btree ("payment_id","created_at");--> statement-breakpoint
CREATE INDEX "payments_booking_idx" ON "payments" USING btree ("booking_id","status");--> statement-breakpoint
CREATE INDEX "payments_traveller_idx" ON "payments" USING btree ("traveller_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payments_provider_reference_idx" ON "payments" USING btree ("provider_reference");