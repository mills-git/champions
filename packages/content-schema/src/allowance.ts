import type { Issue } from "./validate";

export const issueLine = ({ where, message }: Issue) => `${where}: ${message}`;

/** Stale lines count against the check too, so the list of allowed warnings only shrinks. */
export function compareWarnings(issues: Issue[], allowed: string[]): { added: string[]; stale: string[] } {
  const warnings = issues.filter((issue) => issue.severity === "warning").map(issueLine);
  return {
    added: warnings.filter((line) => !allowed.includes(line)),
    stale: allowed.filter((line) => !warnings.includes(line)),
  };
}
