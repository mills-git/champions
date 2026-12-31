# How Champions works

Champions shows the trophies and achievements of famous players and teams across sports, with a 3D trophy cabinet for each that you can walk around. This file explains what it is, the decisions behind it and how the parts fit together.

The work to open it to the public is in [launch-plan.md](launch-plan.md). Hosting is in [deployment.md](deployment.md), and who and what belongs on the site is in [content/README.md](../content/README.md).

## What a visitor gets

- **Profiles** of curated professional players and teams, with every honour listed as plain text and a picture of each trophy.
- **A walkable cabinet** for each, on desktop and mobile.
- **Competition and edition pages**, showing who won what and when, with highlight videos for some editions.
- **An account**, through Google, to follow champions, choose one player as their Sporting Idol and get trophy updates. Nothing else needs signing in.

## Decisions

| Area | Decision |
|---|---|
| Audience | The repo and the site open to the public together. Until then the hosted site sits behind a password and out of search engines |
| Money | Non-commercial. Free hosting plans, with a domain as the only planned spend |
| Profiles | Curated professional players and teams only |
| Contributions | Pull requests, plus GitHub issue forms for people who don't use git |
| Sourcing | Every published fact needs one citable source. A second, independent one is encouraged |
| Licences | MIT for code and trophy design files, CC BY-SA 4.0 for content and our trophy models. [NOTICE.md](../NOTICE.md) says what covers what |
| Trophy models | Our own designs, inspired by each trophy: no logos, crests or replicas. Hand-written designs may use photos as a visual reference, but no photos of real trophies go into a generator |
| Modelling | Scripted, so nobody needs Blender skills. Meshy for shapes a script can't make, with Tripo as the fallback |
| 3D experience | Free-walk, first person, on desktop and mobile |
| Imagery | No photos on the homepage. Portraits on profiles come from Wikimedia Commons, each verified and attributed |
| Wording | No implied endorsement, and nothing is called "official" |

`Champions` is a working title. The name the site shows is set in `apps/web/lib/site.ts`, so a rename stays cheap.

## Architecture

### Repo layout

A pnpm workspace:

```text
apps/web                   Next.js App Router site, auth and server actions
packages/content-schema    Zod schemas, loading and validation of content/
packages/db                Drizzle schema, migrations, content sync, queries, notifications
packages/cabinet-layout    Deterministic room generator, budgets and collision
packages/cabinet-viewer    React Three Fiber rendering of a layout
content/                   Curated YAML: the source of truth for every fact
tools/asset-pipeline       Trophy generation and quality gates
docs/                      These documents
```

Logic lives in plain modules in a package, and components only render it.

### Stack

