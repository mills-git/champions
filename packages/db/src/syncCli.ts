import { resolve } from "node:path";
import { loadContent, validateContent } from "@champions/content-schema";
import { createDb } from "./client";
import { syncContent } from "./sync";

const root = resolve(process.argv[2] ?? "../../content");
const content = loadContent(root);
const errors = validateContent(content).filter((issue) => issue.severity === "error");

if (errors.length > 0) {
  for (const issue of errors) console.error(`${issue.where}: ${issue.message}`);
  console.error(`Sync stopped: ${errors.length} content errors.`);
  process.exit(1);
}

const { db, sql } = createDb();
await syncContent(db, content);
await sql.end();
console.log(`Synced ${content.people.length + content.teams.length} entities and ${content.wins.length} wins.`);
