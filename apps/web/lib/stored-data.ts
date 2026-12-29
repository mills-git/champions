import type { BetterAuthOptions } from "better-auth";

/** Google's keys to the account. Signing in needs them once and the site never calls Google again. */
const NO_TOKENS = {
  accessToken: null,
  refreshToken: null,
  idToken: null,
  accessTokenExpiresAt: null,
  refreshTokenExpiresAt: null,
};

/** The profile picture link, which is never shown. */
const NO_PICTURE = { image: null };

/** Where a sign-in came from, which nothing reads. */
const NO_DEVICE = { ipAddress: null, userAgent: null };

const without = (blank: object) => async (data: object) => ({ data: { ...data, ...blank } });

/** Blanks what Better Auth would otherwise save but the site doesn't use. */
export const storedDataHooks: NonNullable<BetterAuthOptions["databaseHooks"]> = {
  account: { create: { before: without(NO_TOKENS) }, update: { before: without(NO_TOKENS) } },
  user: { create: { before: without(NO_PICTURE) }, update: { before: without(NO_PICTURE) } },
  session: { create: { before: without(NO_DEVICE) } },
};
