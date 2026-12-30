import { betterAuth } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { recordActiveDay, tables } from "@champions/db";
import { getDb } from "./db";
import { todayInLondon } from "./london-date";
import { consume, LIMITS } from "./rate-limit";
import { storedDataHooks } from "./stored-data";

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

/**
 * Both the header's check in the browser and `currentUser` ask for the session, so this sees every
 * signed-in visit. Counting must never stop someone using the site, so a failure is only logged.
 */
const countActiveUser = createAuthMiddleware(async (ctx) => {
  const userId = ctx.path === "/get-session" ? ctx.context.session?.user.id : undefined;
  if (!userId) return;
  try {
    await recordActiveDay(getDb(), userId, todayInLondon());
  } catch (error) {
    console.error("[activity] not recorded:", error);
  }
});

/** False until the Google Cloud client is set up, in which case sign-in buttons explain why. */
export const googleConfigured = Boolean(googleClientId && googleClientSecret);

function createAuth() {
  return betterAuth({
    // BETTER_AUTH_URL and BETTER_AUTH_SECRET are read from the environment.
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: {
        user: tables.user,
        session: tables.session,
        account: tables.account,
        verification: tables.verification,
      },
    }),
    socialProviders: googleConfigured
      ? {
          google: {
            clientId: googleClientId!,
            clientSecret: googleClientSecret!,
            // Lets someone with several Google accounts pick which one to use.
            prompt: "select_account",
          },
        }
      : {},
    emailAndPassword: { enabled: false },
    databaseHooks: storedDataHooks,
    hooks: { after: countActiveUser },
    // Better Auth's own stores would keep counts in memory, or visitors' addresses in the database.
    rateLimit: {
      enabled: true,
      customStorage: { consume },
      // The session check runs on every page view, so counting it would write to the database each time.
      customRules: { "/sign-in/*": LIMITS.signIn, "/get-session": false },
    },
    // Sign-in failures land on our own page rather than Better Auth's default one.
    onAPIError: { errorURL: "/sign-in" },
    telemetry: { enabled: false },
    // Must be last: lets server actions set cookies.
    plugins: [nextCookies()],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

/** Set up on first use, not on import: a build has no database to hand the adapter. */
export function getAuth() {
  return (instance ??= createAuth());
}

/** The signed-in user for this request, or null. */
export async function currentUser() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session?.user ?? null;
}
