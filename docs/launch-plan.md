# Launch plan: opening Champions to the public

The repo and the site will open to the public together, so that anyone can add champions and wins through `content/`. This plan gets there in 39 small sessions. Each stands alone, ends in one pull request or one finished checklist, and leaves `main` working.

This file holds the decisions and the brief for each session. It doesn't record status: the Champions Trello board does, with one card per session. It is deleted in E3, just before opening.

## Decisions

| Topic | Decision |
|---|---|
| Launch | Repo and site open together, with accounts |
| Licences | MIT for code and trophy design files; CC BY-SA 4.0 for content and our built trophy models. Portraits keep their own |
| Sourcing | One citable source is enough; a second is encouraged |
| History | A fresh repo with the same name and URL and a cleaned history. The current one becomes a private archive |
| Phase notes | Move the useful parts of `docs/phase-*-status.md`, then delete them |
| Spend | A domain only. Free hosting plans otherwise, so the site stays non-commercial |
| Trophy and name risk | Accepted, with a takedown contact and no paid legal review |
| Ways to contribute | Pull requests, plus GitHub issue forms for people who don't use git |
| Domain | `championscabinet.com`. The site keeps the name Champions |
| Contact | `contact@championscabinet.com`, forwarded by the registrar, with no paid mailbox |
| Email sending | From the subdomain `updates.championscabinet.com` |

## Working through it

- **Starting:** open a new session and give it the card's link. The `trello-card` skill covers moving the card and opening the pull request.
- **Order:** "Needs" lists the sessions that must be merged first. Anything else can be done in any order.
- **Extra work** found along the way becomes a new card rather than growing the current one.
- **Changed decisions** are updated here in the same pull request.
- **Every code session** passes the five CI checks, tests its new behaviour, and checks anything visible in the browser at desktop and phone size.

## A. Make content easy to contribute

### A1: Accept one source per fact

- **Do:** in `packages/content-schema/src/validate.ts`, drop the "lacks a primary and an independent source" warnings for wins, people and teams. Having no source stays an error for wins and becomes one for featured people and teams. Keep the `primary` and `independent` roles as information. State the new rule in `CLAUDE.md` and `docs/PLAN.md`.
- **Done when:** `pnpm content:check` falls from 1,158 warnings to a handful, and the docs agree with the code.
- **Needs:** nothing.

### A2: Let content state its totals

- **Why:** real totals are hard-coded in `packages/content-schema/tests/content.test.ts`, so adding a win means editing TypeScript.
- **Do:** add an optional `totals:` list to the wins files: who, an optional honour, the count and its source. `validateContent` compares it with the expanded wins. Allow for both direct wins and team wins a player took part in. Move the football totals over.
- **Done when:** a wrong total says something like "expected 47, found 48; update the total or check the win", and no plain football totals remain in the test file.
- **Needs:** nothing.

### A3: Move the other sports' totals

- **Do:** move the tennis, basketball, American football, golf and chess totals into the wins files. Keep the tests for edge cases, such as shared titles and renamed competitions.
- **Done when:** adding a win to any champion never needs a TypeScript edit.
- **Needs:** A2.

### A4: Flags for every country

- **Do:** `packages/content-schema/src/countries.ts` lists 14 countries. Cover every country and UK nation that `flag-icons` supports, using plain English names.
- **Done when:** a champion from any of them passes `content:check` and shows a flag.
- **Needs:** nothing.

### A5: Split the sources file by sport

- **Do:** split `content/sources.yaml` into `content/sources/<sport>.yaml`. `readAll` in `packages/content-schema/src/load.ts` already reads folders, so only its path changes, plus the fixtures and any docs that name the file.
- **Done when:** the same sources load as before, and pull requests for two sports no longer conflict.
- **Needs:** nothing.

### A6: Show every content error at once

- **Do:** loading stops at the first invalid file. Collect the errors from every file, name the file in each, and print them as GitHub annotations when running in Actions.
- **Done when:** two broken files give two clear errors on the pull request.
- **Needs:** nothing.

