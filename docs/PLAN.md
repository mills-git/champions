# Champions: Project Plan

## Context

Champions is a brand-new web app: a social-style platform that showcases the trophies and achievements of famous sports people and teams, across all sports. Its signature feature is a 3D trophy cabinet for each player and team that users can walk around in.

The starting point is `the project overview`. Nothing has been built, and the code will live in the current working directory (empty, not yet a git repo). The aim of this plan is to turn the overview into a long-lived roadmap that one person can build part-time.

**Updated 2026-11-01:** the app is now built privately first, to see how far the features and functionality can go. See [Building privately](#building-privately).

**Updated 2026-12-27:** the repo and the site will open to the public together. The decisions and the work are in [launch-plan.md](launch-plan.md), which wins wherever this plan disagrees with it.

### Decisions made

| Area | Decision |
|---|---|
| Ambition | Built privately first. Now preparing to go public, with contributors adding to the content |
| Profiles | Curated professional players and teams only; users follow them, and can choose a player as their idol |
| 3D experience | Free-walk first person, on desktop and mobile |
| Trophy models | "Inspired originals": our own designs evoking each trophy, no logos, labelled factually. Swappable if licences are secured later |
| Modelling | AI generation plus scripts, run by Claude. No Blender skill required |
| 3D generator | Meshy, on a paid plan once a figurative model is needed. Tripo was reviewed and is the fallback |
| Imagery | No photos on the homepage (3D-led hero). Wikimedia Commons portraits on profiles, each verified and attributed |
| Stack | TypeScript, Next.js, React Three Fiber, PostgreSQL, object storage |
| Capacity | Solo, part-time. Timings assume about 10 hours a week |

### Changes from the overview

- **Match updates are deferred.** Followers get trophy updates first. Match updates need a fixture feed, so they come in Phase 7.
- **The first build covers 5 of the 8 sports.** The starting list has no rugby, darts or chess entities. The data model handles all 8 from day one, and the content comes in Phase 7.
- **Celebration photos are replaced for now.** The homepage uses cinematic 3D trophies, because standard editorial licences don't suit a permanent homepage.
- **Retired players get "On this day" items.** Jordan, Brady, Rice and Federer will never win again, so following them would otherwise be silent.
- **"Champions" is treated as a working title** until the checks below are done. It stays in one config value so a rename is cheap.

## Building privately

Private means the site sits behind a password, stays out of search engines and is shared only with people you choose.

**What this removes for now:**
- Legal review, name clearance and domain purchase
- Privacy and compliance paperwork, such as the DPIA, ICO fee and Children's Code work
- Vercel Pro, because the free Hobby plan suits a non-commercial private build
- Hosted services we don't need yet, because PostgreSQL can run locally in Docker
- Anti-abuse rules for idol rankings, which can be tested with seeded users

**What stays, because adding it later would be expensive:**
- Sources on every fact, and rights records on every model and image. Retrofitting these across 17 entities would be the costliest job if you later go public.
- Inspired-original trophies, so that no 3D work has to be thrown away.
- The fair use of names and portraits: no endorsement implied, and no crests or "official" wording.

Being private lowers the legal risk but doesn't remove it. Anyone with access is still a real viewer, so keep the list small.

## Blender MCP: how it fits

Yes, it helps, but as a workshop rather than the production line.

- **Scripts do the repeatable work.** `pnpm asset <slug>` runs headless Blender, so every trophy gets the same treatment and you never need to open the Blender interface.
- **Blender MCP is for experiments and one-off fixes.** Claude can look at a model from several angles and adjust it, and anything that works gets captured into the scripts.
- **Guardrails:** keep it on localhost, because its socket has no authentication and can run arbitrary Python. Start it only when needed, save work first and disable telemetry. Avoid its Sketchfab and `generate_3d` routes, which bypass our rights log.

Blender 5.2.3 is installed. The MCP is optional, because the scripts don't depend on it. Its docs don't confirm built-in decimation or glTF export, so Phase 2 uses Blender Python directly.

## Architecture

### Repo layout

pnpm workspace in the current working directory:

```text
apps/web                   Next.js App Router site
packages/db                Drizzle schema and migrations
packages/content-schema    Zod validation for curated content
packages/cabinet-layout    Deterministic room generator
packages/cabinet-viewer    React Three Fiber viewer
content/                   Curated YAML (entities, honours, wins, sources)
tools/asset-pipeline       Trophy generation and conform scripts
docs/                      This plan, decisions, legal notes
```

Raw 3D binaries live in object storage, not git.

### Stack

| Concern | Choice |
|---|---|
| Web | Next.js App Router, TypeScript |
| Rendering | ISR for profiles, cleared by the content sync, plus structured data for SEO |
| 3D | React Three Fiber on WebGLRenderer. Nothing here needs WebGPU |
| Scroll | GSAP ScrollTrigger |
| Database | PostgreSQL in Docker locally, Drizzle ORM. Neon (EU region) once it's hosted |
| Auth | Better Auth with Google sign-in. Magic links and Turnstile wait until before going public |
| Hosting | Local, then Vercel Hobby behind a password. Vercel Pro only if it goes public or commercial |
| Assets | Cloudflare R2 and CDN (no egress fees) |
| Email | Resend |

The private build can run at close to zero cost, plus Meshy in active months. A public launch was estimated at £40-70 a month. Confirm prices when subscribing.

### Data model

The core idea is to separate five things: the honour (identity), the design (physical object), the edition (occurrence), the win (fact) and the participant.

- **Entities:** `sport`, `entity` (person or team, with `is_featured`), `person`, `team`, `team_name_period`, `team_manager_period`, `membership`. Context teams such as PSG or Argentina exist without being featured.
- **Honours:** `honour`, `honour_name_period` (European Cup to Champions League), `honour_lineage` (rename, merge, split, and what counts toward totals), `edition`. Each honour has a `region` (who can enter it) and a `kind` (a competition, or an award given to a player).
- **Objects:** `trophy_design` with recipient kind, object kind and valid dates. One Super Bowl gives a team a Lombardi and a person a ring. The green jacket is an object kind. A redesign is a new dated row.
- **Facts:** `win` (edition, recipient, status of valid, vacated, disputed or shared, plus `representing_team` for individual awards), `win_participant` (how players inherit team trophies), `win_status_event` (append-only). Vacated wins leave the shelf and the counts but stay listed in neutral wording. Real Madrid's 15 European Cups are 15 `win` rows with one instanced design.
- **Provenance:** every fact links through `fact_source` to a `source`. Publishing needs at least one citable source, and a second, independent one is encouraged. The `primary` and `independent` roles are kept as information only.
- **Rights:** `asset` (draft, approved, retired, takedown), `asset_rights` (origin, tool, plan, terms snapshot, prompt, licence, attribution, expiry), `design_asset` (priority, so licensed models outrank inspired ones and a takedown falls back to a generic archetype), `entity_image`.
- **Users:** `idol_choice` (one per user), `idol_change_log`, `follow`, `domain_event`, `notification`, `notification_pref`, and `external_ref` for future data providers.

### Content workflow

- YAML in git is the source of truth, validated by Zod. Merging triggers an upsert with stable IDs, and git history is the audit trail.
- Sync never touches user tables, and it tombstones removed entities rather than deleting them.
- Wikidata (CC0) supplies candidates and official sources confirm them. TheSportsDB and SportsDataIO are skipped for now: the first has unverified commercial terms and the second is costly.
- An admin UI waits until there is a second editor.

### Walkable cabinet

Federer has about 103 titles and Real Madrid has well over 100 trophies, so room size can't scale with raw win counts.

- **Procedural rooms:** a deterministic function turns data into `cabinet/<slug>.<hash>.json` (rooms, transforms, per-tier URLs, collision segments), built from a modular kit. There are no bespoke rooms.
- **Scaling:** rooms scale with distinct designs. Rooms run in a line, grouped by tier, at most six stands each. Only the current and neighbouring rooms draw, and neighbours show one low-detail copy per trophy. Repeats use instancing, with up to 15 copies on desktop, 10 on mid-range phones and 5 on low-end ones. The plaque always gives the full count and years. Which honours are recorded, and their tiers, are set by the [inclusion rules](../content/README.md). Sparse cabinets get a compact room.
- **Collision:** 2D circle against wall segments at a fixed eye height, with no physics engine.
- **Lighting:** lightmaps are baked per kit module. Gold relies on a high-contrast studio environment map and baked contact shadows, with no realtime shadows or transmission glass.
- **Controls:** Pointer Lock and WASD on desktop, with a drag-look fallback. Left joystick and right-side look on touch. A "next trophy" teleport for keyboard users. No head bob.
- **Entrance:** a welcome hall in front of the first room carries the name and totals over its doorway. The camera holds on it, then walks in, framed by cinema bars that say so. Any key, click or tap skips this and does nothing else, and the normal controls appear on arrival. Reduced-motion visitors and trophy links get no intro.
- **Fallback:** the honours list is canonical HTML on every profile, and 3D is an enhancement.
- **Bundles:** three.js loads on the cabinet pages, and on a profile only when the visitor asks to look inside; until then profiles show still pictures. On the homepage an AVIF poster is the LCP element, the canvas loads after idle on capable devices, and low-tier devices get video.

Starting budgets, to be tuned in Phase 0:

| Tier | FPS | Triangles | Draw calls | Texture memory | DPR |
|---|---|---|---|---|---|
| Low phone | 30 | 100k | 80 | 96 MB | 1.25 |
| Mid phone | 30-60 | 250k | 120 | 192 MB | 1.5 |
| Desktop | 60 | 1M | 300 | 512 MB | 2, with bloom |

Assets are GLB with meshopt and KTX2. Hero models are at most 1.5 MB, standard models at most 400 KB, and the first room at most 10 MB.

### Asset pipeline

Glossy gold exposes lumpy AI meshes, and most trophies are lathe shapes, so AI generation is used only where it's needed.

1. **Define:** `design.yaml` holds method, archetype, real height and prompt.
2. **Generate:** cups and plates come from headless Blender Python. Figurative shapes come from the Meshy API using text prompts only, never real trophy photos.
3. **Conform:** headless Blender handles cleanup, decimation, LODs, scale and origin.
4. **Unify:** discard AI albedo and apply shared gold, silver and enamel materials. This is the main source of visual consistency.
5. **Optimise:** glTF Transform.
6. **Gate:** glTF Validator plus triangle, texture, material, height, origin and size checks.
7. **Review:** turntable contact sheet in a fixed HDRI, plus a human no-logos check.
8. **Publish:** content-hashed R2 key and a manifest linked to `trophy_design`.
9. **Still image:** a `.webp` render of each model is committed beside it, under the same hash and rights record, for pages that show a trophy without live 3D. `pnpm asset --stills` redraws them all.

### Notifications

Publishing a win writes a `domain_event` in the same transaction. A cron job fans it out idempotently to followers, who get an in-app inbox and, if they ask for it, a daily digest with a one-click unsubscribe. Historical imports set `suppress_notifications`. Updates depend on curation and may lag by days, so the product calls them "trophy updates".

## Roadmap

Each phase ends in something usable. Phase 0 tests the riskiest assumption first.

| Phase | Time | Outcome | Done when |
|---|---|---|---|
| **0 Spike** | 3 wks | One room, three trophies, joystick, testable over home Wi-Fi | 30fps for 5 minutes with no crash on a real phone. No longer blocks Phase 1, but do it early, because a failure would reshape Phase 3 |
| **1 Data** | 3 wks | Schema, YAML sync, Messi and Real Madrid profiles behind a password | Fixtures pass for the awkward cases plus one rugby, darts and chess case; Lighthouse mobile 90+; hours per entity measured |
| **2 Pipeline** | 3 wks | 10 trophies through one command | Gates enforced; contact sheet looks like one family |
| **3 Cabinet** | 4 wks | Generator, wings, fallback | Federer-scale and 100+ win cabinets meet budgets; keyboard path works |
| **4 Full app** | 5 wks | Homepage, discovery and all 17 entities, behind the password | Every entity has a working profile and cabinet; every fact has a source |
| **5 Idols** | 2 wks | Accounts, Sporting Idol, rankings | Rankings work correctly with seeded test users |
| **6 Follows** | 2 wks | Inbox, digest, "On this day" | A test win notifies once; backfill notifies nobody |
| **7 Expansion** | Open | Rugby, darts, chess, match updates and any new ideas | Picked by what proves most interesting; each idea gets its own small phase |

That is about 22 weeks to the end of Phase 6, or about 5 months at 10 hours a week. Expect slippage, since curation hours are unmeasured until Phase 1.

Going public has its own plan, in [launch-plan.md](launch-plan.md).

**Deferred beyond this plan:** comments, user-made content, a native app, an admin UI, bespoke rooms and live data.

## Risks

### Could change the plan

- **Phone performance fails.** Stop and review together. Cut density first, and keep free-walk unless you decide otherwise.
- **Curation doesn't scale.** If Phase 1 shows too many hours per entity, cut to tier-1 honours.
- **Meshy doesn't suit.** Follow the checklist in `docs/legal/meshy-terms.md` before generating anything. If its quality or terms don't work out, Tripo is the fallback. Purely AI-made models may also get thin copyright protection.

### While building privately

- **Personality rights:** Commons licences clear copyright, not likeness. Michael Jordan has won damages over a supermarket ad. Imply no endorsement, keep portraits out of ads and sponsorship, and use no crests or "official" wording.
- **Accuracy:** neutral wording on vacated titles and visible sources. No bulk scraping, because of database rights.
- **Access:** keep the password on, keep search indexing off and don't hand the link around.

### Before going public

- **Legal review:** evoking a distinctive sculptural trophy can still count as copying, and the World Cup and Ballon d'Or are the most exposed. Get a solicitor's review. Generic archetypes are the fallback.
- **Name:** "Champions" is descriptive and sits close to UEFA's marks. No on-point dispute was found. Search UKIPO, EUIPO and USPTO, then check domains.
- **Privacy (assumes a UK operator):** minimal data, EU hosting, DPIA, privacy notice, ICO fee, self-serve export and delete, PECR-compliant cookies and email. Consider a limited company.
- **Children:** require 13+ at signup, keep private defaults and run no behavioural ads. Check the Children's Code at the time.
- **Online Safety Act:** stay read-only with no public usernames. Adding comments likely brings the site into scope.
- **Corrections:** add an error-report link and a correction log.
- **Idol manipulation:** count verified accounts older than 24 hours, allow one change every 3 days, update tallies hourly and rank by sport. Rankings show from the first counted vote.
- **Cost:** move to Vercel Pro if needed, set a spend cap and keep manifests static.
- **Licensed data:** check the licences on anything added in Phase 7, such as a fixture feed.
- **Outsider test:** 4 of 5 people outside the project call the cabinet premium, and first load is under 10s on 4G.

This plan flags legal issues but is not legal advice. Sports title counts and the budgets above are estimates to confirm as work proceeds.

## First steps after approval

Phase 0 starts with these:

1. Run `git init`, scaffold the pnpm workspace and copy this plan to `docs/PLAN.md`.
2. Read and archive Meshy's current terms.
3. Install Blender and set up the Blender MCP with the guardrails above.
4. Build the spike room: three trophies, gold material, joystick and tier detection.
5. Deploy to a preview URL for testing on real phones.

Subscribing to Meshy, and any other spending, is your call, so I'll check with you before anything that costs money.

## Verification

- **Phase 0:** on a real phone, confirm 30fps for 5 minutes with no tab crash. Test on an iPhone and a mid-range Android if you can get hold of both. Desktop and mobile emulation alone doesn't count.
- **Ongoing:** CI runs type checks, unit tests, content schema validation, migrations and asset gates. Fixtures cover the awkward cases: green jacket, rings, renamed tournaments, vacated titles, a transfer and 15 wins of one trophy.
- **Each phase:** run its "done when" row end to end before moving on, and use the browser pane to check real pages.
- **Before going public:** Lighthouse mobile 90+, a keyboard-only pass through the cabinet, a report that every published fact and asset has provenance and rights, and a tested takedown that falls back to an archetype.

## Sources

- [Blender MCP](https://github.com/ahujasid/blender-mcp)
- [Meshy pricing](https://www.meshy.ai/pricing)
- [TheSportsDB documentation](https://www.thesportsdb.com/documentation)
- [Getty Images content licence](https://www.gettyimages.com/eula) and [collection restrictions](https://www.gettyimages.com/collection-restrictions)
- [IP behind the FIFA World Cup trophy, Marks & Clerk](https://www.marks-clerk.com/insights/latest-insights/102ncro-from-designs-and-trademarks-to-lego-bricks-the-ip-behind-the-fifa-world-cup-trophy/)
- [three.js WebGPURenderer docs](https://threejs.org/docs/pages/WebGPURenderer.html)
- [Vercel Hobby plan](https://vercel.com/docs/plans/hobby-plan)
- [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing)
- [Auth.js joins Better Auth](https://github.com/nextauthjs/next-auth/discussions/13252)
- [Meshy FAQ](https://docs.meshy.ai/faq)
- [ICO Children's Code](https://cy.ico.org.uk/for-the-public/the-children-s-code-what-is-it)
