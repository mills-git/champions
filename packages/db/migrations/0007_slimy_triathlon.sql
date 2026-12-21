CREATE TABLE "edition_highlight" (
	"edition_id" text NOT NULL,
	"youtube_id" text NOT NULL,
	"title" text NOT NULL,
	"channel" text NOT NULL,
	CONSTRAINT "edition_highlight_edition_id_youtube_id_pk" PRIMARY KEY("edition_id","youtube_id")
);
--> statement-breakpoint
ALTER TABLE "edition_highlight" ADD CONSTRAINT "edition_highlight_edition_id_edition_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."edition"("id") ON DELETE no action ON UPDATE no action;