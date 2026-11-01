CREATE TYPE "public"."asset_status" AS ENUM('draft', 'approved', 'retired', 'takedown');--> statement-breakpoint
CREATE TYPE "public"."entity_kind" AS ENUM('person', 'team');--> statement-breakpoint
CREATE TYPE "public"."fact_type" AS ENUM('person', 'team', 'win');--> statement-breakpoint
CREATE TYPE "public"."honour_category" AS ENUM('team', 'individual');--> statement-breakpoint
CREATE TYPE "public"."lineage_kind" AS ENUM('rename', 'merge', 'split');--> statement-breakpoint
CREATE TYPE "public"."object_kind" AS ENUM('cup', 'plate', 'shield', 'figurative', 'ball', 'ring', 'jacket', 'medal', 'belt', 'plaque');--> statement-breakpoint
CREATE TYPE "public"."source_role" AS ENUM('primary', 'independent');--> statement-breakpoint
CREATE TYPE "public"."team_kind" AS ENUM('club', 'national', 'franchise', 'composite');--> statement-breakpoint
CREATE TYPE "public"."win_status" AS ENUM('valid', 'vacated', 'disputed', 'shared');--> statement-breakpoint
CREATE TABLE "asset" (
	"id" text PRIMARY KEY NOT NULL,
	"storage_key" text NOT NULL,
	"sha256" text NOT NULL,
	"triangles" integer,
	"bytes" integer,
	"status" "asset_status" DEFAULT 'draft' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "asset_rights" (
	"asset_id" text PRIMARY KEY NOT NULL,
	"origin" text NOT NULL,
	"tool" text,
	"plan" text,
	"terms_snapshot" text,
	"prompt" text,
	"licence" text,
	"attribution" text,
	"commercial_ok" boolean DEFAULT false NOT NULL,
	"expires_on" date,
	"reviewed_by" text
);
--> statement-breakpoint
CREATE TABLE "design_asset" (
	"design_id" text NOT NULL,
	"asset_id" text NOT NULL,
	"priority" integer NOT NULL,
	CONSTRAINT "design_asset_design_id_asset_id_pk" PRIMARY KEY("design_id","asset_id")
);
--> statement-breakpoint
CREATE TABLE "edition" (
	"id" text PRIMARY KEY NOT NULL,
	"honour_id" text NOT NULL,
	"label" text NOT NULL,
	"year" integer NOT NULL,
	"start_on" date,
	"end_on" date
);
--> statement-breakpoint
CREATE TABLE "entity" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" "entity_kind" NOT NULL,
	"sport_id" text NOT NULL,
	"display_name" text NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"summary" text,
	"removed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "entity_image" (
	"entity_id" text NOT NULL,
	"asset_id" text NOT NULL,
	"role" text NOT NULL,
	CONSTRAINT "entity_image_entity_id_asset_id_pk" PRIMARY KEY("entity_id","asset_id")
);
--> statement-breakpoint
CREATE TABLE "fact_source" (
	"fact_type" "fact_type" NOT NULL,
	"fact_id" text NOT NULL,
	"source_id" text NOT NULL,
	"role" "source_role" NOT NULL,
	"locator" text,
	"verified_by" text,
	"verified_on" date,
	CONSTRAINT "fact_source_fact_type_fact_id_source_id_role_pk" PRIMARY KEY("fact_type","fact_id","source_id","role")
);
--> statement-breakpoint
CREATE TABLE "honour" (
	"id" text PRIMARY KEY NOT NULL,
	"sport_id" text NOT NULL,
	"category" "honour_category" NOT NULL,
	"tier" integer NOT NULL,
	"removed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "honour_lineage" (
	"from_honour_id" text NOT NULL,
	"to_honour_id" text NOT NULL,
	"kind" "lineage_kind" NOT NULL,
	"counts_toward" boolean NOT NULL,
	CONSTRAINT "honour_lineage_from_honour_id_to_honour_id_pk" PRIMARY KEY("from_honour_id","to_honour_id")
);
--> statement-breakpoint
CREATE TABLE "honour_name_period" (
	"id" serial PRIMARY KEY NOT NULL,
	"honour_id" text NOT NULL,
	"name" text NOT NULL,
	"from_year" integer,
	"to_year" integer
);
--> statement-breakpoint
CREATE TABLE "membership" (
	"id" serial PRIMARY KEY NOT NULL,
	"person_id" text NOT NULL,
	"team_id" text NOT NULL,
	"from_year" integer NOT NULL,
	"to_year" integer
);
--> statement-breakpoint
CREATE TABLE "person" (
	"entity_id" text PRIMARY KEY NOT NULL,
	"full_name" text NOT NULL,
	"born_on" date NOT NULL,
	"died_on" date,
	"nationality" text NOT NULL,
	"position" text,
	"retired" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source" (
	"id" text PRIMARY KEY NOT NULL,
	"publisher" text NOT NULL,
	"title" text NOT NULL,
	"url" text NOT NULL,
	"retrieved_on" date NOT NULL,
	"licence" text
);
--> statement-breakpoint
CREATE TABLE "sport" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"parent_id" text
);
--> statement-breakpoint
CREATE TABLE "team" (
	"entity_id" text PRIMARY KEY NOT NULL,
	"team_kind" "team_kind" NOT NULL,
	"country" text,
	"city" text,
	"founded_on" date
);
--> statement-breakpoint
CREATE TABLE "team_manager_period" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" text NOT NULL,
	"name" text NOT NULL,
	"role" text NOT NULL,
	"from_year" integer NOT NULL,
	"to_year" integer
);
--> statement-breakpoint
CREATE TABLE "team_name_period" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" text NOT NULL,
	"name" text NOT NULL,
	"from_year" integer,
	"to_year" integer
);
--> statement-breakpoint
CREATE TABLE "trophy_design" (
	"id" text PRIMARY KEY NOT NULL,
	"honour_id" text NOT NULL,
	"name" text NOT NULL,
	"recipient_kind" "entity_kind" NOT NULL,
	"object_kind" "object_kind" NOT NULL,
	"placement" text NOT NULL,
	"valid_from" integer,
	"valid_to" integer,
	"removed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "win" (
	"id" text PRIMARY KEY NOT NULL,
	"edition_id" text NOT NULL,
	"recipient_entity_id" text NOT NULL,
	"representing_team_id" text,
	"result" text NOT NULL,
	"status" "win_status" NOT NULL,
	"superseded_by_win_id" text,
	"note" text,
	"removed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "win_participant" (
	"win_id" text NOT NULL,
	"person_id" text NOT NULL,
	"role" text NOT NULL,
	"medal_status" text,
	CONSTRAINT "win_participant_win_id_person_id_pk" PRIMARY KEY("win_id","person_id")
);
--> statement-breakpoint
CREATE TABLE "win_status_event" (
	"id" text PRIMARY KEY NOT NULL,
	"win_id" text NOT NULL,
	"status" "win_status" NOT NULL,
	"occurred_on" date NOT NULL,
	"reason" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "asset_rights" ADD CONSTRAINT "asset_rights_asset_id_asset_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."asset"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "design_asset" ADD CONSTRAINT "design_asset_design_id_trophy_design_id_fk" FOREIGN KEY ("design_id") REFERENCES "public"."trophy_design"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "design_asset" ADD CONSTRAINT "design_asset_asset_id_asset_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."asset"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "edition" ADD CONSTRAINT "edition_honour_id_honour_id_fk" FOREIGN KEY ("honour_id") REFERENCES "public"."honour"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entity" ADD CONSTRAINT "entity_sport_id_sport_id_fk" FOREIGN KEY ("sport_id") REFERENCES "public"."sport"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entity_image" ADD CONSTRAINT "entity_image_entity_id_entity_id_fk" FOREIGN KEY ("entity_id") REFERENCES "public"."entity"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entity_image" ADD CONSTRAINT "entity_image_asset_id_asset_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."asset"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fact_source" ADD CONSTRAINT "fact_source_source_id_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "honour" ADD CONSTRAINT "honour_sport_id_sport_id_fk" FOREIGN KEY ("sport_id") REFERENCES "public"."sport"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "honour_lineage" ADD CONSTRAINT "honour_lineage_from_honour_id_honour_id_fk" FOREIGN KEY ("from_honour_id") REFERENCES "public"."honour"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "honour_lineage" ADD CONSTRAINT "honour_lineage_to_honour_id_honour_id_fk" FOREIGN KEY ("to_honour_id") REFERENCES "public"."honour"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "honour_name_period" ADD CONSTRAINT "honour_name_period_honour_id_honour_id_fk" FOREIGN KEY ("honour_id") REFERENCES "public"."honour"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membership" ADD CONSTRAINT "membership_person_id_entity_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."entity"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membership" ADD CONSTRAINT "membership_team_id_entity_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."entity"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person" ADD CONSTRAINT "person_entity_id_entity_id_fk" FOREIGN KEY ("entity_id") REFERENCES "public"."entity"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team" ADD CONSTRAINT "team_entity_id_entity_id_fk" FOREIGN KEY ("entity_id") REFERENCES "public"."entity"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_manager_period" ADD CONSTRAINT "team_manager_period_team_id_entity_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."entity"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_name_period" ADD CONSTRAINT "team_name_period_team_id_entity_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."entity"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trophy_design" ADD CONSTRAINT "trophy_design_honour_id_honour_id_fk" FOREIGN KEY ("honour_id") REFERENCES "public"."honour"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "win" ADD CONSTRAINT "win_edition_id_edition_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."edition"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "win" ADD CONSTRAINT "win_recipient_entity_id_entity_id_fk" FOREIGN KEY ("recipient_entity_id") REFERENCES "public"."entity"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "win" ADD CONSTRAINT "win_representing_team_id_entity_id_fk" FOREIGN KEY ("representing_team_id") REFERENCES "public"."entity"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "win_participant" ADD CONSTRAINT "win_participant_win_id_win_id_fk" FOREIGN KEY ("win_id") REFERENCES "public"."win"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "win_participant" ADD CONSTRAINT "win_participant_person_id_entity_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."entity"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "win_status_event" ADD CONSTRAINT "win_status_event_win_id_win_id_fk" FOREIGN KEY ("win_id") REFERENCES "public"."win"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "edition_honour_idx" ON "edition" USING btree ("honour_id");--> statement-breakpoint
CREATE INDEX "entity_featured_idx" ON "entity" USING btree ("is_featured");--> statement-breakpoint
CREATE INDEX "fact_source_fact_idx" ON "fact_source" USING btree ("fact_type","fact_id");--> statement-breakpoint
CREATE INDEX "membership_person_idx" ON "membership" USING btree ("person_id");--> statement-breakpoint
CREATE INDEX "win_recipient_idx" ON "win" USING btree ("recipient_entity_id");--> statement-breakpoint
CREATE INDEX "win_participant_person_idx" ON "win_participant" USING btree ("person_id");