# Champions

A platform showcasing the trophies and achievements of the world's greatest sports people and teams, with walkable 3D trophy cabinets.

`Champions` is a working title. See [docs/PLAN.md](docs/PLAN.md) for the full plan and roadmap.

## Getting started

```bash
pnpm install
```

```bash
pnpm db:up
```

```bash
pnpm db:migrate
```

```bash
pnpm content:sync
```

```bash
pnpm dev
```

Then open <http://localhost:3100>. Copy `apps/web/.env.example` to `apps/web/.env.local` first if you want the password gate on locally.

```bash
pnpm test
```

The database tests need the local Postgres (`pnpm db:up`). The same checks (content check, typecheck, tests) run in CI on every pull request; see `.github/workflows/ci.yml`.

```bash
pnpm typecheck
```
