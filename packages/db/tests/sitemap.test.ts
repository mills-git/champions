import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadContent } from "@champions/content-schema";
import { createDb, databaseUrl } from "../src/client";
import { getCompetition } from "../src/competitions";
import { runMigrations } from "../src/migrate";
import { getEditionPage, getEntityProfile, getFeaturedEntities } from "../src/queries";
import * as t from "../src/schema";
import { getSitemapPaths } from "../src/sitemap";
import { syncContent } from "../src/sync";

const TEST_DATABASE = "champions_sitemap_test";
const here = dirname(fileURLToPath(import.meta.url));
const fixtures = loadContent(resolve(here, "../../content-schema/fixtures"));

const adminUrl = databaseUrl();
let handle: ReturnType<typeof createDb>;

beforeAll(async () => {
  const admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
  await admin.unsafe(`drop database if exists ${TEST_DATABASE} with (force)`);
  await admin.unsafe(`create database ${TEST_DATABASE}`);
  await admin.end();

  handle = createDb(adminUrl.replace(/\/[^/]+$/, `/${TEST_DATABASE}`));
  await runMigrations(handle.db);
  await syncContent(handle.db, fixtures);
});

afterAll(async () => {
  await handle.sql.end();
});

describe("sitemap paths", () => {
  it("each lead to a page", async () => {
    const paths = await getSitemapPaths(handle.db);
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) {
      const [, section, first, second] = path.split("/").map(decodeURIComponent);
      if (section === "honours") expect(await getEditionPage(handle.db, first!, second!), path).not.toBeNull();
      else if (section === "competitions") {
        expect(await getCompetition(handle.db, first!), path).toHaveProperty("editions");
      } else {
        const kind = section === "players" ? "person" : "team";
        expect(await getEntityProfile(handle.db, first!, kind), path).not.toBeNull();
      }
    }
    for (const section of ["players", "teams", "competitions", "honours"]) {
      expect(paths.some((path) => path.startsWith(`/${section}/`))).toBe(true);
    }
  });

  it("leave out a champion who has been removed", async () => {
    const [champion] = await getFeaturedEntities(handle.db);
    const path = `/${champion!.kind === "person" ? "players" : "teams"}/${champion!.id}`;
    expect(await getSitemapPaths(handle.db)).toContain(path);

    await handle.db.update(t.entity).set({ removedAt: new Date() }).where(eq(t.entity.id, champion!.id));
    expect(await getSitemapPaths(handle.db)).not.toContain(path);
  });
});
