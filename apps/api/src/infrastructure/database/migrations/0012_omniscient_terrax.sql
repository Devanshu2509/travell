ALTER TABLE "host_profiles" ADD COLUMN "trending" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "host_profiles_trending_idx" ON "host_profiles" USING btree ("trending");