import { describe, expect, it } from "vitest";
import { databaseUrl } from "../src/client";
import { requireDatabase } from "../src/reachable";

// Nothing listens on port 1.
const CLOSED = "postgres://someone:hunter2@localhost:1/champions";

describe("requireDatabase", () => {
  it("names the missing database and how to start it", async () => {
    await expect(requireDatabase(CLOSED)).rejects.toThrow("No database at localhost:1. Start it with `pnpm db:up`");
  });

  it("keeps the user and password out of the message", async () => {
    await expect(requireDatabase(CLOSED)).rejects.not.toThrow(/someone|hunter2/);
  });

  it("passes on any other problem unchanged", async () => {
    const missing = databaseUrl().replace(/\/[^/]+$/, "/champions_no_such_database");
    await expect(requireDatabase(missing)).rejects.toThrow('database "champions_no_such_database" does not exist');
  });

  it("is quiet when the database answers", async () => {
    await expect(requireDatabase()).resolves.toBeUndefined();
  });
});
