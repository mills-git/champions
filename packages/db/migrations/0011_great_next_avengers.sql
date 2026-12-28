ALTER TABLE "notification_pref" ALTER COLUMN "daily_digest" SET DEFAULT false;--> statement-breakpoint
-- The digest was on by default, so nobody had asked for it. Everyone starts again from off.
UPDATE "notification_pref" SET "daily_digest" = false;
