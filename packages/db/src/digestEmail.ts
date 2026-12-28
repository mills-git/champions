import { QuotaExceededError, redactEmails, type DigestBatch, type TrophyUpdate } from "./notifications";

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (text: string) => text.replace(/[&<>"']/g, (c) => ENTITIES[c]!);

export function profilePath(champion: { id: string; kind: "person" | "team" }) {
  return `/${champion.kind === "person" ? "players" : "teams"}/${champion.id}`;
}

/**
 * "won the Leagues Cup 2025 with Inter Miami", and who it's about, kept apart so a page or an
 * email can link the name.
 */
export function describeUpdate(update: Pick<TrophyUpdate, "honourName" | "label" | "result" | "winner" | "through">) {
  const honour = `${update.honourName} ${update.label}`;
  const placing = update.result === "winner" ? "won" : `took ${update.result} at`;
  return update.through
    ? { who: update.through, text: `${placing} the ${honour} with ${update.winner.displayName}` }
    : { who: update.winner, text: `${placing} the ${honour}` };
}

export type DigestEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
  headers: Record<string, string>;
};

export function renderDigest(batch: DigestBatch, siteUrl: string, unsubscribe: string): DigestEmail {
  const count = batch.updates.length;
  const subject = count === 1 ? "1 trophy update from Champions" : `${count} trophy updates from Champions`;
  const lines = batch.updates.map(describeUpdate);
  const firstName = batch.name.split(" ")[0] || batch.name;

  const text = [
    `Hi ${firstName},`,
    "",
    "New trophies for the champions you follow:",
    "",
    ...lines.map(({ who, text }) => `- ${who.displayName} ${text}`),
    "",
    `See them all: ${siteUrl}/inbox`,
    `To stop these emails, unsubscribe: ${unsubscribe}`,
  ].join("\n");

  const items = lines
    .map(
      ({ who, text }) =>
        `<li style="margin:0 0 10px"><a href="${siteUrl}${profilePath(who)}" style="color:#e8b84a">${escape(who.displayName)}</a> ${escape(text)}</li>`,
    )
    .join("\n");

  const html = `<!doctype html>
<html lang="en-GB">
<body style="margin:0;padding:24px;background:#050b1c;color:#f3efe3;font-family:Segoe UI,Arial,sans-serif">
<div style="max-width:560px;margin:0 auto">
<p style="margin:0 0 4px;color:#e8b84a;font-family:Georgia,serif;font-weight:600;letter-spacing:0.08em">CHAMPIONS</p>
<h1 style="margin:0 0 16px;font-family:Georgia,serif;font-size:26px;color:#f5dfa8">${escape(subject)}</h1>
<p>Hi ${escape(firstName)}, here's what's new for the champions you follow:</p>
<ul style="padding-left:20px">
${items}
</ul>
<p><a href="${siteUrl}/inbox" style="color:#e8b84a">See them all in your inbox</a></p>
<p style="color:#b4b9c9;font-size:13px"><a href="${escape(unsubscribe)}" style="color:#b4b9c9">Unsubscribe</a> from these emails.</p>
</div>
</body>
</html>`;

  // Together these give mail apps their own one-click unsubscribe button (RFC 8058).
  const headers = { "List-Unsubscribe": `<${unsubscribe}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };

  return { to: batch.email, subject, text, html, headers };
}

/** A complete .eml file, which Outlook, Apple Mail and Thunderbird open directly. */
export function toEml(email: DigestEmail, from: string, date: Date): string {
  const boundary = `champions-${date.getTime()}`;
  return [
    `From: ${from}`,
    `To: ${email.to}`,
    `Subject: ${email.subject}`,
    `Date: ${date.toUTCString()}`,
    "MIME-Version: 1.0",
    ...Object.entries(email.headers).map(([name, value]) => `${name}: ${value}`),
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=utf-8",
    "",
    email.text,
    "",
    `--${boundary}`,
    "Content-Type: text/html; charset=utf-8",
    "",
    email.html,
    "",
    `--${boundary}--`,
    "",
  ].join("\r\n");
}

export type EmailSettings = { resendApiKey: string; from: string; unsubscribeSecret: string };

/** Email settings from the environment, or null when sending, or signing unsubscribe links, isn't set up. */
export function emailSettingsFromEnv(env: Record<string, string | undefined> = process.env): EmailSettings | null {
  const resendApiKey = env.RESEND_API_KEY;
  const from = env.DIGEST_FROM;
  const unsubscribeSecret = env.BETTER_AUTH_SECRET;
  return resendApiKey && from && unsubscribeSecret ? { resendApiKey, from, unsubscribeSecret } : null;
}

/**
 * Sends one email through Resend's API. Throws if Resend refuses it, so the digest isn't marked
 * as sent and the next run tries again. The error never names the recipient.
 */
export async function sendWithResend(email: DigestEmail, settings: EmailSettings): Promise<void> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${settings.resendApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: settings.from,
      to: [email.to],
      subject: email.subject,
      html: email.html,
      text: email.text,
      headers: email.headers,
    }),
  });
  if (!response.ok) {
    const reply = await response.text();
    // Redacted before it's cut short, so half an address can't slip through.
    const message = `Resend refused the digest: ${response.status} ${redactEmails(reply).slice(0, 300)}`;
    if (/(daily|monthly)_quota_exceeded/.test(reply)) throw new QuotaExceededError(message);
    throw new Error(message);
  }
}
