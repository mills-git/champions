CREATE TYPE "public"."honour_kind" AS ENUM('competition', 'award');--> statement-breakpoint
ALTER TABLE "honour" ADD COLUMN "region" text DEFAULT 'world' NOT NULL;--> statement-breakpoint
ALTER TABLE "honour" ADD COLUMN "kind" "honour_kind" DEFAULT 'competition' NOT NULL;