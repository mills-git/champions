-- Clears what was saved before the site stopped keeping it. The columns stay, because Better Auth expects them.
UPDATE "account" SET "access_token" = NULL, "refresh_token" = NULL, "id_token" = NULL, "access_token_expires_at" = NULL, "refresh_token_expires_at" = NULL;--> statement-breakpoint
UPDATE "session" SET "ip_address" = NULL, "user_agent" = NULL;--> statement-breakpoint
UPDATE "user" SET "image" = NULL;
