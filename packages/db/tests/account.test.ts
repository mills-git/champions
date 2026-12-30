import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { loadContent } from "@champions/content-schema";
import { deleteAccount, exportAccount } from "../src/account";
import { createDb, databaseUrl } from "../src/client";
import { runMigrations } from "../src/migrate";
import * as t from "../src/schema";
import { syncContent } from "../src/sync";

// Its own database, so this file can run alongside the other database tests.
const TEST_DATABASE = "champions_account_test";
const here = dirname(fileURLToPath(import.meta.url));
const fixtures = loadContent(resolve(here, "../../content-schema/fixtures"));
const adminUrl = databaseUrl();

let handle: ReturnType<typeof createDb>;
const db = () => handle.db;

const NOW = new Date("2026-06-01T12:00:00Z");

/** Distinctive values, so finding one anywhere in the database means something was left behind. */
const person = (key: string) => ({
  id: `user-${key}-7f3a`,
  name: `${key} Zebedee`,
  email: `${key}.zebedee@example.test`,
});
const ana = person("ana");
const ben = person("ben");

/** A row in every user table. A new table needs adding here, or the first test fails. */
async function addEverything({ id, name, email }: typeof ana) {
  const [entity] = await db().select().from(t.entity).limit(1);
  const [event] = await db().select().from(t.domainEvent).limit(1);
  const entityId = entity!.id;

  await db().insert(t.user).values({ id, name, email });
  await db()
    .insert(t.session)
    .values({ id: `session-${id}`, token: `secret-session-${id}`, userId: id, expiresAt: NOW });
  await db()
    .insert(t.account)
    .values({
      id: `account-${id}`,
      accountId: `google-${id}`,
      providerId: "google",
      userId: id,
      accessToken: `secret-access-${id}`,
      refreshToken: `secret-refresh-${id}`,
      idToken: `secret-id-${id}`,
      password: `secret-password-${id}`,
    });
  await db().insert(t.idolChoice).values({ userId: id, entityId, chosenAt: NOW });
  await db().insert(t.idolChangeLog).values({ userId: id, toEntityId: entityId, changedAt: NOW });
  await db().insert(t.follow).values({ userId: id, entityId });
  await db().insert(t.notification).values({ userId: id, eventId: event!.id, entityId });
  await db().insert(t.notificationPref).values({ userId: id });
  await db().insert(t.activeDay).values({ userId: id, day: "2026-06-01" });
}

/** Foreign keys that point at the user table, as the database itself sees them. */
async function userReferences() {
  return db().execute<{ table: string; column: string; onDelete: string }>(sql`
    select c.conrelid::regclass::text as "table", a.attname as "column", c.confdeltype as "onDelete"
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'public."user"'::regclass
  `);
}

/** Every table with a row that mentions any of these values, whatever the column. */
async function tablesMentioning(values: string[]) {
  const tables = await db().execute<{ name: string }>(
    sql`select table_name as name from information_schema.tables where table_schema = 'public'`,
  );
  const found: string[] = [];
  for (const { name } of tables) {
    const matches = sql.join(
      values.map((value) => sql`strpos(r::text, ${value}) > 0`),
      sql` or `,
    );
    const rows = await db().execute(sql`select 1 from ${sql.identifier(name)} r where ${matches} limit 1`);
    if (rows.length > 0) found.push(name);
  }
  return found.sort();
}

beforeAll(async () => {
  const admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
  await admin.unsafe(`drop database if exists ${TEST_DATABASE} with (force)`);
  await admin.unsafe(`create database ${TEST_DATABASE}`);
  await admin.end();

  handle = createDb(adminUrl.replace(/\/[^/]+$/, `/${TEST_DATABASE}`));
  await runMigrations(handle.db);
});

beforeEach(async () => {
  await db().execute(sql`truncate ${t.user}, ${t.domainEvent} cascade`);
  await syncContent(db(), fixtures, { now: NOW });
  const [win] = await db().select().from(t.win).limit(1);
  await db()
    .insert(t.domainEvent)
    .values({ type: "win_added", winId: win!.id, occurredAt: NOW, suppressNotifications: false })
    .onConflictDoNothing();
  await addEverything(ana);
  await addEverything(ben);
});

afterAll(async () => {
  await handle.sql.end();
});

describe("deleteAccount", () => {
  it("has a cascade, and a seeded row, for every table that refers to a user", async () => {
    const references = await userReferences();
    expect(references.length).toBeGreaterThan(0);
    for (const { table, column, onDelete } of references) {
      expect(onDelete, `${table} should cascade when a user is deleted`).toBe("c");
      const rows = await db().execute(sql`select 1 from ${sql.raw(table)} where ${sql.identifier(column)} = ${ana.id}`);
      expect(rows.length, `seed ${table} in addEverything`).toBeGreaterThan(0);
    }
  });

  it("leaves nothing about the user anywhere in the database", async () => {
    const values = [ana.id, ana.name, ana.email];
    expect(await tablesMentioning(values)).toContain("user");

    await deleteAccount(db(), ana.id);

    expect(await tablesMentioning(values)).toEqual([]);
  });

  it("leaves other people's data alone", async () => {
    const before = await tablesMentioning([ben.id]);

    await deleteAccount(db(), ana.id);
    await deleteAccount(db(), "nobody");

    expect(await tablesMentioning([ben.id])).toEqual(before);
    expect(await db().select().from(t.user)).toHaveLength(1);
  });
});

describe("exportAccount", () => {
  it("includes every table that refers to, or mentions, the user", async () => {
    const data: Record<string, unknown[]> = await exportAccount(db(), ana.id);
    const referring = (await userReferences()).map(({ table }) => table);
    const mentioning = await tablesMentioning([ana.id, ana.name, ana.email]);

    for (const table of ["user", ...referring, ...mentioning]) {
      expect(data[table]?.length, `add ${table} to exportAccount`).toBeGreaterThan(0);
    }
  });

  it("leaves out other people's data and every sign-in key", async () => {
    const file = JSON.stringify(await exportAccount(db(), ana.id));

    expect(file).toContain(ana.email);
    expect(file).not.toContain(ben.id);
    expect(file).not.toContain(ben.email);
    expect(file).not.toContain("secret-");
  });
});
