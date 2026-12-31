# Champions

A multi-sport platform showing the trophies of famous players and teams, with a walkable 3D cabinet for each. It is preparing to go public, with the content maintained by a community of contributors. Until then the hosted site sits behind a password and out of search engines. Write code, content and docs so that a newcomer could follow them without knowing the history, and keep personal details, credentials and machine-specific paths out of the repo.

The decisions, data model and cabinet design are in [docs/PLAN.md](docs/PLAN.md). The work to open up is in [docs/launch-plan.md](docs/launch-plan.md), as small sessions tracked on the Trello board. Hosting is in [docs/deployment.md](docs/deployment.md). Read these rather than guessing; this file only holds what they don't.

## Commands

Package manager is pnpm only. Run from the repo root.

- `pnpm dev`: the site at <http://localhost:3100> (`.claude/launch.json` has a `web` entry for the preview pane).
- `pnpm db:up`, then `pnpm db:migrate` and `pnpm content:sync`: local Postgres in Docker, tables, then content. All worktrees share that one database, so a migration or sync from one branch is seen by the rest. Before trying a new migration, point `DATABASE_URL` at a database of your own (see [CONTRIBUTING.md](CONTRIBUTING.md#one-database-for-every-checkout)).
- `pnpm test`, `pnpm typecheck`, `pnpm content:check`, `pnpm format:check`, `pnpm build`: the five checks CI runs on every PR. Run all five before opening one. The database tests need `pnpm db:up`; run them in one worktree at a time.
- `pnpm format`: fixes whatever `format:check` reports. Prettier covers code (ts, tsx, css, json) only, not markdown or the YAML under `content/`.
- `pnpm db:generate`: after a schema change.
- `pnpm asset <slug>`: builds one trophy model (`--all` builds every one).

## Repo map

- `apps/web`: Next.js App Router site, auth, server actions, pages.
- `packages/content-schema`: Zod schemas, loading and validation of `content/`.
- `packages/db`: Drizzle schema, migrations, content sync, queries, notifications.
- `packages/cabinet-layout`: pure, deterministic room generator, budgets and collision. No React, no three.js.
- `packages/cabinet-viewer`: React Three Fiber rendering of a layout.
- `content/`: curated YAML, the source of truth for every fact.
- `tools/asset-pipeline`: trophy generation, conforming and quality gates (headless Blender).
- `docs/`: plan, status, deployment, legal notes.

Keep each layer to its job: logic lives in plain modules in a package, and components only render it.

## How we write code

- Files use LF line endings (`.gitattributes`) and Prettier's style at width 120 (`.prettierrc.json`). Don't hand-format or mix formatting changes into a feature PR: run `pnpm format` and keep any reformat in its own commit.

- TypeScript is strict, with `noUncheckedIndexedAccess`. Modules are ESM. Workspace packages are consumed as source (`main: ./src/index.ts`), so there is no build step for them.
- Dependency versions are pinned exactly, with no `^` or `~`. Add one only when the work needs it.
- Server components by default. Add `"use client"` only for state, effects or browser APIs (see `components/ProfileToc.tsx`). Mutations are server actions in `apps/web/app/actions/`. The web app has an `@/*` path alias.
- This is Next.js 16 and React 19. Check `apps/web/node_modules/next/dist/docs` before using an API from memory.
- Style with a CSS Module beside its component (`Foo.module.css`). Shared colours are CSS variables in `app/globals.css`. There is no CSS framework.
- Keep functions small. Comment the why, in one `/** */` line, on anything non-obvious (see `lib/access.ts`). Don't add comments that restate the code.
- Tests use Vitest and are not colocated with the code. Put them in `tests/` at the package root (`packages/db/tests/sync.test.ts`) and import from `../src/...`. Test logic and content invariants. Figures a source states go in the content's `totals:`, not in tests. Database tests build their own throwaway `champions_test` database.
- The honours list is plain HTML on every profile and the 3D cabinet is an enhancement on top. Keep a keyboard path and labelled navigation.
- Match the plain UK-English prose of the docs and the UI copy.

## Content

- Who and what belongs (profiles, honours, tiers, shared and vacated titles) is in [content/README.md](content/README.md).
- Every fact goes in `content/` as YAML, with its source in `content/sources/<sport>.yaml` (a source used by two sports goes in the file of the sport that added it first). A published fact needs at least one citable source, and a second, independent one is encouraged. Don't scrape in bulk.
- Content changes arrive as pull requests, reviewed like code. CI must pass, and `content:check` fails on any warning not listed in `content/allowed-warnings.yaml`. Don't put unsourced or remembered figures in `content/`; cite where each one comes from.
- Contribute only what you have the right to: facts with a citation, never text copied from a source, and portraits only from Wikimedia Commons with their licence and attribution recorded.
- A figure a source states, such as a champion's title count, goes under `totals:` in their wins file, not in a test. `content:check` compares it with the wins.
- Run `pnpm content:check` after any content edit.
- Word vacated, shared or disputed titles neutrally. Show them with a note rather than hiding them.
- Sync never touches user tables, and it tombstones removed rows rather than deleting them. Back-fill history with `pnpm content:sync --quiet` so nobody is notified about it. On `main`, `.github/workflows/content-sync.yml` syncs the hosted database when content changes.

## Database

- Change `packages/db/src/schema.ts`, run `pnpm db:generate`, and commit the new migration in `packages/db/migrations`. Never edit a migration that has been applied.
- Publishing a win writes its `domain_event` in the same transaction. Notifications are fanned out later, idempotently.

## 3D models and assets

- Trophies are inspired originals: no logos, no crests, no replicas, and no photos of real trophies as generator input. A hand-written design may be drawn with photos as a visual reference, keeping our own proportions; don't commit the photos.
- Every model and image has a rights record. `pnpm asset` gates (triangles, textures, size, origin, validator) must pass.
- Finished models are committed in `apps/web/public/trophies`, because the hosted site can't run Blender. Raw sources are not.
- Stay inside the cabinet performance budgets in `docs/PLAN.md`. Check any change to the viewer or layout on the `mid` tier as well as desktop.
- Blender MCP is optional and local only. Don't use its Sketchfab or `generate_3d` routes, which bypass the rights log.

## Decisions to keep unless the maintainers change them

Inspired-original trophies. No photos on the homepage. Free-walk first person. Curated professional players and teams only. Meshy for generation, with Tripo as the fallback. Wikimedia Commons portraits, each verified and attributed. No implied endorsement and no "official" wording.

## Working agreements

- The project is developed by a small team, currently one part-time developer, so keep changes small, reviewable and easy to explain. Don't assume Blender knowledge: the 3D pipeline is scripted, so explain any manual 3D step in plain terms.
- Ask before anything that costs money, such as paid plans, domains or API credits.
- Never ask for, paste or commit a secret. The maintainer holds the hosted secrets and runs hosted syncs. You can't pass the hosted site's password gate, so live checks past it need the maintainer to unlock the browser pane.
- Work on a branch and open a PR to `main`. Use a short imperative title and a body that summarises what changed and why, as in the git history. Never merge: the maintainer does.
- The Trello board is for maintainers. If the PR comes from a Trello card, put the card's link on its own line in the PR body (`Trello: https://trello.com/c/<shortLink>`) and follow `.claude/skills/trello-card` for card moves.
- For UI changes, check the real page in the browser pane as well as running tests.
