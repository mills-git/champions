import { join, relative, resolve } from "node:path";
import { ContentLoadError, loadContent, type Content } from "./load";
import { annotation } from "./report";
import { validateContent } from "./validate";

const root = resolve(process.argv[2] ?? "../../content");
const inActions = Boolean(process.env.GITHUB_ACTIONS);
/** Annotations need paths from the repository root, but this runs from the package folder. */
const inRepo = (file: string) =>
  relative(process.env.GITHUB_WORKSPACE ?? process.cwd(), join(root, file)).replaceAll("\\", "/");

function load(): Content {
  try {
    return loadContent(root);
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

const content = load();
const issues = validateContent(content);

for (const issue of issues) {
  console.log(`${issue.severity.toUpperCase()}  ${issue.where}: ${issue.message}`);
  if (inActions && issue.severity === "error") console.log(annotation({ message: `${issue.where}: ${issue.message}` }));
}

const errors = issues.filter((issue) => issue.severity === "error").length;
console.log(
  `${content.people.length} people, ${content.teams.length} teams, ${content.honours.length} honours, ` +
    `${content.wins.length} wins. ${errors} errors, ${issues.length - errors} warnings.`,
);
process.exit(errors > 0 ? 1 : 0);
