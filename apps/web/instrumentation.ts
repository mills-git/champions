/** Runs as a server starts, but not during a build: a production server with no database stops here. */
export async function register() {
  // Next.js also bundles this file for the Edge runtime, which can't load the database package.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { databaseUrl } = await import("@champions/db");
    databaseUrl();
  }
}
