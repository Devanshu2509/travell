CREATE TYPE "public"."admin_role" AS ENUM('SUPER_ADMIN', 'OPS', 'HOST_REVIEWER', 'SUPPORT', 'FINANCE', 'CONTENT_MODERATOR', 'ANALYST');--> statement-breakpoint
CREATE TYPE "public"."admin_status" AS ENUM('ACTIVE', 'DISABLED');--> statement-breakpoint
CREATE TABLE "host_profile_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"host_profile_id" uuid NOT NULL,
	"type" text NOT NULL,
	"actor_type" text NOT NULL,
	"actor_id" uuid,
	"from_status" text,
	"to_status" text,
	"message" text,
	"metadata" jsonb,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_refresh_tokens" (
	"id" uuid PRIMARY KEY NOT NULL,
	"admin_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" bigint NOT NULL,
	"revoked_at" bigint,
	"created_at" bigint NOT NULL,
	CONSTRAINT "admin_refresh_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "admins" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"role" "admin_role" DEFAULT 'SUPPORT' NOT NULL,
	"status" "admin_status" DEFAULT 'ACTIVE' NOT NULL,
	"last_login_at" bigint,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	CONSTRAINT "admins_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "host_profile_events" ADD CONSTRAINT "host_profile_events_host_profile_id_host_profiles_id_fk" FOREIGN KEY ("host_profile_id") REFERENCES "public"."host_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_refresh_tokens" ADD CONSTRAINT "admin_refresh_tokens_admin_id_admins_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."admins"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "host_profile_events_profile_idx" ON "host_profile_events" USING btree ("host_profile_id","created_at");--> statement-breakpoint
CREATE INDEX "admins_status_idx" ON "admins" USING btree ("status");