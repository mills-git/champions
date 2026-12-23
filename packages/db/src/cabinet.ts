import { and, asc, eq, inArray, isNull, notInArray, or, sql } from "drizzle-orm";
import { trophyStillKey, type ExhibitInput } from "@champions/cabinet-layout";
import { countsTowardTotal, honourNameAt } from "@champions/content-schema";
import type { Db } from "./client";
import * as t from "./schema";

type DesignRow = typeof t.trophyDesign.$inferSelect;

/**
 * The design a recipient receives that year for that result. A bronze medallist gets the bronze
 * medal, and a player shares their team's trophy when the honour has no design for people.
 */
export function chooseDesign(
  designs: DesignRow[],
  recipientKind: "person" | "team",
  year: number,
  result = "winner",
): DesignRow | undefined {
  const inYear = designs.filter(
    (d) => (d.validFrom === null || d.validFrom <= year) && (d.validTo === null || year <= d.validTo),
  );
  const forResult = inYear.filter((d) => d.placement === result);
  const candidates = forResult.length > 0 ? forResult : inYear.filter((d) => d.placement === "winner");
  return candidates.find((d) => d.recipientKind === recipientKind) ?? candidates[0] ?? inYear[0];
}

/** Every design's usable models, best first. */
export function loadModels(db: Db) {
  return db
    .select({
      designId: t.designAsset.designId,
      lod0: t.asset.storageKey,
      lod1: t.asset.lodStorageKey,
      triangles: t.asset.triangles,
      lodTriangles: t.asset.lodTriangles,
    })
    .from(t.designAsset)
    .innerJoin(t.asset, eq(t.asset.id, t.designAsset.assetId))
    .where(notInArray(t.asset.status, ["retired", "takedown"]))
    .orderBy(asc(t.designAsset.priority));
}

type EditionWinner = {
  id: string;
  name: string;
  kind: "person" | "team";
  linkable: boolean;
  status: (typeof t.winStatus.enumValues)[number];
  result: string;
  supersededByWinId: string | null;
};

/**
 * The trophy to show for one edition, with the cabinets that hold it. There is one picture even
 * when the title is shared, and none when no win counts or the design has no model.
 */
export async function getEditionTrophy(db: Db, honourId: string, year: number, winners: EditionWinner[]) {
  const counted = winners.filter((w) =>
    countsTowardTotal({ status: w.status, supersededBy: w.supersededByWinId ?? undefined }),
  );
  const lead = counted.find((w) => w.result === "winner") ?? counted[0];
  if (!lead) return null;

  const designs = await db
    .select()
    .from(t.trophyDesign)
    .where(and(eq(t.trophyDesign.honourId, honourId), isNull(t.trophyDesign.removedAt)));
  const design = chooseDesign(designs, lead.kind, year, lead.result);
  const model = design && (await loadModels(db)).find((m) => m.designId === design.id);
  if (!design || !model) return null;

  return {
    name: design.name,
    objectKind: design.objectKind,
    image: `/${trophyStillKey(model.lod0)}`,
    cabinets: counted.filter((w) => w.linkable).map(({ id, name, kind }) => ({ id, name, kind })),
  };
}

export async function getCabinet(db: Db, id: string, kind: "person" | "team") {
  const [entity] = await db
    .select({ displayName: t.entity.displayName })
    .from(t.entity)
    .where(
      and(eq(t.entity.id, id), eq(t.entity.kind, kind), eq(t.entity.isFeatured, true), isNull(t.entity.removedAt)),
    );
  if (!entity) return null;

  const wins = await db
    .select({
      honourId: t.honour.id,
      tier: t.honour.tier,
      label: t.edition.label,
      year: t.edition.year,
      status: t.win.status,
      result: t.win.result,
      supersededByWinId: t.win.supersededByWinId,
    })
    .from(t.win)
    .innerJoin(t.edition, eq(t.edition.id, t.win.editionId))
    .innerJoin(t.honour, eq(t.honour.id, t.edition.honourId))
    .leftJoin(t.winParticipant, and(eq(t.winParticipant.winId, t.win.id), eq(t.winParticipant.personId, id)))
    .where(
      and(isNull(t.win.removedAt), or(eq(t.win.recipientEntityId, id), sql`${t.winParticipant.personId} is not null`)),
    )
    .orderBy(asc(t.edition.year));

  // Vacated and superseded wins stay on the profile list but never reach the shelf.
  const shelf = wins.filter((w) =>
    countsTowardTotal({ status: w.status, supersededBy: w.supersededByWinId ?? undefined }),
  );
  const honourIds = [...new Set(shelf.map((w) => w.honourId))];
  if (honourIds.length === 0) return { displayName: entity.displayName, exhibits: [] };

  const [designs, names, models] = await Promise.all([
    db
      .select()
      .from(t.trophyDesign)
      .where(and(inArray(t.trophyDesign.honourId, honourIds), isNull(t.trophyDesign.removedAt))),
    db.select().from(t.honourNamePeriod).where(inArray(t.honourNamePeriod.honourId, honourIds)),
    loadModels(db),
  ]);

  const currentYear = new Date().getFullYear();
  const exhibits = new Map<string, ExhibitInput>();
  for (const win of shelf) {
    const design = chooseDesign(
      designs.filter((d) => d.honourId === win.honourId),
      kind,
      win.year,
      win.result,
    );
    const key = design?.id ?? `${win.honourId}:no-design`;
    const existing = exhibits.get(key);
    if (existing) {
      existing.labels.push(win.label);
      continue;
    }
    const model = design ? models.find((m) => m.designId === design.id) : undefined;
    const honourNames = names.filter((n) => n.honourId === win.honourId);
    exhibits.set(key, {
      designId: key,
      honourName: honourNames.length > 0 ? honourNameAt(honourNames, currentYear) : win.honourId,
      designName: design?.name ?? "Trophy",
      tier: win.tier,
      objectKind: design?.objectKind ?? "cup",
      placement: design?.placement ?? "winner",
      labels: [win.label],
      model:
        model?.lod1 && model.triangles && model.lodTriangles
          ? {
              lod0: { url: `/${model.lod0}`, triangles: model.triangles },
              lod1: { url: `/${model.lod1}`, triangles: model.lodTriangles },
            }
          : undefined,
    });
  }

  return { displayName: entity.displayName, exhibits: [...exhibits.values()] };
}
