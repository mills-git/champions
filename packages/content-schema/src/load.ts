import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { isNode, LineCounter, parseDocument, type Document } from "yaml";
import type { z } from "zod";
import {
  allowedWarningsFileSchema,
  assetsFileSchema,
  editionsFileSchema,
  highlightsFileSchema,
  honoursFileSchema,
  peopleFileSchema,
  portraitsFileSchema,
  sourcesFileSchema,
  sportsFileSchema,
  teamsFileSchema,
  winsFileSchema,
  type WIN_STATUSES,
  type FactSource,
  type Highlight,
  type Honour,
  type Person,
  type Portrait,
  type Source,
  type Sport,
  type Team,
  type Total,
  type TrophyAsset,
  type WinGroup,
} from "./schema";

export type WinStatus = (typeof WIN_STATUSES)[number];

export type Win = {
  id: string;
  editionId: string;
  honour: string;
  label: string;
  /** The calendar year an edition finished, used for ordering and name lookups. */
  year: number;
  startOn?: string;
  endOn?: string;
  recipient: string;
  representing?: string;
  result: string;
  status: WinStatus;
  supersededBy?: string;
  note?: string;
  participants: { person: string; role: string; medalStatus?: string }[];
  statusEvents: { status: WinStatus; on: string; reason: string }[];
  sources: FactSource[];
};

/** One dated edition, from the editions files. */
export type EditionDate = {
  editionId: string;
  honour: string;
  label: string;
  endOn: string;
  sources: FactSource[];
};

export type Content = {
  sports: Sport[];
  sources: Source[];
  honours: Honour[];
  people: Person[];
  teams: Team[];
  wins: Win[];
  totals: Total[];
  editionDates: EditionDate[];
  highlights: (Highlight & { editionId: string })[];
  assets: TrophyAsset[];
  portraits: Portrait[];
};

/** "2004-05" finished in 2005, "1999-00" in 2000, and "2009" in 2009. */
export function editionYear(label: string): number {
  const season = /^(\d{4})[-/](\d{2})$/.exec(label);
  if (season) {
    const start = Number(season[1]);
    const endTwoDigits = Number(season[2]);
    const century = Math.floor(start / 100) * 100;
    return endTwoDigits < start % 100 ? century + 100 + endTwoDigits : century + endTwoDigits;
  }
  const calendar = /^(\d{4})$/.exec(label);
  if (calendar) return Number(calendar[1]);
  throw new Error(`Can't read a year from edition label "${label}"`);
}

export function editionId(honour: string, label: string): string {
  return `${honour}:${label}`;
}

export function winId(recipient: string, honour: string, label: string): string {
  return `${recipient}:${honour}:${label}`;
}

function yamlFiles(path: string): string[] {
  if (!existsSync(path)) return [];
  if (statSync(path).isFile()) return [path];
  return readdirSync(path)
    .sort()
    .flatMap((name) => {
      const child = join(path, name);
      if (statSync(child).isDirectory()) return yamlFiles(child);
      return name.endsWith(".yaml") ? [child] : [];
    });
}

/** Something wrong with one file, named relative to the content folder. */
export type FileError = { file: string; line?: number; message: string };

/** Every invalid file at once, so a contributor doesn't have to fix them one run at a time. */
export class ContentLoadError extends Error {
  constructor(readonly errors: FileError[]) {
    super(errors.map((e) => `${e.file}${e.line ? `:${e.line}` : ""}: ${e.message}`).join("\n"));
    this.name = "ContentLoadError";
  }
}

type SchemaIssue = z.core.$ZodIssue;

/** A union only says "Invalid input", so report the problems of the option that has the value's type. */
function unpackUnion(issue: SchemaIssue): SchemaIssue[] {
  if (issue.code !== "invalid_union") return [issue];
  const sameType = issue.errors.find((option) => !option.some((i) => i.code === "invalid_type" && !i.path.length));
  if (!sameType) return [issue];
  return sameType.flatMap((inner) => unpackUnion({ ...inner, path: [...issue.path, ...inner.path] }));
}

/** The line a schema issue points at, or its parent's when the field itself is missing. */
function lineOf(document: Document, lines: LineCounter, path: PropertyKey[]): number | undefined {
  for (let depth = path.length; depth >= 0; depth--) {
    const node = depth ? document.getIn(path.slice(0, depth), true) : document.contents;
    if (isNode(node) && node.range) return lines.linePos(node.range[0]).line;
  }
  return undefined;
}

/** Parses and checks one file. Problems are added to `errors` and the file is left out. */
function readOne<S extends z.ZodType>(root: string, file: string, schema: S, errors: FileError[]): z.output<S>[] {
  const name = relative(root, file).replaceAll("\\", "/");
  const lines = new LineCounter();
  const document = parseDocument(readFileSync(file, "utf8"), { lineCounter: lines, prettyErrors: false });
  if (document.errors.length) {
    for (const { pos, message } of document.errors) {
      errors.push({ file: name, line: lines.linePos(pos[0]).line, message });
    }
    return [];
  }
  const parsed = schema.safeParse(document.toJS());
  if (parsed.success) return [parsed.data];
  for (const issue of parsed.error.issues.flatMap(unpackUnion)) {
    const message = issue.path.length ? `${issue.path.join(".")}: ${issue.message}` : issue.message;
    errors.push({ file: name, line: lineOf(document, lines, issue.path), message });
  }
  return [];
}

