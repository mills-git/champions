# Champions

Champions shows the trophies of famous players and teams, and lets you walk round a 3D trophy cabinet for each. It covers football, tennis, basketball, American football, golf, chess, darts and rugby union, and its content is plain YAML that anyone can add to or correct.

It is an unofficial, non-commercial project, not endorsed by or connected with any player, team or competition. `Champions` is a working title.

![The Champions homepage, with the site's name above three gold and silver trophies](docs/screenshots/home.png)

## What you can do

- Read a player's or team's profile, with every honour listed as plain text and a picture of its trophy.
- Walk round their cabinet in first person, on a computer or a phone.
- See who won each competition and when, with highlight videos for some editions.
- Sign in with Google to follow champions, choose one player as your Sporting Idol and get trophy updates. Nothing else needs an account.

![A 3D cabinet: rows of trophies on a plinth labelled UEFA Champions League, 15 titles](docs/screenshots/cabinet.png)

_A team's cabinet. Every trophy is our own design, inspired by the real one and not a copy of it._

![The competitions page, filtered to football, with a card for each competition](docs/screenshots/competitions.png)

_The competitions our champions have won, by sport and region._

## Quick start

These steps run the whole site on your own computer, on Windows, macOS or Linux.

### 1. Install the tools

- [Git](https://git-scm.com/downloads).
- [Node.js](https://nodejs.org/en/download) 24 LTS. 22.12 or later also works.
- [pnpm](https://pnpm.io/installation) 10.
- Docker, which runs the database. Start it before you go on.

| System | What to install |
|---|---|
| Windows | [Docker Desktop](https://docs.docker.com/desktop/setup/install/windows-install/) |
| macOS | [Docker Desktop](https://docs.docker.com/desktop/setup/install/mac-install/) |
| Linux | [Docker Engine](https://docs.docker.com/engine/install/) with the [Compose plugin](https://docs.docker.com/compose/install/linux/) |

### 2. Get the code

```bash
git clone https://github.com/mills-git/champions.git
```

```bash
cd champions
```

### 3. Start the site

The commands are the same on all three systems. Run them one at a time.

Install the dependencies:

```bash
pnpm install
```

Start the database:

```bash
pnpm db:up
```

Create its tables:

```bash
pnpm db:migrate
```

Load the content:

```bash
pnpm content:sync
```

Start the site:

```bash
pnpm dev
```

Then open <http://localhost:3100>. The first visit to each page takes a few seconds while it is built.

You don't need a password or any settings file. Signing in stays off until you set up your own Google client, as [docs/google-sign-in.md](docs/google-sign-in.md) describes.

To stop, press Ctrl+C, then run `docker compose stop` to stop the database. Next time, you only need `pnpm db:up` and `pnpm dev`, with `pnpm content:sync` if the content has changed.

### If something goes wrong

| What you see | What to do |
|---|---|
| `pnpm db:up` says it can't connect to Docker | Start Docker Desktop, or on Linux the Docker service, and try again |
| On Linux, Docker says permission denied | Follow Docker's [steps after installing](https://docs.docker.com/engine/install/linux-postinstall/) |
| Port 5433 is already in use, or `pnpm db:up` says the database is not on it | Stop whatever is using it. `docker ps` lists running containers |
| Port 3100 is already in use | Stop the other program, which may be another copy of the site |

## Contributing

New champions, missing wins and corrections are welcome, and you don't need to be a programmer. There are three ways in:

- **Tell us**, by [opening an issue](https://github.com/mills-git/champions/issues/new/choose) with a link to your source.
- **Edit the content** yourself, with Git, Node and pnpm. You don't need Docker.
- **Run the whole site**, to see your change or to work on the code.

[CONTRIBUTING.md](CONTRIBUTING.md) walks through each, and [content/README.md](content/README.md) says who and what belongs on the site.

## Where things are

| Folder | Holds |
|---|---|
| `apps/web` | The website |
| `packages` | The content rules, the database and the 3D cabinet |
| `content` | Every fact on the site, with its sources |
| `tools/asset-pipeline` | [How the trophy models are built](tools/asset-pipeline/README.md) |
| `docs` | [How it works](docs/PLAN.md), [hosting](docs/deployment.md) and legal notes |

To report a security problem, see [SECURITY.md](SECURITY.md).

## Licence

The code is [MIT](LICENSE). The content and trophy models are [CC BY-SA 4.0](content/LICENSE). Portraits and other third-party work keep their own terms: [NOTICE.md](NOTICE.md) says what covers what.
