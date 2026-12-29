import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse, stringify } from "yaml";
import { loadContent, type TrophyAsset } from "@champions/content-schema";
import { HERO_LINEUP, HERO_POSTER_PATH, trophyStillKey } from "@champions/cabinet-layout";
import { captionModels } from "./captions";
import { buildLathe, findBlender, renderContactSheet, renderHeroPoster, renderTrophyStills } from "./blender";
import { loadDesigns, type TrophyDesign } from "./designs";
import { checkDocument, countTriangles, validateGlb, type Lod } from "./gates";
import { createIo, optimise } from "./optimise";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../..");
const designsDir = resolve(here, "../designs");
const workDir = resolve(here, "../out");
const publicDir = join(root, "apps/web/public/trophies");
const manifestPath = join(root, "content/assets/trophies.yaml");

function readManifest(): TrophyAsset[] {
  if (!existsSync(manifestPath)) return [];
  return (parse(readFileSync(manifestPath, "utf8")) as { assets: TrophyAsset[] }).assets;
}

function writeManifest(assets: TrophyAsset[]) {
  mkdirSync(dirname(manifestPath), { recursive: true });
  const sorted = [...assets].sort((a, b) => a.design.localeCompare(b.design));
  writeFileSync(
    manifestPath,
    `# Written by the asset pipeline. Only change a status by hand.\n${stringify({ assets: sorted })}`,
  );
}

async function processLod(design: TrophyDesign, lod: Lod, input: string) {
  const output = join(workDir, `${design.id}.${lod}.opt.glb`);
  const bytes = await optimise(input, output);
  const io = await createIo();
  const document = await io.readBinary(bytes);
  const problems = [
    ...(await validateGlb(bytes)),
    ...checkDocument(document, { lod, height: design.height, bytes: bytes.byteLength }),
  ];
  return { output, bytes, triangles: countTriangles(document), problems };
}

async function processDesign(design: TrophyDesign, existing: TrophyAsset | undefined): Promise<TrophyAsset> {
  if (design.method !== "lathe") {
    throw new Error(`${design.id}: the Meshy route isn't built yet, so only lathe designs can run`);
  }

  const built = await buildLathe(design, workDir);
  const lod0 = await processLod(design, "lod0", built.lod0);
  const lod1 = await processLod(design, "lod1", built.lod1);

  const problems = [...lod0.problems.map((p) => `lod0: ${p}`), ...lod1.problems.map((p) => `lod1: ${p}`)];
  if (problems.length > 0) {
    throw new Error(`${design.id} failed its gates:\n  ${problems.join("\n  ")}`);
  }

  const hash = createHash("sha256").update(lod0.bytes).update(lod1.bytes).digest("hex");
  const shortHash = hash.slice(0, 12);
  mkdirSync(publicDir, { recursive: true });
  const lod0Key = `trophies/${design.id}.${shortHash}.lod0.glb`;
  const lod1Key = `trophies/${design.id}.${shortHash}.lod1.glb`;
  copyFileSync(lod0.output, join(root, "apps/web/public", lod0Key));
  copyFileSync(lod1.output, join(root, "apps/web/public", lod1Key));

  console.log(
    `${design.id}: ${lod0.triangles} tris ${(lod0.bytes.byteLength / 1024).toFixed(0)} KB, ` +
      `LOD1 ${lod1.triangles} tris ${(lod1.bytes.byteLength / 1024).toFixed(0)} KB`,
  );

  return {
    id: `${design.id}-${shortHash}`,
    design: design.id,
    sha256: hash,
    // An unchanged file keeps its review. Any change has to be looked at again.
    status: existing?.sha256 === hash ? existing.status : "draft",
    lod0: { key: lod0Key, triangles: lod0.triangles, bytes: lod0.bytes.byteLength },
    lod1: { key: lod1Key, triangles: lod1.triangles, bytes: lod1.bytes.byteLength },
    rights: {
      origin: "procedural",
      tool: "Blender headless script",
      licence: "Original work",
      commercialOk: true,
    },
  };
}

function removeOldFiles(assets: TrophyAsset[]) {
  if (!existsSync(publicDir)) return;
  const keys = assets.flatMap((a) => [a.lod0.key, a.lod1.key, trophyStillKey(a.lod0.key)]);
  const current = new Set(keys.map((key) => key.replace("trophies/", "")));
  for (const name of readdirSync(publicDir)) {
    if (/\.(glb|webp)$/.test(name) && !current.has(name)) rmSync(join(publicDir, name));
  }
}

/** Only missing stills are drawn after a build, so unchanged ones don't churn in git; `--stills` redraws all. */
async function renderStills(assets: TrophyAsset[], all: boolean) {
  const jobs = assets
    .map((asset) => ({
      file: join(root, "apps/web/public", asset.lod0.key),
      output: join(root, "apps/web/public", trophyStillKey(asset.lod0.key)),
    }))
    .filter((job) => all || !existsSync(job.output));
  if (jobs.length > 0) await renderTrophyStills(jobs, workDir);
  console.log(`Trophy stills drawn: ${jobs.length}`);
}

async function drawContactSheet(assets: TrophyAsset[]) {
  const models = captionModels(assets, loadContent(join(root, "content"))).map(({ asset, lines }) => ({
    file: join(root, "apps/web/public", asset.lod0.key),
    lines,
  }));
  await renderContactSheet(join(workDir, "contact-sheet.png"), models, workDir);
  console.log(`Contact sheet: tools/asset-pipeline/out/contact-sheet.png (${assets.length} trophies)`);
}

async function main() {
  const target = process.argv[2];
  if (!target) {
    console.error("Usage: pnpm asset <design-id> | pnpm asset --all | pnpm asset --stills | pnpm asset --sheet");
    process.exit(1);
  }
  try {
    findBlender();
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
  if (target === "--stills") return renderStills(readManifest(), true);
  if (target === "--sheet") return drawContactSheet(readManifest());

  const designs = loadDesigns(designsDir);
  const chosen = target === "--all" ? designs : designs.filter((design) => design.id === target);
  if (chosen.length === 0) throw new Error(`No design called "${target}"`);

  const known = new Set(loadContent(join(root, "content")).honours.flatMap((h) => h.designs.map((d) => d.id)));
  for (const design of chosen) {
    if (!known.has(design.id)) throw new Error(`${design.id} has no matching trophy design in content/honours`);
  }

  const manifest = new Map(readManifest().map((asset) => [asset.design, asset]));
  const failures: string[] = [];
  for (const design of chosen) {
    try {
      manifest.set(design.id, await processDesign(design, manifest.get(design.id)));
    } catch (error) {
      failures.push((error as Error).message);
    }
  }

  if (failures.length > 0) console.error(`\n${failures.join("\n\n")}\n`);

  const assets = [...manifest.values()];
  if (assets.length > 0) {
    writeManifest(assets);
    removeOldFiles(assets);
    await renderStills(assets, false);

    await drawContactSheet(assets);

    const byDesign = new Map(assets.map((asset) => [asset.design, join(root, "apps/web/public", asset.lod0.key)]));
    const poster = join(root, "apps/web/public", HERO_POSTER_PATH);
    if (HERO_LINEUP.every(({ design }) => byDesign.has(design))) {
      await renderHeroPoster(poster, Object.fromEntries(byDesign), workDir);
      console.log(`Homepage still: apps/web/public/${HERO_POSTER_PATH}`);
    } else {
      // A stale still would show trophies the live hero no longer does.
      rmSync(poster, { force: true });
      console.log("Homepage still skipped: not every hero trophy has a model yet.");
    }
  }

  if (failures.length > 0) process.exit(1);
}

await main();
