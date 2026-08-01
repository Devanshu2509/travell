CREATE TYPE "public"."host_profile_status" AS ENUM('DRAFT', 'PUBLISHED', 'PAUSED');--> statement-breakpoint
CREATE TABLE "host_profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"display_name" text NOT NULL,
	"headline" text NOT NULL,
	"bio" text,
	"primary_city" text NOT NULL,
	"country" text NOT NULL,
	"cities" text[],
	"languages" text[],
	"specialties" text[],
	"avatar_url" text,
	"hero_image_url" text NOT NULL,
	"gallery_images" text[],
	"from_price_amount" integer,
	"from_price_currency" text,
	"featured" boolean DEFAULT false NOT NULL,
	"status" "host_profile_status" DEFAULT 'DRAFT' NOT NULL,
	"socials" jsonb,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	"deleted_at" bigint,
	CONSTRAINT "host_profiles_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
ALTER TABLE "experiences" ADD COLUMN "host_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "host_profiles" ADD CONSTRAINT "host_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "host_profiles_status_idx" ON "host_profiles" USING btree ("status");--> statement-breakpoint
CREATE INDEX "host_profiles_featured_idx" ON "host_profiles" USING btree ("featured");--> statement-breakpoint
ALTER TABLE "experiences" ADD CONSTRAINT "experiences_host_id_host_profiles_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."host_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "experiences_host_idx" ON "experiences" USING btree ("host_id");