CREATE TYPE "public"."host_status" AS ENUM('NONE', 'APPROVED', 'SUSPENDED');--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "host_status" "host_status" DEFAULT 'NONE' NOT NULL;