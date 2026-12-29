# Champions

A platform showcasing the trophies and achievements of the world's greatest sports people and teams, with walkable 3D trophy cabinets.

`Champions` is a working title. See [docs/PLAN.md](docs/PLAN.md) for how it works and the decisions behind it.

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

## Contributing

New champions, missing wins and corrections are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) says how, with or without any code.

## Licence

The code is [MIT](LICENSE). The content and trophy models are [CC BY-SA 4.0](content/LICENSE). Portraits and other third-party work keep their own terms: [NOTICE.md](NOTICE.md) says what covers what.
