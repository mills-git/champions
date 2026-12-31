import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";

const material = z.enum(["gold", "silver", "enamel"]);
const point = z.tuple([z.number(), z.number()]);

const latheDesign = z.strictObject({
  id: z.string().min(1),
  method: z.literal("lathe"),
  /** Finished height in metres. Profiles are in free units and are scaled to this. */
  height: z.number().positive(),
  material,
  sections: z.array(z.strictObject({ points: z.array(point).min(2), material: material.optional() })).min(1),
  handles: z
    .strictObject({
      count: z.number().int().min(1),
      radius: z.number().positive(),
      path: z.array(point).min(2),
      angle: z.number().optional(),
      material: material.optional(),
    })
    .optional(),
  /** Flat pieces, such as a shield, that a turned profile can't make. */
  plates: z
    .array(
      z.strictObject({
        /** The face seen from the front, as [across, up] points in the same units as the sections. */
        outline: z.array(point).min(3),
        thickness: z.number().positive(),
        /** How far the middle of the plate sits in front of the trophy's axis. */
        forward: z.number().optional(),
        material: material.optional(),
      }),
    )
    .optional(),
});

const meshyDesign = z.strictObject({
  id: z.string().min(1),
  method: z.literal("meshy"),
  height: z.number().positive(),
  material,
  /** Text only. Never a real trophy photo or a real trophy's name. */
  prompt: z.string().min(1),
});

export const designSchema = z.discriminatedUnion("method", [latheDesign, meshyDesign]);
export type TrophyDesign = z.output<typeof designSchema>;

/** Designs are filed in a folder per sport, so the search goes into subfolders. */
export function loadDesigns(directory: string): TrophyDesign[] {
  return readdirSync(directory, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".yaml"))
    .sort()
    .map((name) => {
      const parsed = designSchema.safeParse(parse(readFileSync(join(directory, name), "utf8")));
      if (parsed.success) return parsed.data;
      const details = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
      throw new Error(`${name} is invalid:\n${details}`);
    });
}