### A7: Stop new warnings

- **Do:** report sources that nothing cites, and fail `content:check` when warnings go beyond a small committed allowance for the known ones, such as the Davis Cup squad years.
- **Done when:** CI fails if a pull request adds a warning.
- **Needs:** A1, A5.

### A8: Write the inclusion rules

- **Do:** write `content/README.md`: who qualifies, what tiers 1 to 3 mean in each sport, what is left out, and how shared, split, renamed, vacated and disputed titles are handled. Phase notes 1, 4, 6 and 7 hold the choices made so far. The maintainer decides the rules.
- **Starting proposal:** adult professionals and professional teams with at least one tier 1 honour. New sports, regions and trophy models start with an issue. New honours use the existing stand-in trophies, so nobody needs Blender.
- **Done when:** a newcomer can tell whether a champion or an honour belongs.
- **Needs:** A1.

## B. Contributor docs

### B1: Add the licences

- **Do:** add `LICENSE` (MIT), `content/LICENSE` (CC BY-SA 4.0) and `NOTICE.md`, which says what covers what: code, content, the models in `apps/web/public/trophies`, each portrait, and flag-icons. Make no claim over trophy names or marks.
- **Done when:** every kind of file has a clear licence.
- **Needs:** nothing.

### B2: Write the contributing guide

- **Do:** write `CONTRIBUTING.md` with three ways in: fill in a form; edit YAML with only Node and pnpm; or run the full site. Give worked examples for adding a win and adding a champion. Cover testing on a real phone, that contributions are accepted under the project's licences, and that replies may take a week.
- **Done when:** following the examples exactly passes `pnpm content:check`, without Docker.
- **Needs:** A1 to A8, B1.

### B3: Add the GitHub forms

- **Do:** issue forms for a missing win, a correction, a new champion and a bug; a pull request template with a sources checklist; and a `SECURITY.md` that uses GitHub's private vulnerability reporting.
- **Done when:** every content form asks for a link to a source.
- **Needs:** nothing.

### B4: Document the asset pipeline

- **Do:** write `tools/asset-pipeline/README.md` from phase notes 2 and 4: how a trophy is built, reviewed and approved, and what was learned. Give a clear message when Blender isn't at the default Windows path in `src/blender.ts`.
- **Done when:** someone on macOS or Linux knows to set `BLENDER_PATH`.
- **Needs:** nothing.

### B5: Delete the phase notes

- **Do:** check that everything useful in `docs/phase-*-status.md` has moved, then delete all eight. Add the unfinished work to E4's card, such as older phones, baked lighting and missing trophy models. Fix the links in `CLAUDE.md` and `docs/deployment.md`.
- **Done when:** no links break and nothing useful is lost.
- **Needs:** A8, B2, B4.

### B6: Rewrite the plan and deployment docs

- **Do:** rewrite `docs/PLAN.md` and `docs/deployment.md` for public readers and any maintainer. Mark the Trello skill as for maintainers only.
- **Done when:** no personal paths, devices or "private build" wording is left in the repo.
- **Needs:** B5.

### B7: Rewrite the README

- **Do:** say what Champions is, with screenshots, a quick start for Windows, macOS and Linux, and how to contribute.
- **Done when:** a newcomer reaches a running site from the README alone.
- **Needs:** B2.

## C. Make the site safe to open

### C1: Add the public switch

- **Do:** `SITE_PUBLIC=true` skips the password in `apps/web/proxy.ts` and lifts `noindex` in `app/layout.tsx` and `next.config.ts`. Without it, a missing password in production must still return 503.
- **Done when:** off behaves as now, on opens the site, and preview deployments always stay gated.
- **Needs:** nothing.

### C2: Prepare for search and sharing

- **Do:** add `robots.ts`, `sitemap.ts`, page descriptions and share images.
- **Done when:** only a public site can be indexed, and a shared profile link shows a proper preview.
- **Needs:** C1.

### C3: Cache the homepage