function readAll<S extends z.ZodType>(root: string, path: string, schema: S, errors: FileError[]): z.output<S>[] {
  return yamlFiles(join(root, path)).flatMap((file) => readOne(root, file, schema, errors));
}

function mergeSources(into: FactSource[], from: FactSource[]) {
  for (const source of from) {
    const known = into.some((s) => s.source === source.source && s.role === source.role);
    if (!known) into.push(source);
  }
}

/** The same win can come from a club's file and a player's file, so rows with one ID are merged. */
export function expandWins(groups: WinGroup[]): Win[] {
  const wins = new Map<string, Win>();
  for (const group of groups) {
    for (const entry of group.editions) {
      const edition = typeof entry === "string" ? { label: entry } : entry;
      const id = winId(group.recipient, group.honour, edition.label);
      const existing = wins.get(id);
      if (existing) {
        for (const participant of group.participants) {
          if (!existing.participants.some((p) => p.person === participant.person)) {
            existing.participants.push(participant);
          }
        }
        mergeSources(existing.sources, group.sources);
        continue;
      }
      const detail = typeof entry === "string" ? undefined : entry;
      wins.set(id, {
        id,
        editionId: editionId(group.honour, edition.label),
        honour: group.honour,
        label: edition.label,
        year: editionYear(edition.label),
        startOn: detail?.startOn,
        endOn: detail?.endOn,
        recipient: group.recipient,
        representing: group.representing,
        result: detail?.result ?? "winner",
        status: detail?.status ?? "valid",
        supersededBy: detail?.supersededBy,
        note: detail?.note,
        participants: [...group.participants],
        statusEvents: detail?.statusEvents ?? [],
        sources: [...group.sources],
      });
    }
  }
  return [...wins.values()];
}

export function expandEditionDates(
  groups: { honour: string; dates: Record<string, string>; sources: FactSource[] }[],
): EditionDate[] {
  return groups.flatMap((group) =>
    Object.entries(group.dates).map(([label, endOn]) => ({
      editionId: editionId(group.honour, label),
      honour: group.honour,
      label,
      endOn,
      sources: group.sources,
    })),
  );
}

/** Gives every win of a dated edition its date. A date already on a win is kept; validation flags a clash. */
export function applyEditionDates(wins: Win[], dates: EditionDate[]): Win[] {
  const byEdition = new Map(dates.map((d) => [d.editionId, d.endOn]));
  return wins.map((win) =>
    win.endOn || !byEdition.has(win.editionId) ? win : { ...win, endOn: byEdition.get(win.editionId) },
  );
}

/** A missing file allows nothing. */
export function loadAllowedWarnings(root: string): string[] {
  const errors: FileError[] = [];
  const files = readAll(root, "allowed-warnings.yaml", allowedWarningsFileSchema, errors);
  if (errors.length) throw new ContentLoadError(errors);
  return files.flatMap((f) => f.allowed);
}

export function loadContent(root: string): Content {
  const errors: FileError[] = [];
  const read = <S extends z.ZodType>(path: string, schema: S) => readAll(root, path, schema, errors);
  const files = {
    sports: read("sports.yaml", sportsFileSchema),
    sources: read("sources", sourcesFileSchema),
    honours: read("honours", honoursFileSchema),
    people: read("people", peopleFileSchema),
    teams: read("teams", teamsFileSchema),
    wins: read("wins", winsFileSchema),
    editions: read("editions", editionsFileSchema),
    highlights: read("highlights", highlightsFileSchema),
    assets: read("assets", assetsFileSchema),
    portraits: read("portraits.yaml", portraitsFileSchema),
  };
  // Cross-checking half-loaded content would report references as unknown when their file is merely broken.
  if (errors.length) throw new ContentLoadError(errors);

  const editionDates = expandEditionDates(files.editions.flatMap((f) => f.editions));
  return {
    sports: files.sports.flatMap((f) => f.sports),
    sources: files.sources.flatMap((f) => f.sources),
    honours: files.honours.flatMap((f) => f.honours),
    people: files.people.flatMap((f) => f.people),
    teams: files.teams.flatMap((f) => f.teams),
    wins: applyEditionDates(expandWins(files.wins.flatMap((f) => f.wins)), editionDates),
    totals: files.wins.flatMap((f) => f.totals),
    editionDates,
    highlights: files.highlights
      .flatMap((f) => f.highlights)
      .map((h) => ({ ...h, editionId: editionId(h.honour, h.label) })),
    assets: files.assets.flatMap((f) => f.assets),
    portraits: files.portraits.flatMap((f) => f.portraits),
  };
}
