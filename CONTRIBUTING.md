# Contributing to Champions

Thank you for helping. You don't need to be a programmer to add a champion or a win, or to put a mistake right.

## Before you start

- Check that it belongs. [content/README.md](content/README.md) says who gets a profile, which honours are recorded and how shared or vacated titles are shown.
- Find a source. Every fact needs at least one that anyone can open and check, and a second, independent one is welcome. Cite it, but don't copy its text.
- For a new sport, honour or trophy model, open an issue before doing the work.

There are three ways in:

| Way | What you need |
|---|---|
| [Tell us](#1-tell-us) | A GitHub account |
| [Edit the content](#2-edit-the-content) | Git, Node and pnpm |
| [Run the whole site](#3-run-the-whole-site) | Git, Node, pnpm and Docker |

## 1. Tell us

[Open an issue](../../issues/new/choose) and pick the form that fits: a missing win, a correction or a new champion. Each asks for a link to a source.

Someone else can then make the change.

## 2. Edit the content

You need [Git](https://git-scm.com/), [Node.js](https://nodejs.org/) (24 LTS; 22.12 or later also works) and [pnpm](https://pnpm.io/installation) 10. You don't need Docker or a database.

Every commit records an email address, and anyone can read it. To keep yours private, turn on **Keep my email addresses private** in GitHub's [email settings](https://github.com/settings/emails), and give Git the `noreply` address shown there before you commit:

```bash
git config --global user.email "<your noreply address>"
```

Fork the repository on GitHub, clone your fork, and in its folder run:

```bash
pnpm install
```

It may say it ignored the build scripts of `esbuild`. That's fine.

Everything on the site comes from the YAML files in `content/`:

| File | Holds |
|---|---|
| `sources/<sport>.yaml` | Where the facts come from |
| `people/<sport>.yaml`, `teams/<sport>.yaml` | Players and teams |
| `wins/<champion>.yaml` | What each champion won |
| `editions/*.yaml` | The day each edition was decided |
| `honours/<sport>.yaml` | Competitions and awards. The ids here are what wins refer to |

After editing, run both checks. They're all a content change needs, and GitHub runs the rest on your pull request:

```bash
pnpm content:check
```

```bash
pnpm --filter @champions/content-schema test
```

The first checks that the files are complete and agree with each other. The second also checks, among other things, that every win in a champion's latest year has its date.

If you use an AI agent, ask it to follow [the content skill](.claude/skills/add-content/SKILL.md). Claude Code finds it by itself. The checks can't tell whether a fact is true, so compare each one with its source before you open a pull request.

### Worked example: add a champion

Alex Example is a made-up tennis player. Follow along to see how the pieces fit, then throw the changes away: **don't commit them.** For a real champion, use their details and a real source.

First, record the source. Add this to the end of `content/sources/tennis.yaml`, keeping the indentation:

<!-- example: content/sources/tennis.yaml -->

```yaml
  - id: example-alex-example
    publisher: Example Publisher
    title: Alex Example career record
    url: https://example.com/alex-example
    retrievedOn: 2026-01-31
```

Next, the player. Add this to the end of `content/people/tennis.yaml`:

<!-- example: content/people/tennis.yaml -->

```yaml
  - id: alex-example
    displayName: Alex Example
    fullName: Alexandra Example
    sport: tennis
    bornOn: 1995-04-02
    nationality: New Zealander
    represents: New Zealand
    featured: true
    sources:
      - { source: example-alex-example, role: independent, locator: Biography }
```

In a source, `retrievedOn` is the day you checked the page. Where a fact cites it, `role` is `primary` for the body that runs the competition or gives the award and `independent` for anyone else, and `locator` says where on the page to look.

`featured: true` gives them a profile, and `represents` chooses its flag.

Last, their first title. Create the file `content/wins/alex-example.yaml`:

<!-- example: content/wins/alex-example.yaml -->

```yaml
wins:
  - honour: australian-open
    recipient: alex-example
    editions: ["2018"]
    sources:
      - { source: example-alex-example, role: independent, locator: Grand Slam titles }
```

Run `pnpm content:check`. It should finish with `0 errors` and `(0 new)`. It also lists a few warnings: `(0 new)` means they were all there already and have been accepted.

### Worked example: add a win

Alex has now won Wimbledon too. Add this to the end of `content/wins/alex-example.yaml`:

<!-- example: content/wins/alex-example.yaml -->

```yaml
  - honour: wimbledon
    recipient: alex-example
    editions: ["2019"]
    sources:
      - { source: example-alex-example, role: independent, locator: Grand Slam titles }
```

Run both checks again. When you've finished with the example, this shows what it changed:

```bash
git status
```

Undo the edits to the two existing files, and delete the new one. This also discards any other uncommitted changes in `content/`. The second command lists the new files and asks first: choose `clean` to delete them.

```bash
git restore content
```

```bash
git clean -i content
```

### What a real change may also need

- **More years of the same honour:** add them to the same row, such as `editions: ["2019", "2021"]`. A season is written `2004-05`.
- **A date:** if the win is in the champion's latest year and `content/editions/` has no date for that edition, add it under the honour there, with its source.
- **A total:** if the champion's wins file has `totals:`, update the figure to what its source now says. `content:check` compares it with the wins.
- **A team's win:** name the players who took part under `participants`, and give each a `memberships` entry for that team and year.
- **A shared, disputed or vacated title:** see [content/README.md](content/README.md#shared-disputed-and-vacated-titles).
- **A photo:** see [Add a portrait](#add-a-portrait). A profile works without one.

The other files in the same folders are good models to copy from.

### Add a portrait

A player's profile can show one photo, and it must come from [Wikimedia Commons](https://commons.wikimedia.org/).

**1. Choose the photo.** Search Commons for the player and open the file's own page. Check that:

- the licence is CC0, public domain, CC BY or CC BY-SA, in version 2.0, 3.0 or 4.0. Nothing else is accepted
- the page names the author, and nothing on it questions the licence or asks for the file to be deleted
- it clearly shows the player as an adult, preferably playing or celebrating, and nobody else could be mistaken for them. Read the description to be sure who is who
- it still works cropped to a landscape shape, four wide by three high

**2. Download it.** Choose **Download** on the file's page and pick a size between 1,200 and 2,000 pixels wide. It must be a JPEG or WebP. Don't edit it.

**3. Name it after its contents.** The checks use a fingerprint of the image, called a SHA-256 hash, to notice if it ever changes. In the folder you downloaded it to, print the hash with one of these, using your file's name.

Windows PowerShell:

```powershell
(Get-FileHash photo.jpg).Hash.ToLower()
```

macOS:

```bash
shasum -a 256 photo.jpg
```

Linux:

```bash
sha256sum photo.jpg
```

Rename the file to the player's id, a dot and the first 12 characters of the hash, such as `alex-example.0123456789ab.jpg`. The id is the one in `content/people/`. Move it to `apps/web/public/portraits/`.

**4. Record it.** Add an entry to the end of `content/portraits.yaml`, copying its details from the Commons page:

```yaml
  - person: alex-example
    file: portraits/alex-example.0123456789ab.jpg
    sha256: <all 64 characters of the hash>
    alt: Alex Example lifting both arms after winning a match in 2019
    author: Example Photographer
    licence: CC BY-SA 4.0
    licenceUrl: https://creativecommons.org/licenses/by-sa/4.0
    sourceUrl: https://commons.wikimedia.org/wiki/File:Alex_Example_2019.jpg
    focus: "50% 20%"
```

Write `licence` as `CC BY-SA 4.0`, `CC BY 2.0` and so on, `CC0` or `Public domain`. `licenceUrl` is the page the Commons licence links to; for a public domain photo without one, use `https://creativecommons.org/publicdomain/mark/1.0`.

`alt` describes the photo, in your own words, for someone who can't see it. `focus` is the part to keep when the photo is cropped: the first figure runs from left to right and the second from top to bottom, so `"50% 0%"` keeps the top.

**5. Check it.** Run both content checks. To see the photo on the profile, [run the site](#3-run-the-whole-site). If you can't, say so in your pull request and a reviewer will check the crop.

When you commit, add the image as well as the content:

```bash
git add content apps/web/public/portraits
```

## 3. Run the whole site

To see your change on the site, or to work on the code, you also need [Docker](https://www.docker.com/). No settings file is needed: the site uses the local database unless you set another in `apps/web/.env.local`, which you can copy from `apps/web/.env.example`. Start the database, create its tables and load the content:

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

Then open <http://localhost:3100>. After editing content, run `pnpm content:sync` again.

### One database for every checkout

All copies of this repository on your computer, including git worktrees, share one local database. A migration or content sync run in one is seen by the others, and running the tests in two at once makes them fail.

Before trying a schema change, give your branch a database of its own, so its migration doesn't stay in the shared one. Create it:

```bash
docker compose exec db createdb -U champions champions_branch
```

Then set `DATABASE_URL` to `postgres://champions:champions_dev@localhost:5433/champions_branch`, both in `apps/web/.env.local` for the site and in the terminal where you run `pnpm db:migrate` and `pnpm content:sync`. In PowerShell that is `$env:DATABASE_URL = "..."`; on macOS or Linux it is `export DATABASE_URL="..."`.

To try the Sporting Idol rankings with some data, `pnpm db:seed-users` adds test fans to your local database, and `pnpm db:seed-users --remove` takes them out.

Every pull request is checked with these five commands. Run all five before opening one that changes code. The tests need the database (`pnpm db:up`).

```bash
pnpm format:check
```

```bash
pnpm content:check
```

```bash
pnpm typecheck
```

```bash
pnpm test
```

```bash
pnpm build
```

`pnpm format` fixes what `format:check` reports. [CLAUDE.md](CLAUDE.md) describes the layout of the code and how it is written.

### Testing on a real phone

Check anything visible on a phone as well as a desktop, especially the 3D cabinet. The development server doesn't work fully from another device, so build the site and run that instead.

The built site also needs `BETTER_AUTH_SECRET` set in `apps/web/.env.local`. The file shows a command that makes one. Then, with the database running and loaded, on macOS or Linux:

```bash
SITE_PUBLIC=true pnpm build
SITE_PUBLIC=true pnpm --filter @champions/web start
```

On Windows PowerShell:

```powershell
$env:SITE_PUBLIC="true"
pnpm build
pnpm --filter @champions/web start
```

`SITE_PUBLIC=true` turns off the password gate, so only do this on a network you trust. Put the phone on the same Wi-Fi and open `http://<your computer's IP address>:3100`. You may need to allow Node through your firewall. Signing in doesn't work from the phone.

If the phone still can't reach your computer, a tunnel such as [cloudflared](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) gets round the firewall. It puts the site on the internet, so keep the password on: leave `SITE_PUBLIC` unset, set `SITE_PASSWORD` in `apps/web/.env.local`, build and start as above, then run:

```bash
cloudflared tunnel --url http://localhost:3100
```

Open the address it prints, and stop the tunnel when you've finished.

Two additions to a page's address help when testing 3D:

- `?stats` shows the frame rate and draw counts. Read them only while the page is visible, because a hidden tab pauses drawing.
- `?tier=low`, `?tier=mid` or `?tier=desktop` forces the settings for that class of device.

## Pull requests

A pull request asks for your change to be added. Fork the repository on GitHub first. If you cloned this repository rather than your fork, point your copy at the fork:

```bash
git remote set-url origin https://github.com/<your username>/champions.git
```

Put your change on a branch of its own, commit it and push it. For a content change, with your own branch name and description:

```bash
git switch -c add-example-win
```

```bash
git add content
```

```bash
git commit -m "Add Alex Example's 2019 Wimbledon title"
```

```bash
git push -u origin add-example-win
```

Then open your fork on GitHub and choose **Compare & pull request**. The description starts from a template: fill in the parts that apply.

- Keep each one small: one champion, one correction or one feature.
- For content, link the sources in the description so a reviewer can check them.
- Don't include passwords, keys or personal details.
- A maintainer reviews and merges every pull request. This is a part-time project, so a reply may take a week.

## Licensing your contribution

By contributing, you agree that your work is shared under the project's licences: [CC BY-SA 4.0](content/LICENSE) for content and trophy models, and [MIT](LICENSE) for code and everything else. [NOTICE.md](NOTICE.md) says which covers what. Only contribute what you have the right to share.