- **Why:** the homepage queries the database on every visit, which could use up the free database plan.
- **Do:** cache the champion data in `apps/web/app/page.tsx`, and load who the visitor follows after the page, as profiles already do. "On this day" must still change at midnight in London.
- **Done when:** a signed-out visit makes no database query once the page is cached.
- **Needs:** nothing.

### C4: Refresh pages after a content sync

- **Do:** profiles are cached for an hour. Have the content sync workflow tell the site to refresh, through a route protected by a secret.
- **Done when:** a merged win shows on the site within about a minute of the sync.
- **Needs:** C3.

### C5: Turn on the public idol rules

- **Do:** switch `apps/web/lib/idols.ts` to `PUBLIC_RULES`, with a 3-day wait between changes and no minimum number of votes, and check what people are told.
- **Done when:** the rules are in force, rankings show from the first counted vote, and people are told about the 3-day and 24-hour rules.
- **Needs:** nothing.

### C6: Make digests reliable

- **Do:** in `packages/db/src/notifications.ts`, one failed email stops everyone else's digest. Carry on past failures, stay within the email plan's 100 a day, and keep email addresses out of the error logs in `digestEmail.ts`.
- **Done when:** tests cover a failure in the middle of a run and the daily limit.
- **Needs:** nothing.

### C7: Make the digest opt-in

- **Do:** turn the daily digest off by default, including for existing users, and add a one-click unsubscribe link and header.
- **Done when:** nobody gets an email they didn't ask for.
- **Needs:** C6.

### C8: Delete my account

- **Do:** add an account page with a delete button and a confirmation. User tables already cascade on delete.
- **Done when:** a test shows that nothing about the user remains.
- **Needs:** nothing.

### C9: Download my data

- **Do:** add a download to the account page, covering everything held about the user.
- **Done when:** a test fails if a new user table is left out.
- **Needs:** C8.

### C10: State the minimum age

- **Do:** say at sign-in that users must be 13 or over, storing nothing.
- **Done when:** the sign-in page and signed-out prompts say so.
- **Needs:** nothing.

### C11: Keep less data

- **Do:** clear out expired sessions in the daily job, and stop storing Google tokens the site doesn't use.
- **Done when:** sign-in still works, and old rows and tokens are gone.
- **Needs:** nothing.

### C12: Limit repeated requests

- **Do:** rate-limit sign-in and account actions. Keep the counts in the database, because hosted functions don't share memory.
- **Done when:** repeated requests are refused with a clear message.
- **Needs:** nothing.

### C13: Add the footer, About and Credits

- **Do:** add a footer to every page except the cabinet, with About (unofficial, not endorsed by anyone), Credits, a takedown contact, "Report a mistake" and "Improve this page".
- **Done when:** each profile links to its own YAML file and the right issue form.
- **Needs:** B3.

### C14: Load YouTube only after a click

- **Do:** show our own 16:9 poster, and swap in the player, already playing, only when it's pressed. The poster has the site's navy and gold look, our still picture of the trophy (`TrophyStill.tsx`), the video's title, a large play button, and the channel with "Plays from YouTube" in small text. Use one poster for the edition pages, which load the player straight away today, and the cabinet's `PanelVideo.tsx`, which has a plain button.
- **Don't** use YouTube's thumbnails. Loading them contacts Google before the click, and copying them means using photos and footage we have no rights to.
- **Done when:** no request reaches YouTube or Google before the click, the page doesn't jump when the player appears, the poster works by keyboard, and it looks right on a phone and in the cabinet panel.
- **Needs:** nothing.

### C15: Write the privacy notice

- **Do:** say what is stored, why, for how long, who else handles it, how to download or delete it, and that users must be 13 or over. Give `contact@championscabinet.com` for questions.
- **Done when:** it matches what the site really stores and sends.
- **Needs:** C7 to C12, C14.

## D. Move to the new repo

Finish or close all other work before D3, because every commit hash changes.

### D1: Choose the name and domain

