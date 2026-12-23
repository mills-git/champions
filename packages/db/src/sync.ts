import { and, getTableColumns, inArray, isNull, notInArray, sql } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import type { Content, FactSource } from "@champions/content-schema";
import type { Db } from "./client";
import * as t from "./schema";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const CHUNK = 500;

function chunks<T>(rows: T[]): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < rows.length; i += CHUNK) batches.push(rows.slice(i, i + CHUNK));
  return batches;
}

function snakeCase(key: string): string {
  return key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

/** Inserts or overwrites by primary key. A row that returns to the content files loses its tombstone. */
async function upsert<T extends PgTable>(tx: Tx, table: T, rows: T["$inferInsert"][]) {
  const columns = getTableColumns(table);
  const primary = Object.values(columns).find((column) => column.primary);
  if (!primary) throw new Error("upsert needs a single-column primary key");

  const set: Record<string, unknown> = {};
  for (const [key, column] of Object.entries(columns)) {
    if (!column.primary) set[key] = sql.raw(`excluded."${snakeCase(key)}"`);
  }
  for (const batch of chunks(rows)) {
    await tx
      .insert(table)
      .values(batch)
      .onConflictDoUpdate({ target: primary, set: set as never });
  }
}

async function insertAll<T extends PgTable>(tx: Tx, table: T, rows: T["$inferInsert"][]) {
  for (const batch of chunks(rows)) await tx.insert(table).values(batch);
}

async function tombstoneMissing(tx: Tx, table: PgTable, id: PgColumn, removedAt: PgColumn, keep: string[]) {
  const live = isNull(removedAt);
  await tx
    .update(table)
    .set({ removedAt: new Date() } as never)
    .where(keep.length > 0 ? and(live, notInArray(id, keep)) : live);
}

function factSourceRow(source: FactSource) {
  return {
    sourceId: source.source,
    role: source.role,
    locator: source.locator ?? null,
    verifiedBy: source.verifiedBy ?? null,
    verifiedOn: source.verifiedOn ?? null,
  };
}

export type SyncOptions = {
  now?: Date;
  /** Records new wins without notifying anyone. For back-filling history in bulk. */
  quiet?: boolean;
};

export type SyncResult = {
  /** Wins that weren't in the database before. */
  newWins: number;
  /** New wins recent enough to notify followers about. */
  announced: number;
};

const ANNOUNCE_WITHIN_DAYS = 90;

/**
 * Whether a newly added win is news, rather than history being filled in. Dated wins count if
 * they ended in the last 90 days; undated ones if they're from this year or last.
 */
export function isRecentWin(win: { year: number; endOn?: string | null }, now: Date): boolean {
  if (win.endOn) return now.getTime() - new Date(win.endOn).getTime() <= ANNOUNCE_WITHIN_DAYS * 24 * 60 * 60 * 1000;
  return win.year >= now.getUTCFullYear() - 1;
}

/**
 * Makes the content tables match the content files, in one transaction.
 * It only touches content tables, so user data is never at risk. Each new win gets a
 * `win_added` event in the same transaction, for the notification fan-out to pick up.
 */
export async function syncContent(
  db: Db,
  content: Content,
  { now = new Date(), quiet = false }: SyncOptions = {},
): Promise<SyncResult> {
  const { sports, sources, honours, people, teams, wins, assets } = content;
  const portraits = content.portraits.map((p) => ({ ...p, assetId: `portrait-${p.person}-${p.sha256.slice(0, 12)}` }));

  const entities = [
    ...people.map((p) => ({
      id: p.id,
      kind: "person" as const,
      sportId: p.sport,
      displayName: p.displayName,
      isFeatured: p.featured,
      summary: p.summary ?? null,
      removedAt: null,
    })),
    ...teams.map((x) => ({
      id: x.id,
      kind: "team" as const,
      sportId: x.sport,
      displayName: x.displayName,
      isFeatured: x.featured,
      summary: x.summary ?? null,
      removedAt: null,
    })),
  ];
  const designs = honours.flatMap((h) =>
    h.designs.map((d) => ({
      id: d.id,
      honourId: h.id,
      name: d.name,
      recipientKind: d.recipientKind,
      objectKind: d.objectKind,
      placement: d.placement,
      validFrom: d.validFrom ?? null,
      validTo: d.validTo ?? null,
      removedAt: null,
    })),
  );
  const editions = new Map(
    wins.map((w) => [
      w.editionId,
      {
        id: w.editionId,
        honourId: w.honour,
        label: w.label,
        year: w.year,
        startOn: w.startOn ?? null,
        endOn: w.endOn ?? null,
      },
    ]),
  );
  const winRows = wins.map((w) => ({
    id: w.id,
    editionId: w.editionId,
    recipientEntityId: w.recipient,
    representingTeamId: w.representing ?? null,
    result: w.result,
    status: w.status,
    supersededByWinId: w.supersededBy ?? null,
    note: w.note ?? null,
    removedAt: null,
  }));

  const entityIds = entities.map((e) => e.id);
  const honourIds = honours.map((h) => h.id);
  const winIds = winRows.map((w) => w.id);

  return db.transaction(async (tx) => {
    // Removed wins still have rows, so a win that comes back isn't new.
    const known = new Set<string>();
    for (const batch of chunks(winIds)) {
      const rows = await tx.select({ id: t.win.id }).from(t.win).where(inArray(t.win.id, batch));
      for (const row of rows) known.add(row.id);
    }

    await upsert(
      tx,
      t.sport,
      sports.map((s) => ({ id: s.id, name: s.name, parentId: s.parent ?? null })),
    );
    await upsert(
      tx,
      t.source,
      sources.map((s) => ({ ...s, licence: s.licence ?? null })),
    );

    await upsert(tx, t.entity, entities);
    await tombstoneMissing(tx, t.entity, t.entity.id, t.entity.removedAt, entityIds);
    await upsert(
      tx,
      t.person,
      people.map((p) => ({
        entityId: p.id,
        fullName: p.fullName,
        bornOn: p.bornOn,
        diedOn: p.diedOn ?? null,
        nationality: p.nationality,
        represents: p.represents ?? null,
        position: p.position ?? null,
        retired: p.retired,
      })),
    );
    await upsert(
      tx,
      t.team,
      teams.map((x) => ({
        entityId: x.id,
        teamKind: x.teamKind,
        country: x.country ?? null,
        city: x.city ?? null,
        foundedOn: x.foundedOn ?? null,
        foundedYear: x.foundedYear ?? null,
      })),
    );

    await upsert(
      tx,
      t.honour,
      honours.map((h) => ({
        id: h.id,
        sportId: h.sport,
        category: h.category,
        tier: h.tier,
        region: h.region,
        kind: h.kind,
        removedAt: null,
      })),
    );
    await tombstoneMissing(tx, t.honour, t.honour.id, t.honour.removedAt, honourIds);
    await upsert(tx, t.trophyDesign, designs);
    await tombstoneMissing(
      tx,
      t.trophyDesign,
      t.trophyDesign.id,
      t.trophyDesign.removedAt,
      designs.map((d) => d.id),
    );

    await upsert(tx, t.edition, [...editions.values()]);
    await upsert(tx, t.win, winRows);
    await tombstoneMissing(tx, t.win, t.win.id, t.win.removedAt, winIds);

    // Child rows mean nothing on their own and nothing refers to them, so rebuild them.
    if (entityIds.length > 0) {
      await tx.delete(t.teamNamePeriod).where(inArray(t.teamNamePeriod.teamId, entityIds));
      await tx.delete(t.teamManagerPeriod).where(inArray(t.teamManagerPeriod.teamId, entityIds));
      await tx.delete(t.membership).where(inArray(t.membership.personId, entityIds));
    }
    if (honourIds.length > 0) {
      await tx.delete(t.honourNamePeriod).where(inArray(t.honourNamePeriod.honourId, honourIds));
      await tx.delete(t.honourLineage).where(inArray(t.honourLineage.fromHonourId, honourIds));
    }
    if (winIds.length > 0) {
      await tx.delete(t.winParticipant).where(inArray(t.winParticipant.winId, winIds));
    }
    await tx.delete(t.factSource);
    await tx.delete(t.editionHighlight);

    await insertAll(
      tx,
      t.editionHighlight,
      content.highlights.map((h) => ({
        editionId: h.editionId,
        youtubeId: h.youtubeId,
        title: h.title,
        channel: h.channel,
      })),
    );
    await insertAll(
      tx,
      t.teamNamePeriod,
      teams.flatMap((x) =>
        x.names.map((n) => ({ teamId: x.id, name: n.name, fromYear: n.fromYear ?? null, toYear: n.toYear ?? null })),
      ),
    );
    await insertAll(
      tx,
      t.teamManagerPeriod,
      teams.flatMap((x) =>
        x.managers.map((m) => ({
          teamId: x.id,
          name: m.name,
          role: m.role,
          fromYear: m.fromYear,
          toYear: m.toYear ?? null,
        })),
      ),
    );
    await insertAll(
      tx,
      t.membership,
      people.flatMap((p) =>
        p.memberships.map((m) => ({ personId: p.id, teamId: m.team, fromYear: m.fromYear, toYear: m.toYear ?? null })),
      ),
    );
    await insertAll(
      tx,
      t.honourNamePeriod,
      honours.flatMap((h) =>
        h.names.map((n) => ({ honourId: h.id, name: n.name, fromYear: n.fromYear ?? null, toYear: n.toYear ?? null })),
      ),
    );
    await insertAll(
      tx,
      t.honourLineage,
      honours.flatMap((h) =>
        h.lineage.map((l) => ({ fromHonourId: h.id, toHonourId: l.to, kind: l.kind, countsToward: l.countsToward })),
      ),
    );
    await insertAll(
      tx,
      t.winParticipant,
      wins.flatMap((w) =>
        w.participants.map((p) => ({
          winId: w.id,
          personId: p.person,
          role: p.role,
          medalStatus: p.medalStatus ?? null,
        })),
      ),
    );
    await insertAll(tx, t.factSource, [
      ...people.flatMap((p) =>
        p.sources.map((s) => ({ factType: "person" as const, factId: p.id, ...factSourceRow(s) })),
      ),
      ...teams.flatMap((x) => x.sources.map((s) => ({ factType: "team" as const, factId: x.id, ...factSourceRow(s) }))),
      ...wins.flatMap((w) => w.sources.map((s) => ({ factType: "win" as const, factId: w.id, ...factSourceRow(s) }))),
      // The date of an edition is a fact of its own, with its own sources.
      ...content.editionDates.flatMap((d) =>
        d.sources.map((s) => ({ factType: "edition" as const, factId: d.editionId, ...factSourceRow(s) })),
      ),
    ]);

    // Old versions stay on record as retired, so a model's or photo's history is never lost.
    const assetIds = [...assets.map((a) => a.id), ...portraits.map((p) => p.assetId)];
    await tx
      .update(t.asset)
      .set({ status: "retired" })
      .where(assetIds.length > 0 ? notInArray(t.asset.id, assetIds) : undefined);
    await upsert(
      tx,
      t.asset,
      assets.map((a) => ({
        id: a.id,
        storageKey: a.lod0.key,
        lodStorageKey: a.lod1.key,
        sha256: a.sha256,
        triangles: a.lod0.triangles,
        lodTriangles: a.lod1.triangles,
        bytes: a.lod0.bytes,
        status: a.status,
      })),
    );
    await upsert(
      tx,
      t.assetRights,
      assets.map((a) => ({
        assetId: a.id,
        origin: a.rights.origin,
        tool: a.rights.tool,
        plan: a.rights.plan ?? null,
        termsSnapshot: a.rights.termsSnapshot ?? null,
        prompt: a.rights.prompt ?? null,
        licence: a.rights.licence,
        attribution: a.rights.attribution ?? null,
        commercialOk: a.rights.commercialOk,
      })),
    );
    await upsert(
      tx,
      t.asset,
      portraits.map((p) => ({ id: p.assetId, storageKey: p.file, sha256: p.sha256, status: p.status })),
    );
    await upsert(
      tx,
      t.assetRights,
      portraits.map((p) => ({
        assetId: p.assetId,
        origin: "licensed",
        tool: "Wikimedia Commons",
        licence: p.licence,
        attribution: p.author,
        commercialOk: true,
      })),
    );
    await tx.delete(t.entityImage);
    await insertAll(
      tx,
      t.entityImage,
      portraits.map((p) => ({
        entityId: p.person,
        assetId: p.assetId,
        role: "portrait",
        alt: p.alt,
        sourceUrl: p.sourceUrl,
        licenceUrl: p.licenceUrl,
        focus: p.focus,
      })),
    );
    await tx.delete(t.designAsset);
    await insertAll(
      tx,
      t.designAsset,
      assets.map((a) => ({ designId: a.design, assetId: a.id, priority: a.rights.origin === "licensed" ? 0 : 10 })),
    );

    const events = wins.flatMap((w) =>
      w.statusEvents.map((e) => ({
        id: `${w.id}:${e.on}:${e.status}`,
        winId: w.id,
        status: e.status,
        occurredOn: e.on,
        reason: e.reason,
      })),
    );
    if (events.length > 0) await tx.insert(t.winStatusEvent).values(events).onConflictDoNothing();

    const added = wins
      .filter((w) => !known.has(w.id))
      .map((w) => {
        const suppressNotifications = quiet || !isRecentWin(w, now);
        // Nothing to fan out for history, so it's done from the start.
        return {
          type: "win_added" as const,
          winId: w.id,
          occurredAt: now,
          suppressNotifications,
          fannedOutAt: suppressNotifications ? now : null,
        };
      });
    for (const batch of chunks(added)) await tx.insert(t.domainEvent).values(batch).onConflictDoNothing();
    return { newWins: added.length, announced: added.filter((e) => !e.suppressNotifications).length };
  });
}
