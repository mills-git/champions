import { databaseUrl } from "@champions/db";

/** Runs as a server starts, but not during a build: a production server with no database stops here. */
export function register() {
  databaseUrl();
}
