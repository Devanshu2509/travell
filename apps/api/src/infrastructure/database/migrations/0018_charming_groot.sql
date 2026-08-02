CREATE TYPE "public"."session_verification_method" AS ENUM('OTP', 'QR', 'NFC', 'BLE');--> statement-breakpoint
CREATE TYPE "public"."session_verification_purpose" AS ENUM('START', 'END');--> statement-breakpoint
CREATE TYPE "public"."session_verification_status" AS ENUM('ISSUED', 'VERIFIED', 'EXPIRED', 'FAILED');--> statement-breakpoint
CREATE TABLE "session_verifications" (
	"id" uuid PRIMARY KEY NOT NULL,
	"booking_id" uuid NOT NULL,
	"purpose" "session_verification_purpose" NOT NULL,
	"method" "session_verification_method" DEFAULT 'OTP' NOT NULL,
	"status" "session_verification_status" DEFAULT 'ISSUED' NOT NULL,
	"secret_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"verified_at" bigint,
	"issued_to_user_id" uuid NOT NULL,
	"verified_by_user_id" uuid,
	"attempt_count" integer DEFAULT 0 NOT NULL,
	"max_attempts" integer DEFAULT 5 NOT NULL,
	"verification_metadata" jsonb,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "actual_started_at" bigint;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "actual_completed_at" bigint;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "actual_duration_minutes" integer;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "conversation_reference" text NOT NULL;--> statement-breakpoint
ALTER TABLE "session_verifications" ADD CONSTRAINT "session_verifications_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_verifications" ADD CONSTRAINT "session_verifications_issued_to_user_id_users_id_fk" FOREIGN KEY ("issued_to_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_verifications" ADD CONSTRAINT "session_verifications_verified_by_user_id_users_id_fk" FOREIGN KEY ("verified_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "session_verifications_booking_idx" ON "session_verifications" USING btree ("booking_id","purpose","status");--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_conversation_reference_unique" UNIQUE("conversation_reference");--> statement-breakpoint
-- Backs the counter in a human-readable conversation reference
-- (TRV-CHAT-YYYYMMDD-NNNNNN), mirroring payment_reference_seq.
CREATE SEQUENCE IF NOT EXISTS conversation_reference_seq START 1;
