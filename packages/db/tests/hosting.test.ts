import { afterEach, describe, expect, it, vi } from "vitest";
import { usesPooler } from "../src/client";
import { emailSettingsFromEnv, renderDigest, sendWithResend, toEml } from "../src/digestEmail";
import { QuotaExceededError } from "../src/notifications";
import { unsubscribeUrl, unsubscribeUserId } from "../src/unsubscribe";

describe("usesPooler", () => {
  it("spots a pooled hosted address and leaves local ones alone", () => {
    expect(usesPooler("postgresql://u:p@ep-cool-name-123-pooler.eu-west-2.aws.neon.tech/db?sslmode=require")).toBe(
      true,
    );
    expect(usesPooler("postgresql://u:p@ep-cool-name-123.eu-west-2.aws.neon.tech/db?sslmode=require")).toBe(false);
    expect(usesPooler("postgres://champions:champions_dev@localhost:5433/champions")).toBe(false);
    expect(usesPooler("not a url")).toBe(false);
  });
});

describe("email settings", () => {
  it("needs the Resend key, a sender and a secret for unsubscribe links", () => {
    expect(emailSettingsFromEnv({})).toBeNull();
    expect(emailSettingsFromEnv({ RESEND_API_KEY: "re_test" })).toBeNull();
    const env = { RESEND_API_KEY: "re_test", DIGEST_FROM: "Champions <a@b.test>" };
    expect(emailSettingsFromEnv(env)).toBeNull();
    expect(emailSettingsFromEnv({ ...env, BETTER_AUTH_SECRET: "s3cret" })).toEqual({
      resendApiKey: "re_test",
      from: "Champions <a@b.test>",
      unsubscribeSecret: "s3cret",
    });
  });
});

describe("unsubscribe links", () => {
  const url = unsubscribeUrl("https://champions.test", "user 1", "s3cret");
  const params = new URL(url).searchParams;

  it("names the user it was signed for, and no address", () => {
    expect(unsubscribeUserId(params, "s3cret")).toBe("user 1");
    expect(url).not.toContain("@");
  });

  it("rejects a changed user, a missing signature and another secret", () => {
    expect(unsubscribeUserId(new URLSearchParams({ u: "user 2", t: params.get("t")! }), "s3cret")).toBeNull();
    expect(unsubscribeUserId(new URLSearchParams({ u: "user 1" }), "s3cret")).toBeNull();
    expect(unsubscribeUserId(params, "other")).toBeNull();
  });

  it("goes in the email's body and headers", () => {
    const batch = { userId: "user 1", name: "Ana Fan", email: "ana@example.test", updates: [] };
    const email = renderDigest(batch, "https://champions.test", url);
    expect(email.text).toContain(url);
    expect(email.html).toContain(`href="${url.replace("&", "&amp;")}"`);
    expect(email.headers).toEqual({
      "List-Unsubscribe": `<${url}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
    expect(toEml(email, "a@b.test", new Date(0))).toContain(`\r\nList-Unsubscribe: <${url}>\r\n`);
  });
});

describe("sendWithResend", () => {
  afterEach(() => vi.unstubAllGlobals());
  const email = {
    to: "fan@example.test",
    subject: "1 trophy update",
    text: "Hi",
    html: "<p>Hi</p>",
    headers: { "List-Unsubscribe": "<https://champions.test/stop>" },
  };
  const settings = { resendApiKey: "re_test", from: "Champions <a@b.test>", unsubscribeSecret: "s3cret" };

  it("posts the email to Resend", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await sendWithResend(email, settings);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_test");
    expect(JSON.parse(init.body as string)).toMatchObject({
      to: ["fan@example.test"],
      from: settings.from,
      subject: email.subject,
      headers: email.headers,
    });
  });

  it("throws when Resend refuses, so the digest isn't marked as sent", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("domain not verified", { status: 403 })),
    );
    await expect(sendWithResend(email, settings)).rejects.toThrow("403");
  });

  it("keeps email addresses out of the error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(`{"message":"You can't send to ${email.to}"}`, { status: 403 })),
    );
    const error: Error = await sendWithResend(email, settings).then(
      () => new Error("sent"),
      (e) => e,
    );
    expect(error.message).toContain("You can't send to [email]");
    expect(error.message).not.toContain("@");
    expect(error).not.toBeInstanceOf(QuotaExceededError);
  });

  it.each(["daily_quota_exceeded", "monthly_quota_exceeded"])("says when the quota is used up: %s", async (name) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(`{"name":"${name}"}`, { status: 429 })),
    );
    await expect(sendWithResend(email, settings)).rejects.toBeInstanceOf(QuotaExceededError);
  });
});
