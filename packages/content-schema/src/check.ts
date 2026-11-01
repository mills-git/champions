import { resolve } from "node:path";
import { loadContent } from "./load";
import { validateContent } from "./validate";

const root = resolve(process.argv[2] ?? "../../content");
const content = loadContent(root);
const issues = validateContent(content);

for (const issue of issues) {
  console.log(`${issue.severity.toUpperCase()}  ${issue.where}: ${issue.message}`);
}

const errors = issues.filter((issue) => issue.severity === "error").length;
console.log(
  `${content.people.length} people, ${content.teams.length} teams, ${content.honours.length} honours, ` +
    `${content.wins.length} wins. ${errors} errors, ${issues.length - errors} warnings.`,
);
process.exit(errors > 0 ? 1 : 0);
