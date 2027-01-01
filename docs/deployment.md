# Deploying Champions

This is for maintainers, or for anyone running their own copy. You don't need it to contribute: [CONTRIBUTING.md](../CONTRIBUTING.md) covers running the site on your own computer.

It puts the site on the internet at a fixed address. It starts behind a password and out of search engines, until you [open it to the public](#opening-the-site-to-the-public). It uses three free services:

| Service | What for | Free plan, as of December 2026 |
|---|---|---|
| [Vercel](https://vercel.com) Hobby | Runs the site and the daily job | Free. Daily scheduled jobs only, run at some point within the chosen hour. 1 million function calls and 100 GB of transfer a month |
| [Neon](https://neon.com) Free | The PostgreSQL database | Free for good, no card needed. 1 GB of storage and 100 compute-hours a month. It sleeps after 5 idle minutes and wakes on the next request, so the first page after a quiet spell is a little slower |
| [Resend](https://resend.com) Free (optional) | Emails the daily digest | 100 emails a day, 3,000 a month |

Plans change, so glance at each pricing page as you sign up. Expect about 30 minutes in all. Do the steps yourself, because they mean creating accounts and handling secrets. Never paste a secret into a chat, a commit or an issue.

## 1. Create the database (Neon)

1. Sign up at [neon.com](https://neon.com) and create a project called `champions`. Pick PostgreSQL 17, the version used locally, and the region closest to London that's offered.
2. On the project's dashboard, open **Connect**. You need two connection strings:
   - **Pooled.** Its host name contains `-pooler`. The site uses this one.
   - **Direct.** Turn pooling off to see it. Your computer uses this one to set up the tables.

## 2. Fill the database from your computer

You can skip this step if you'd rather let GitHub do it: set up [automatic content sync](#automatic-content-sync) below, then run the workflow by hand with **quiet** ticked. Doing it from your computer works just as well.

In a PowerShell terminal at the repository root, with the **direct** string in place of the placeholder. On macOS or Linux, write `DATABASE_URL="<direct connection string>" pnpm db:migrate` instead, and the same for the second command.

```powershell
$env:DATABASE_URL = "<direct connection string>"; pnpm db:migrate
```

```powershell
$env:DATABASE_URL = "<direct connection string>"; pnpm content:sync --quiet
```

`--quiet` loads every trophy as history, so nobody is notified about it. Close the terminal afterwards, so the hosted address isn't left set for later commands. Your local database is untouched.

## 3. Make the secrets

Run this three times and keep all the results somewhere safe, such as your password manager:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

One is the hosted site's `BETTER_AUTH_SECRET`; use a new one rather than your local one. The second is `CRON_SECRET`, and the third is `REVALIDATE_SECRET`, which lets [content sync](#automatic-content-sync) refresh the site. Also choose a new, strong `SITE_PASSWORD` for the hosted site.

## 4. Put the site on Vercel

1. Sign up at [vercel.com](https://vercel.com) with your GitHub account and choose the free Hobby plan.
2. Choose **Add New → Project**, and import the `champions` repository. Give Vercel access to it if asked.
3. Set **Project Name** to something like `champions`. Your address will be `https://<project name>.vercel.app`; check the exact one Vercel shows.
4. Set **Root Directory** to `apps/web`. Leave the framework (Next.js) and the build settings as they are.
5. Under **Environment Variables**, add:

   | Name | Value |
   |---|---|
   | `SITE_PASSWORD` | The new site password |
   | `DATABASE_URL` | Neon's **pooled** connection string |
   | `BETTER_AUTH_SECRET` | The first generated secret |
   | `BETTER_AUTH_URL` | `https://<your address>.vercel.app`, with no slash at the end |
   | `GOOGLE_CLIENT_ID` | Leave out for now. [Step 5](#5-let-google-sign-people-in-there) makes the live site's client and adds it |
   | `GOOGLE_CLIENT_SECRET` | The same: added in step 5 |
   | `CRON_SECRET` | The second generated secret |
   | `REVALIDATE_SECRET` | The third generated secret |

6. Choose **Deploy**.
7. Optional but worth it: in **Settings → Functions**, set the region to London if it's offered, or to whichever is nearest your Neon region. Then redeploy, so pages and the database talk over a short distance.

The daily job is set up automatically from `apps/web/vercel.json`. It sends notifications, and deletes expired sign-in sessions and rate limit counts. It runs once a day between 07:00 and 07:59 UTC, and you'll see it under **Settings → Cron Jobs**.

## 5. Let Google sign people in there

The live site gets its own Google Cloud project, apart from the one you use on your own computer. The local project stays as [Google sign-in setup](google-sign-in.md) describes it: in Testing mode, with only the `localhost` address. That way the live site never shares a client or its secret with anyone's computer.

1. In [Google Cloud](https://console.cloud.google.com), create a second project, named something like `Champions production`.
2. Set up its consent screen as in [step 2 of the sign-in setup](google-sign-in.md#2-set-up-the-consent-screen), with one difference: **anyone signing in can see the user support email**, so use a project address rather than a personal one.
3. Go to **Clients → Create client**. Choose **Web application** and name it something like `Champions web`. Add only the live site's address:
   - **Authorized JavaScript origins:** `https://<your address>.vercel.app`
   - **Authorized redirect URIs:** `https://<your address>.vercel.app/api/auth/callback/google`
4. Copy the **Client ID** and **Client secret**. In Vercel, add them as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` for the **Production** environment, then redeploy. Don't put them in `.env.local`.
5. Back in Google Cloud, go to **Audience** and choose **Publish app**, so the status is **In production**. Champions asks only for `openid`, `email` and `profile`, so there's no scope review.

Once published, there's no test-user list: any Google account can sign in, though the site password still limits who reaches the site until you [open it to the public](#opening-the-site-to-the-public).

## 6. Optional: email the daily digest

The digest is off until someone turns it on in their inbox. Without this step, the daily job still fills everyone's inbox on the site, and digests just wait, unsent and unmarked, until email is set up.

Every digest has an unsubscribe link that works without signing in or the site password. Links are signed with `BETTER_AUTH_SECRET`, so changing it breaks the ones in emails already sent.

The job sends at most 100 digests a day, the free plan's limit. Anyone left over, or whose email fails, is tried again on the next run; updates more than three days old stay in the inbox only.

1. Sign up at [resend.com](https://resend.com) and create an API key with sending access.
2. In Vercel, add `RESEND_API_KEY` (the key) and `DIGEST_FROM`, the sender, such as `Champions <digest@updates.yourdomain>`.
   - Sending to anyone needs a domain you own, verified in Resend. A `vercel.app` address can't be verified.
   - Resend [recommends a subdomain](https://resend.com/docs/add-a-domain), such as `updates.yourdomain`, to help emails arrive. Verify that exact subdomain, and send from an address on it.
   - Without your own domain, Resend's test sender (`onboarding@resend.dev`) should still reach your own account's email address. Resend's pricing pages don't spell this out, so check what its dashboard says when you sign up.
3. Redeploy, so the new settings take effect.

### Hearing when people sign up

The daily job can also email you when the site reaches a number of accounts. The email holds the count and nothing about anyone.

1. Set up email as above. Until then nothing is sent.
2. In Vercel, add `ALERT_EMAIL`, the address to tell, for the **Production** environment. With Resend's test sender, use your Resend account's own address.
3. It emails at 10 and 100 accounts. For other numbers, add `ALERT_MILESTONES`, such as `10,100,1000`.
4. Redeploy.

Each number is emailed once, up to a day after it's reached. If the site already has that many accounts, the next run sends it.

## A contact address

The About page and the takedown form give an address for private requests. It needs no paid mailbox: many registrars forward mail for free to an inbox you already have. Keep that inbox's address out of the repository. If you run your own copy, change `CONTACT_EMAIL` in `apps/web/lib/site.ts` and the address in `.github/ISSUE_TEMPLATE/takedown.yml`.

## Handling a takedown

**Hide it first.** Set `status: takedown` on the model in `content/assets/trophies.yaml`, or on the photo in `content/portraits.yaml`, and merge. After the content sync, cabinets, profiles, the home page and the credits stop showing it. A model is replaced by a generic stand-in.

**Then delete the file, if it must not be downloadable either.** In one pull request:

- **A photo:** delete its entry in `content/portraits.yaml` and its image in `apps/web/public/portraits/`.
- **A trophy model:** delete its entry in `content/assets/trophies.yaml`, its `.glb` and `.webp` files in `apps/web/public/trophies/`, and its design file in `tools/asset-pipeline/designs/`, so it isn't built again. If it's one of the home page trophies (`HERO_LINEUP` in `packages/cabinet-layout/src/hero.ts`), delete `apps/web/public/hero/hero-poster.webp` too, because that picture shows it.

The file stays in the git history. If it has to leave that too, the history must be rewritten.

## 7. Check it works

1. Open your address. It should ask for the site password.
2. Sign in with Google, on a computer and on a phone.
3. Follow a champion, then check your inbox page loads.
4. Run the daily job yourself, with your `CRON_SECRET` in place of the placeholder. It runs the real job, which is safe to repeat:

   ```powershell
   Invoke-RestMethod https://<your address>.vercel.app/api/cron/notifications -Headers @{ Authorization = "Bearer <CRON_SECRET>" }
   ```

   It should answer with the events, notifications and digests it handled, any account milestones it emailed, and the number of expired sessions, rate limit counts and old active days it deleted. "Unauthorised" means the secret doesn't match the one in Vercel. A change to `CRON_SECRET` there only takes effect after a redeploy.

Vercel lists the job under **Observability → Schedules → Cron Jobs**, the new home of what used to be **Settings → Cron Jobs**. Its **View Logs** button opens the runtime logs filtered to the job's path. Every run writes one line starting `[notifications]`: who called, and either the result or why it was refused. Vercel only runs the job on the production deployment.

## Seeing how the site is used

There are two sets of figures, and the [privacy notice](../apps/web/app/privacy/page.tsx) describes both.

**Visits, from Vercel Web Analytics.** In Vercel, open the project's **Analytics** tab, press **Enable**, then redeploy. It shows daily visitors, page views, referrers, countries and devices. It uses no cookies, so it can't count the same visitor across days. The Hobby plan includes 50,000 events a month, after which [collection pauses](https://vercel.com/docs/analytics/limits-and-pricing), and it has no custom events.

**Signed-in active users, from the database.** The site notes the date each time someone with an account visits, and the daily job deletes dates older than 13 months. To print the totals for today, the last 7 days and the last 30, put Neon's connection string in `DATABASE_URL` for one PowerShell window and run the report:

```powershell
$env:DATABASE_URL = Read-Host "Neon connection string" -MaskInput
```

```powershell
pnpm usage:report
```

Close the window afterwards. Without `DATABASE_URL`, the report reads your local database.

## Opening the site to the public

The site stays behind its password until `SITE_PUBLIC` is exactly `true`. That skips the site password and stops telling search engines to stay away. Signing in still works as before. The privacy notice at `/privacy` is readable either way, so Google's sign-in settings can link to it beforehand. It names this project's providers, so if you run your own copy, rewrite it (`apps/web/app/privacy/page.tsx`).

1. In Vercel, add `SITE_PUBLIC` with the value `true`, for the **Production** environment only.
2. Redeploy. Pages and headers can be fixed when the site is built, so the change isn't complete until then.

To close it again, remove the variable and redeploy.

Once the site is public, you can ask Google to verify its brand, so the sign-in screen shows the app's name and logo rather than only its domain. In the production project:

1. Use a domain you own. Google's guidance doesn't say whether a `vercel.app` address can pass.
2. Verify the domain in [Google Search Console](https://search.google.com/search-console) by adding the DNS TXT record it gives you, signed in with an account that is an owner or editor of the Google Cloud project.
3. In **Google Auth Platform → Branding**, enter the home page, the privacy policy (`https://<your domain>/privacy`) and the domain, then submit for verification. The home page must be readable without signing in and link to the privacy policy.

If you move to your own domain, change the origin and redirect URI on the production client to match, as well as `BETTER_AUTH_URL`.

The same switch decides what search engines see. Once it is on, `robots.txt` lets them in and `sitemap.xml` lists the profiles, competitions and editions; while it is off, `robots.txt` turns them away and the sitemap is empty. Share images are only reachable on a public site. Links in all of these start with `BETTER_AUTH_URL` (or `SITE_URL`, if set), so update it when the address changes, for instance to your own domain, and redeploy.

Preview deployments stay behind the password even if the variable reaches them. The site tells them apart by `VERCEL_ENV`, which Vercel provides while **Automatically expose System Environment Variables** is on, under **Settings → Environment Variables**. Scoping `SITE_PUBLIC` to Production covers you if it is ever off.

## Automatic content sync

A GitHub Actions workflow, `.github/workflows/content-sync.yml`, loads the content into the hosted database whenever a change to `content/` (or the code that loads it) reaches `main`. It checks the content first, applies any new database migrations, syncs, then tells the site to refresh its cached pages, so a new win shows within about a minute rather than an hour. Followers are notified of new wins, as with a normal sync. Two merges in quick succession queue rather than overlap.

One-time setup, in your repository on GitHub:

1. Go to **Settings → Environments → New environment** and create one called `production`.
2. In that environment, under **Environment secrets**, add `DATABASE_URL` with Neon's **direct** connection string (the one used in step 2). Paste it only into that field, never into a chat, a commit or an issue.
3. In the same environment, add the secret `REVALIDATE_SECRET`, with the same value as in Vercel. Under **Environment variables**, add `SITE_URL` with the site's address, such as `https://<your address>.vercel.app`. If the site was deployed before it had `REVALIDATE_SECRET`, add it in Vercel too and redeploy.
4. Merge this workflow to `main`, then open **Actions → Content sync → Run workflow** and tick **quiet**. That loads everything as history without notifying anyone, and proves the secret works.

Afterwards, check the run's log: it should say "Migrations applied." and "Synced … entities and … wins." Running it again is safe and reports no new wins. If the database secret is missing, the run stops with a clear error instead of touching anything.

The last step should say "Cached pages cleared." With neither `SITE_URL` nor `REVALIDATE_SECRET` set it only warns, and pages catch up within the hour. If it fails, the content has still synced: check that the two secrets match and `SITE_URL` is right, then run the workflow again. Syncing from your computer doesn't refresh the site.

Migrations run here too, but Vercel deploys code separately, so a migration can land a little before or after the code that uses it. That's fine for additions. For anything destructive, such as dropping a column, plan the order by hand.

## Dependency updates

Dependabot, GitHub's update bot, keeps the pinned versions moving. `.github/dependabot.yml` has it open pull requests on Monday mornings for packages and GitHub Actions, at least seven days after a release. React, three.js and Drizzle each arrive as a group, other minor and patch updates share one pull request, and other major updates come one at a time. Versions stay pinned exactly.

Security alerts and fixes don't come from that file. Switch them on once, in the repository on GitHub: under **Settings → Advanced Security**, enable **Dependency graph**, **Dependabot alerts** and **Dependabot security updates**. One moderate alert, [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99) for an old esbuild inside `drizzle-kit`, can be dismissed as a tolerable risk. It affects esbuild's development web server, which `drizzle-kit` doesn't run, and neither is part of the site.

A fix for a package that another package pulls in can fail, showing as a failed "Dependabot Updates" run under **Actions**. Update `pnpm-lock.yaml` by hand in that case, and check with `pnpm audit`.

Before merging one of these pull requests:

- A change to `pnpm-lock.yaml` also runs the [content sync](#automatic-content-sync) against the hosted database, and redeploys the site.
- For three.js or React, walk a cabinet in the browser, including on the `mid` tier.
- For Drizzle, check that CI's database tests pass and that `pnpm db:generate` creates no new migration.

## Updating it later

- **Code:** merging to `main` deploys automatically.
- **Content:** merging a content change to `main` syncs it automatically and notifies followers. To load wins as history instead, run **Actions → Content sync → Run workflow** with **quiet** ticked. Syncing from your computer, as in step 2, still works.
- **Trophy models:** run `pnpm asset --all` as usual and commit the files it changes in `apps/web/public`. They're committed because the hosted site can't run Blender. [The asset pipeline README](../tools/asset-pipeline/README.md) says how to set it up.
- **Preview deployments** of other branches get their own addresses. Google sign-in only works at the main address you registered.
