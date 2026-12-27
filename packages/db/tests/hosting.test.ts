import { afterEach, describe, expect, it, vi } from "vitest";
import { usesPooler } from "../src/client";
import { emailSettingsFromEnv, sendWithResend } from "../src/digestEmail";
import { QuotaExceededError } from "../src/notifications";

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
  it("needs both the Resend key and a sender", () => {
    expect(emailSettingsFromEnv({})).toBeNull();
    expect(emailSettingsFromEnv({ RESEND_API_KEY: "re_test" })).toBeNull();
    expect(emailSettingsFromEnv({ RESEND_API_KEY: "re_test", DIGEST_FROM: "Champions <a@b.test>" })).toEqual({
      resendApiKey: "re_test",
      from: "Champions <a@b.test>",
    });
  });
});

describe("sendWithResend", () => {
  afterEach(() => vi.unstubAllGlobals());
  const email = { to: "fan@example.test", subject: "1 trophy update", text: "Hi", html: "<p>Hi</p>" };
  const settings = { resendApiKey: "re_test", from: "Champions <a@b.test>" };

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