- **Do (maintainer):** search the UKIPO, EUIPO and USPTO registers for the name, buy the domain, set up the contact address and verify the domain with the email service. This can start at any time.
- **Done when:** a test email arrives from the domain.
- **Needs:** nothing.

### D2: Rehearse the history clean-up

- **Do:** on a throwaway clone, script `git filter-repo` to replace the personal author email with the GitHub no-reply one, strip `(#NN)` from commit titles so they don't link to unrelated pull requests, and drop the phase notes from every commit. Update the hashes in `.git-blame-ignore-revs`.
- **Done when:** gitleaks and a search of every commit find nothing personal, and the five CI checks pass on the result.
- **Needs:** B5, B6.

### D3: Cut over to the new repo

- **Do (with the maintainer):** rename the current repo to a private archive, create the new one as private, push only the cleaned `main`, clone it afresh and retire old worktrees. Turn on GitHub's email privacy setting.
- **Done when:** CI passes in the new repo.
- **Needs:** all of A, B and C, and D2.

### D4: Reconnect the hosting

- **Do (mostly the maintainer):** connect Vercel to the new repo with Git Fork Protection on and no production secrets in Preview. Recreate the `production` environment on GitHub with its secrets, limited to `main`.
- **Then move to the domain:**
  1. Add `championscabinet.com` in Vercel and its DNS records in Namecheap. Keep Namecheap's nameservers and the mail records, or forwarding and sending break.
  2. Update `BETTER_AUTH_URL` in Vercel and `SITE_URL` in the GitHub `production` environment.
  3. Add the new origin and redirect URI to the Google client.
  4. Redeploy, then check sign-in and the links in a digest.
- **Done when:** the site deploys and a quiet content sync succeeds.
- **Needs:** D1, D3.

## E. Launch

### E1: Run the pre-launch checks

- **Do:** Lighthouse on mobile, a keyboard-only cabinet visit, a takedown of one model and one portrait, and every account flow. The maintainer looks over the trophy contact sheet, because every model is still `draft`.
- **Done when:** performance is 90 or more, and everything else passes or has its own card.
- **Needs:** D4.

### E2: Rehearse contributing

- **Why:** there is nobody to invite yet, so a stand-in newcomer tests the instructions now, and real people do after opening.
- **Do:** have an agent with no knowledge of the project add a win from a fresh clone, once following the written guide and once with the content skill. Break the content on purpose and read each error. The maintainer files a form, and it becomes a pull request using only what the form says.
- **Done when:** the stand-in finishes without help, and anything that tripped it up is fixed or has a card.
- **Needs:** D4.

### E3: Open the repo and the site

- **Do (with the maintainer), in this order:**
  1. Move Google sign-in to production, and check whether the ICO fee applies using its self-assessment.
  2. Delete this file and the links to it.
  3. Make the repo public. Straight away, protect `main`, require approval for first-time contributors' workflows, and turn on secret scanning, push protection, Dependabot alerts and private vulnerability reporting.
  4. Set `SITE_PUBLIC=true` and redeploy.
- **Done when:** a signed-out stranger can browse, and a test pull request from a fork can't reach secrets. GitHub allows one free account each, so fork into a free organisation you own.
- **Needs:** E1, E2.

### E4: Seed good first issues

- **Do:** file 10 to 15: second sources, missing edition dates, portraits for the 13 players without one, new champions in rugby and darts, and the unfinished work listed in B5.
- **Done when:** each can be done without asking a maintainer.
- **Needs:** E3.

### E5: Promote it

- **Do:** first have at least one contribution from someone else, asking a person to try if none has arrived. Then, after a quiet week, make a short cabinet video, then post to Show HN, the three.js community and sports data forums, checking each one's self-promotion rules. Watch database and hosting usage.
- **Done when:** the posts are live and usage is within the free plans.
- **Needs:** E4.

## Risks accepted

- **Trophy designs and the name** launch without a legal review.
- **Merging is publishing.** A recent win notifies followers and can't be recalled, so check its source before merging.
- **Review time.** Every contribution needs a maintainer.

This plan flags legal points but isn't legal advice.
