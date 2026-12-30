CREATE TABLE "active_day" (
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	CONSTRAINT "active_day_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
ALTER TABLE "active_day" ADD CONSTRAINT "active_day_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "active_day_day_idx" ON "active_day" USING btree ("day");