import { turnOffDigest, unsubscribeUserId } from "@champions/db";
import { getDb } from "../../../lib/db";
import { SITE_NAME } from "../../../lib/site";

/**
 * The unsubscribe link in digest emails. It sits outside the site password and needs no sign-in,
 * because the signature in the link says whose it is. Mail apps' own unsubscribe buttons POST here.
 */
export async function POST(request: Request) {
  const userId = linkUserId(request);
  if (!userId) return badLink();
  await turnOffDigest(getDb(), userId);
  return page(
    "You're unsubscribed",
    `<p>We won't email you the daily digest any more. You can turn it back on in your <a href="/inbox">inbox</a>.</p>`,
  );
}

/** Only asks, because mail scanners open links and mustn't unsubscribe anyone. */
export async function GET(request: Request) {
  if (!linkUserId(request)) return badLink();
  return page(
    "Stop the daily digest?",
    `<p>You'll still see trophy updates in your inbox on the site.</p>
<form method="post"><button type="submit">Unsubscribe</button></form>`,
  );
}

function linkUserId(request: Request): string | null {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    console.error("[unsubscribe] BETTER_AUTH_SECRET isn't set for this deployment");
    return null;
  }
  return unsubscribeUserId(new URL(request.url).searchParams, secret);
}

function badLink() {
  return page(
    "That link didn't work",
    `<p>Check you opened the whole link, or turn the digest off in your <a href="/inbox">inbox</a>.</p>`,
    400,
  );
}

/** A whole page of its own, so nothing here depends on getting past the site password. */
function page(title: string, body: string, status = 200) {
  const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | ${SITE_NAME}</title>
<style>
body { margin: 0; padding: 48px 24px; background: #050b1c; color: #f3efe3; font: 16px/1.5 Segoe UI, Arial, sans-serif; }
main { max-width: 480px; margin: 0 auto; }
h1 { font-family: Georgia, serif; color: #f5dfa8; }
a { color: #e8b84a; }
button { padding: 12px 24px; border: 0; border-radius: 6px; background: #e8b84a; color: #050b1c; font: inherit; font-weight: 600; cursor: pointer; }
button:focus-visible { outline: 3px solid #f3efe3; outline-offset: 2px; }
</style>
</head>
<body>
<main>
<h1>${title}</h1>
${body}
</main>
</body>
</html>`;
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex",
    },
  });
}
