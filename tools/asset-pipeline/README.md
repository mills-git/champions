# Asset pipeline

Builds the 3D trophy models. Each trophy is a short text file in [designs/](designs/), filed in a folder per sport, and one command turns it into the model files the site serves. Blender does the modelling in the background, so you never need to open it or know how to use it.

You only need this to add or change a model. The finished models are committed to the repo, so running the site doesn't need Blender.

## What you need

- The repo's dependencies (`pnpm install`)
- [Blender](https://www.blender.org/download/) 5.2, the version the pipeline is developed with

### Tell it where Blender is

The pipeline looks for `C:/Program Files/Blender Foundation/Blender 5.2/blender.exe`. On macOS, on Linux, or if you installed Blender somewhere else on Windows, set `BLENDER_PATH` to the full path of the program. A bare `blender` isn't enough, even if it works in your terminal.

macOS:

```sh
export BLENDER_PATH="/Applications/Blender.app/Contents/MacOS/Blender"
```

Linux (`which blender` prints the path):

```sh
export BLENDER_PATH="/usr/bin/blender"
```

Windows (PowerShell):

```powershell
$env:BLENDER_PATH = "D:\Apps\Blender 5.2\blender.exe"
```

These last until you close the terminal. To keep the setting, add it to your shell profile or your system's environment variables. The pipeline doesn't read `.env` files.

## Commands

Run these from the repo root.

| Command | What it does |
|---|---|
| `pnpm asset <design-id>` | Builds one trophy, such as `pnpm asset fa-cup-team` |
| `pnpm asset --all` | Builds every trophy |
| `pnpm asset --stills` | Redraws the still picture of every model, without rebuilding the models |

## How a trophy is built

1. **Read the design.** A YAML file gives the trophy's height in metres, its material (`gold`, `silver` or `enamel`) and its shape. [src/designs.ts](src/designs.ts) lists every field.
2. **Model it.** Blender spins each outline in `sections` around a vertical axis, like a pot on a wheel, then adds any `handles` and flat `plates`. Points are `[across, up]` in any units you like: the finished model is scaled to `height`. It's made twice, as a detailed model (LOD 0) and a simpler one (LOD 1) for slower devices.
3. **Compress it.** The files are cleaned up and compressed with glTF Transform and meshopt.
4. **Check it.** The gates below must pass, or nothing is saved for that trophy.
5. **Save it.** The files go in `apps/web/public/trophies/`, with part of a hash of their contents in the name.
6. **Record it.** `content/assets/trophies.yaml` lists each model, its size and its rights: how it was made and its licence.
7. **Draw the pictures.** A still of each new model, the homepage still in `apps/web/public/hero/`, and a contact sheet of every trophy side by side in `tools/asset-pipeline/out/contact-sheet.png`, each captioned with its competition, design, sport, id and status. Old model and still files are deleted.

### Gates

The limits are in [src/gates.ts](src/gates.ts).

| Check | Limit |
|---|---|
| Triangles | 8,000 for LOD 0, 2,000 for LOD 1 |
| File size | 400 KB for LOD 0, 120 KB for LOD 1 |
| Materials | No more than 3, all from `gold`, `silver` and `enamel`. The site swaps in its own versions by name |
| Textures | No larger than 1024 pixels on a side |
| Shape | Within 1% of the design's height, standing on the ground, with its base centred |
| File | Passes the glTF validator, with no camera or animation |

## Adding or changing a trophy

A new trophy model starts with an issue, as [content/README.md](../../content/README.md) explains. Until a trophy has a model, the cabinet shows a stand-in.

1. Copy a similar file in `designs/`, or edit the one you're changing. A new file goes in the folder named after its honour's `sport`, such as `designs/tennis/`, and is named `<id>.yaml`. Models are our own designs, inspired by the real trophy: no logos, no crests, no copies. You may look at photos for the general shape, but keep your own proportions, leave out lettering, don't commit the photos and never give them to an AI generator.
2. Make sure the `id` matches a design listed under an honour in `content/honours/`.
3. Run `pnpm asset <design-id>`.
4. Look at the contact sheet (`pnpm asset --sheet` redraws it without rebuilding any model), then at the trophy in a cabinet on the site.
5. Run `pnpm content:check` and `pnpm test`.
6. Commit the design, `content/assets/trophies.yaml` and the changes in `apps/web/public`.

## Review and approval

A new or changed model is marked `draft` in `content/assets/trophies.yaml`. A model that rebuilds to exactly the same files keeps its status.

To approve one, look at it and check that:

- it has no logos or crests
- it doesn't copy the real trophy too closely
- nothing floats, pokes through or looks faceted
- it looks like part of the same family as the others on the contact sheet

Then change its `status` to `approved` by hand, and run `pnpm content:check`. The gates can't see most of these, so the look is still needed.

| Status | Effect |
|---|---|
| `draft` | Not yet approved. **The site still shows it** |
| `approved` | Reviewed by a person |
| `retired`, `takedown` | Cabinets and trophy pictures stop using it |

A status doesn't delete any files, so the model can still be downloaded by its address. [Handling a takedown](../../docs/deployment.md#handling-a-takedown) covers removing it completely. Rebuilding a changed design sets it back to `draft`, so check the status of anything that was taken down.

The rights record and `status` reach the database with the next content sync. Licences are covered in [NOTICE.md](../../NOTICE.md).

## What we learned

- Smoothing an outline through a sharp corner overshoots, which pushed bases below the ground. Outlines are now split at corners, which also gives crisper edges.
- Centring is judged by the base, not the whole shape, so a jug with one handle still passes.
- Floating handles and faceted tubes passed every gate and were only found by looking.
- The stills use the same tone mapping as the live 3D view. Blender's default lifts dark colours, so the two wouldn't match.

## Not built

- **AI-generated models.** A design with `method: meshy` stops with an error. Before building that route, follow the checklist in [docs/legal/meshy-terms.md](../../docs/legal/meshy-terms.md).
- **Reducing triangles.** Turned trophies get their two levels of detail from settings. Generated meshes would need a separate step.
- **Texture compression (KTX2).** The models have no textures.
