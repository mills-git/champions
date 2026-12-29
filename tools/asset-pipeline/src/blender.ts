import { execFile } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { HERO_CAMERA, HERO_LINEUP, HERO_PLINTH_RADIUS, HERO_POSTER_SIZE } from "@champions/cabinet-layout";
import type { TrophyDesign } from "./designs";

const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));
const scripts = resolve(here, "../blender");

const DEFAULT_BLENDER = "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe";

/** Exported so the CLI can stop before doing any work when Blender is missing. */
export function findBlender(env: NodeJS.ProcessEnv = process.env, exists = existsSync): string {
  const path = env.BLENDER_PATH || DEFAULT_BLENDER;
  if (exists(path)) return path;
  const tried = env.BLENDER_PATH ? "the path in BLENDER_PATH" : "the default Windows path";
  throw new Error(
    [
      `Blender not found at ${path} (${tried}).`,
      "Install Blender 5.2, then set BLENDER_PATH to the full path of the program. It's usually:",
      "  macOS:   /Applications/Blender.app/Contents/MacOS/Blender",
      "  Linux:   /usr/bin/blender (run `which blender` to check)",
      `  Windows: ${DEFAULT_BLENDER}`,
      "See tools/asset-pipeline/README.md.",
    ].join("\n"),
  );
}

async function runScript(script: string, args: string[]) {
  // Outside the try, or the "not found" message would be replaced with an empty Blender failure.
  const blender = findBlender();
  try {
    await run(
      blender,
      [
        "--background",
        "--factory-startup",
        "--python-exit-code",
        "1",
        "--python",
        join(scripts, script),
        "--",
        ...args,
      ],
      { maxBuffer: 64 * 1024 * 1024 },
    );
  } catch (error) {
    const output = error as { stdout?: string; stderr?: string };
    throw new Error(`Blender failed on ${script}:\n${output.stderr ?? ""}\n${(output.stdout ?? "").slice(-2000)}`);
  }
}

export async function buildLathe(design: TrophyDesign, workDir: string) {
  mkdirSync(workDir, { recursive: true });
  const designFile = join(workDir, `${design.id}.json`);
  writeFileSync(designFile, JSON.stringify(design));
  await runScript("build_lathe.py", [designFile, workDir]);
  return {
    lod0: join(workDir, `${design.id}.lod0.glb`),
    lod1: join(workDir, `${design.id}.lod1.glb`),
  };
}

export async function renderContactSheet(output: string, models: { file: string; lines: string[] }[], workDir: string) {
  mkdirSync(workDir, { recursive: true });
  const modelsFile = join(workDir, "contact-sheet.json");
  writeFileSync(modelsFile, JSON.stringify(models));
  await runScript("contact_sheet.py", [output, modelsFile]);
}

export async function renderTrophyStills(jobs: { file: string; output: string }[], workDir: string) {
  mkdirSync(workDir, { recursive: true });
  const jobsFile = join(workDir, "trophy-stills.json");
  writeFileSync(jobsFile, JSON.stringify(jobs));
  await runScript("trophy_stills.py", [jobsFile]);
}

/** Renders the homepage line-up from the same models and framing as the live hero. */
export async function renderHeroPoster(output: string, files: Record<string, string>, workDir: string) {
  const scene = {
    lineup: HERO_LINEUP.map((item) => ({ ...item, file: files[item.design] })),
    camera: HERO_CAMERA,
    plinthRadius: HERO_PLINTH_RADIUS,
    size: HERO_POSTER_SIZE,
  };
  const sceneFile = join(workDir, "hero-poster.json");
  writeFileSync(sceneFile, JSON.stringify(scene));
  mkdirSync(dirname(output), { recursive: true });
  await runScript("hero_poster.py", [output, sceneFile]);
}
