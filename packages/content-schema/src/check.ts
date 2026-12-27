import { join, relative, resolve } from "node:path";
import { compareWarnings, issueLine } from "./allowance";
import { ContentLoadError, loadAllowedWarnings, loadContent } from "./load";
import { annotation } from "./report";
import { validateContent } from "./validate";

const root = resolve(process.argv[2] ?? "../../content");
const inActions = Boolean(process.env.GITHUB_ACTIONS);
/** Annotations need paths from the repository root, but this runs from the package folder. */
const inRepo = (file: string) =>
  relative(process.env.GITHUB_WORKSPACE ?? process.cwd(), join(root, file)).replaceAll("\\", "/");

function load() {
  try {
    return { content: loadContent(root), allowed: loadAllowedWarnings(root) };
  } catch (error) {
    if (!(error instanceof ContentLoadError)) throw error;
    for (const { file, line, message } of error.errors) {
      console.log(`ERROR  ${file}${line ? `:${line}` : ""}: ${message}`);
      if (inActions) console.log(annotation({ file: inRepo(file), line, message }));
    }
    console.log(`Errors in files that did not load: ${error.errors.length}. Fix them to run the other checks.`);
    process.exit(1);
  }
}

const { content, allowed } = load();
const issues = validateContent(content);
const { added, stale } = compareWarnings(issues, allowed);

for (const issue of issues) {
  const line = issueLine(issue);
  const isNew = added.includes(line);
  console.log(`${isNew ? "NEW " : ""}${issue.severity.toUpperCase()}  ${line}`);
  if (inActions && (issue.severity === "error" || isNew)) console.log(annotation({ message: line }));
}

for (const line of stale) {
  const message = `no longer a warning, so delete it: ${line}`;
  console.log(`STALE  allowed-warnings.yaml: ${message}`);
  if (inActions) console.log(annotation({ file: inRepo("allowed-warnings.yaml"), message }));
}

if (added.length > 0) {
  console.log("Fix new warnings. If one is expected, copy it into content/allowed-warnings.yaml and say why.");
}

const errors = issues.filter((issue) => issue.severity === "error").length;
console.log(
  `${content.people.length} people, ${content.teams.length} teams, ${content.honours.length} honours, ` +
    `${content.wins.length} wins. ${errors} errors, ${issues.length - errors} warnings (${added.length} new).`,
);
process.exit(errors + added.length + stale.length > 0 ? 1 : 0);