| Concern | Choice |
|---|---|
| Web | Next.js App Router and TypeScript |
| 3D | React Three Fiber on three.js's WebGL renderer |
| Database | PostgreSQL with Drizzle ORM: in Docker locally, [Neon](https://neon.com) when hosted |
| Auth | Better Auth, with Google sign-in only |
| Hosting | Vercel's free Hobby plan, which is for non-commercial use |
| Email | Resend, for the optional daily digest |
| Automation | GitHub Actions checks pull requests and syncs content |

### Data model

The core idea is to separate the honour (identity), the trophy design (physical object), the edition (occurrence), the win (fact) and who took part. The tables are in `packages/db/src/schema.ts`.

- **Who:** `sport`, `entity` (a person or team, `is_featured` if it has a profile), `person`, `team`, `team_name_period`, `team_manager_period`, `membership`. Teams such as a national side can exist without being featured.
- **Honours:** `honour`, `honour_name_period` (European Cup to Champions League), `honour_lineage` (renames, mergers and splits, and what counts toward totals), `edition`, `edition_highlight`.
- **Objects:** `trophy_design`, with who receives it, what kind of object it is and the years it applies. One Super Bowl gives a team a Lombardi Trophy and a player a ring. A redesign is a new dated row.
- **Facts:** `win` (edition, recipient, a status of valid, vacated, disputed or shared, and the team an individual award was won with), `win_participant` (how players inherit team trophies), `win_status_event` (only ever added to). Vacated wins leave the shelf and the counts but stay listed, in neutral wording. Fifteen European Cups are 15 `win` rows sharing one design.
- **Provenance:** every fact links through `fact_source` to a `source`.
- **Rights:** `asset` (draft, approved, retired or takedown), `asset_rights` (origin, tool, terms, prompt, licence, attribution), `design_asset` (which model a design uses, by priority, so a licensed model can outrank ours), `entity_image` (portraits).
- **Users:** Better Auth's `user`, `session`, `account` and `verification`, then `idol_choice`, `idol_change_log`, `follow`, `domain_event`, `notification` and `notification_pref`.

### Content workflow

- YAML in git is the source of truth, validated by Zod. Changes arrive as pull requests and git history is the audit trail.
- Merging to `main` syncs the content into the hosted database, keeping IDs stable.
- The sync never touches user tables. It marks removed rows rather than deleting them.
- A figure a source states, such as a champion's title count, goes under `totals:` in their wins file, and `pnpm content:check` compares it with the wins.

[CONTRIBUTING.md](../CONTRIBUTING.md) shows how to make a change.

## The walkable cabinet

A great career can hold more than 100 trophies, so room size can't grow with the number of wins.

- **Rooms:** `packages/cabinet-layout` turns a champion's honours into rooms, stands, viewing spots and walls. The same input always gives the same cabinet. There are no hand-built rooms.
- **Scaling:** rooms grow with the number of different trophies, not wins. They run in a line, grouped by tier, at most six stands each. A repeated win adds copies to its stand, up to 15 on desktop, 10 on mid-range phones and 5 on low-end ones, and the plaque always gives the full count and years.
- **Drawing:** only the current and neighbouring rooms are drawn. Neighbours show one low-detail copy of each trophy, and low-end phones skip those. Copies are instanced.
- **Stand-ins:** a trophy without a model, or whose model is retired or taken down, is shown as a generic shape of the same kind.
- **Collision:** a circle against wall segments at a fixed eye height, with no physics engine.
- **Lighting:** no realtime shadows. Light is worked out beforehand, and polished metal reflects a simple made-up room.
- **Controls:** mouse look and WASD on desktop, with drag to look as a fallback. A joystick and drag to look on touch. "Next trophy" jumps between stands without walking. A map of the hall, off until asked for, shows where you are. No head bob.
- **Entrance:** the camera holds on the name and totals over the first doorway, then walks in. Any key, click or tap skips this. Visitors who prefer reduced motion, and links to a particular trophy, get no intro.
- **Without 3D:** the honours list is plain HTML on every profile, and the cabinet is an enhancement on top. Keep a keyboard path and labelled navigation.
- **Loading:** three.js loads only where it's wanted. The homepage shows a still picture, and desktops swap in live trophies once the page is idle. A profile shows the room straight away on a wide desktop screen, and elsewhere when the visitor asks to look inside.

### The trophy hall

The cabinet is a hall of walnut, brass and stone. Its code is in `packages/cabinet-viewer/src/hall/`, and both the full viewer and the window on a profile draw it.

- **Rooms:** walnut panelling, green plaster, a stone floor and a beamed ceiling, built in code and merged so each material is one draw. Low-end phones get the same rooms with plainer mouldings.
- **Lighting:** `packages/cabinet-layout/src/hall.ts` places a lamp over every stand and works out the light on each wall, floor and ceiling. The viewer bakes that into a small texture for each room. It works out each room plan once, as the hall opens, so walking into a room doesn't wait for it. There are still no live lights or shadows.
- **Stands:** walnut bodies with stone tops and steps, filling the space the layout keeps for them. Their light is worked out once and stored in the model. Plaques and signs are engraved brass, and every trophy has a soft shadow under it.
- **Doors:** the doors of the room you are in stand open, and swing open as you arrive. The ones beyond stay shut, which hides the rooms that aren't drawn. Visitors who prefer reduced motion see no swing.
- **Arrival:** the lamps come on down the hall as the visitor is walked in, and each pair of doors, starting with the entrance, opens when the light reaches it. Later rooms light up as their doors open. Skipping the walk or following a link to a trophy finds the room lit and the entrance open, and with reduced motion the whole hall is lit from the start.
- **Rooms next door:** shown with every trophy and plaque where the device's budget allows, so a room is complete before its doors open. `fullRooms` decides. Low-end phones, and cabinets too heavy for a phone, get the lighter version.
- **Mirrored floor:** on computers, the stone softly reflects the hall. This draws the hall twice, so `canMirrorFloor` leaves it out of a cabinet too heavy for that.
- **The window on a profile:** the same hall, with smaller surfaces and no mirrored floor, so the page around it loads sooner.
- **Surfaces:** photographed CC0 wood, stone and plaster, recorded in [legal/surfaces.md](legal/surfaces.md). Plain colours show until they load.

### Performance budgets

Set in `packages/cabinet-layout/src/budgets.ts`:

| Tier | Frames a second | Triangles | Draw calls | Texture memory | Highest pixel ratio |
|---|---|---|---|---|---|
| `low` (weaker phones) | 30 | 100k | 80 | 96 MB | 1.25 |
| `mid` (other phones and tablets) | 30 | 250k | 120 | 192 MB | 1.5 |
| `desktop` | 60 | 1M | 300 | 512 MB | 2 |

A device without a touch screen counts as `desktop`. Add `?tier=low` or `?tier=mid` to a cabinet's address to try another tier. Check changes to the viewer or layout on `mid` as well as desktop, and test on a real phone: emulation doesn't show heat or memory limits.

**Lighthouse.** The cabinet page is allowed to score under the 90 asked of other pages. On a local production build it scores about 70 on mobile: the text paints quickly, but starting a 3D scene keeps a throttled processor busy for over two seconds. Getting to 90 would mean asking visitors to tap before the hall loads, or making it plainer, and neither is worth it while it runs well on real phones.

## Trophy models

Each trophy is a short design file, and `pnpm asset <design-id>` builds it with Blender running in the background. Cups and plates are turned from outlines, shared gold, silver and enamel materials make them look like one family, and a model is saved only if it passes the limits on triangles, file size, textures, size and origin. Finished models are committed, because the hosted site can't run Blender.

Polished gold shows every lump in an AI-generated mesh, and most trophies are turned shapes, so AI generation is kept for figurative ones. That route isn't built yet. [The asset pipeline README](../tools/asset-pipeline/README.md) has the details.

[Blender MCP](https://github.com/ahujasid/blender-mcp) is an optional way to experiment with a model; the pipeline doesn't use it. If you do, keep it on localhost, because its socket has no authentication and can run any Python, and don't use its Sketchfab or `generate_3d` routes, which bypass the rights record.

## Updates and idols

**Trophy updates.** Publishing a recent win records an event in the same transaction. A daily job turns events into one notification for each follower, safely repeatable, and sends an email digest to those who turned it on. Filling in old history notifies nobody. Updates depend on someone adding the win, so they can lag by days.

**Sporting Idols.** A user chooses one player. To make rankings harder to manipulate, only accounts with a verified email that are at least 24 hours old count, and a choice can be changed once every 3 days. Rankings are overall and by sport. The rules are in `packages/db/src/idols.ts`.

## Legal and safety

This flags legal issues but isn't legal advice.

- **Trophy designs:** evoking a distinctive sculptural trophy can still count as copying, and the World Cup and Ballon d'Or are the most exposed. The project accepts this risk without a paid legal review. A model can be taken down, leaving the stand-in.
- **Names and likeness:** Commons licences clear copyright, not likeness. Imply no endorsement, keep portraits out of advertising and sponsorship, and use no crests.
- **The name:** "Champions" is descriptive and close to UEFA's marks. It also launches without a legal review.
- **Accuracy:** word vacated, shared and disputed titles neutrally, show sources, and don't scrape in bulk. Merging publishes, and a notification can't be recalled.
- **Privacy:** assumes a UK operator. Keep as little as possible, host in or near the UK or EU, set only the cookies the site needs, and keep account download and deletion working when a user table is added. Change the privacy notice (`apps/web/app/privacy/page.tsx`) whenever what is stored or sent changes.
- **Children:** users must be 13 or over. Run no behavioural advertising.
- **User content:** there is none, and no public usernames. Adding comments or anything like them would likely bring the site under the Online Safety Act.

## Not built yet

The launch plan holds the work needed before opening. These are wanted or worth checking too, but aren't part of that work:

- AI-generated models for figurative trophies
- Champions in rugby league, which has none yet, and more in rugby union and darts
- Match updates, which need a fixture feed and a check of its licence
- An admin screen for editing content
- A data protection impact assessment
- A public log of corrections
- A test with people outside the project: does the cabinet feel premium, and does it load in under 10 seconds on 4G?
