import { resolve } from "node:path";
import { loadContent, validateContent } from "@champions/content-schema";
import { createDb } from "./client";
import { fanOutEvents } from "./notifications";
import { requireDatabaseOrExit } from "./reachable";
import { syncContent } from "./sync";

// pnpm content:sync [content folder] [--quiet]
// --quiet records new wins without notifying anyone, for back-filling history in bulk.
const args = process.argv.slice(2);
const quiet = args.includes("--quiet");
const root = resolve(args.find((a) => !a.startsWith("--")) ?? "../../content");
const content = loadContent(root);
const errors = validateContent(content).filter((issue) => issue.severity === "error");

if (errors.length > 0) {
  for (const issue of errors) console.error(`${issue.where}: ${issue.message}`);
  console.error(`Sync stopped: ${errors.length} content errors.`);
  process.exit(1);
}

await requireDatabaseOrExit();
const { db, sql } = createDb();
const result = await syncContent(db, content, { quiet });
const fanned = await fanOutEvents(db);
await sql.end();
console.log(`Synced ${content.people.length + content.teams.length} entities and ${content.wins.length} wins.`);
console.log(
  `${result.newWins} new wins: ${result.announced} announced, ${result.newWins - result.announced} recorded quietly. ` +
    `${fanned.notifications} notifications created.`,
);
