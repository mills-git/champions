import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { describe, expect, it } from "vitest";
import { storedDataHooks } from "../lib/stored-data";

const TOKENS = {
  accessToken: "secret-access",
  refreshToken: "secret-refresh",
  idToken: "secret-id",
  accessTokenExpiresAt: new Date("2030-01-01"),
  refreshTokenExpiresAt: new Date("2030-01-01"),
};
const PICTURE = "https://example.test/ana.png";

/** Better Auth itself, writing to memory, so the hooks are run the way a sign-in runs them. */
async function signUp() {
  const store: Record<string, Record<string, unknown>[]> = { user: [], session: [], account: [], verification: [] };
  const auth = betterAuth({
    database: memoryAdapter(store),
    baseURL: "http://localhost:3100",
    secret: "a-test-secret-that-is-long-enough-to-pass",
    databaseHooks: storedDataHooks,
    telemetry: { enabled: false },
  });
  const { internalAdapter } = await auth.$context;

  const { user, account } = await internalAdapter.createOAuthUser(
    { name: "Ana", email: "ana@example.test", emailVerified: true, image: PICTURE },
    { providerId: "google", accountId: "google-ana", ...TOKENS },
  );
  await internalAdapter.createSession(user.id, false, { ipAddress: "203.0.113.7", userAgent: "Test browser" });
  return { store, internalAdapter, userId: user.id, accountId: account.id };
}

const stored = (store: unknown) => JSON.stringify(store);

describe("what signing in stores", () => {
  it("keeps the account and session, without tokens, picture, address or browser", async () => {
    const { store } = await signUp();

    expect(store.account).toMatchObject([{ accountId: "google-ana", accessToken: null, idToken: null }]);
    expect(store.session?.[0]?.token).toBeTruthy();
    for (const value of ["secret-", PICTURE, "203.0.113.7", "Test browser", "2030-01-01"]) {
      expect(stored(store)).not.toContain(value);
    }
  });

  it("stores none of them when a later sign-in or profile change brings them again", async () => {
    const { store, internalAdapter, userId, accountId } = await signUp();

    await internalAdapter.updateAccount(accountId, TOKENS);
    await internalAdapter.updateUser(userId, { image: PICTURE });

    expect(stored(store)).not.toContain("secret-");
    expect(stored(store)).not.toContain(PICTURE);
  });
});
