CREATE TABLE "host_specialties" (
	"host_profile_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"created_at" bigint NOT NULL,
	CONSTRAINT "host_specialties_host_profile_id_category_id_pk" PRIMARY KEY("host_profile_id","category_id")
);
--> statement-breakpoint
DROP INDEX "host_profiles_featured_idx";--> statement-breakpoint
ALTER TABLE "host_specialties" ADD CONSTRAINT "host_specialties_host_profile_id_host_profiles_id_fk" FOREIGN KEY ("host_profile_id") REFERENCES "public"."host_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "host_specialties" ADD CONSTRAINT "host_specialties_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "host_specialties_category_idx" ON "host_specialties" USING btree ("category_id");--> statement-breakpoint
ALTER TABLE "host_profiles" DROP COLUMN "specialties";--> statement-breakpoint
ALTER TABLE "host_profiles" DROP COLUMN "featured";