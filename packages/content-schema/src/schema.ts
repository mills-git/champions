import { z } from "zod";

export const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be a kebab-case slug");
const isoDate = z.iso.date();
const year = z.number().int().min(1800).max(2100);

export const sportSchema = z.strictObject({
  id: slug,
  name: z.string().min(1),
  parent: slug.optional(),
});

export const sourceSchema = z.strictObject({
  id: slug,
  publisher: z.string().min(1),
  title: z.string().min(1),
  url: z.url(),
  retrievedOn: isoDate,
  licence: z.string().optional(),
});

export const factSourceSchema = z.strictObject({
  source: slug,
  role: z.enum(["primary", "independent"]),
  locator: z.string().optional(),
  verifiedBy: z.string().optional(),
  verifiedOn: isoDate.optional(),
});

export const OBJECT_KINDS = [
  "cup",
  "plate",
  "shield",
  "figurative",
  "ball",
  "ring",
  "jacket",
  "medal",
  "belt",
  "plaque",
] as const;

/** Where a competition belongs, set by who can enter it rather than where it is played. */
export const REGIONS = [
  "world",
  "europe",
  "south-america",
  "north-america",
  "southern-hemisphere",
  "arab-world",
  "england",
  "spain",
  "germany",
  "france",
  "italy",
  "portugal",
  "saudi-arabia",
  "united-states",
  "new-zealand",
  "japan",
] as const;

/** An award or ranking goes to a player who was picked or placed, rather than to the winner of an event. */
export const HONOUR_KINDS = ["competition", "award"] as const;

export const designSchema = z.strictObject({
  id: slug,
  name: z.string().min(1),
  recipientKind: z.enum(["person", "team"]),
  objectKind: z.enum(OBJECT_KINDS),
  placement: z.string().default("winner"),
  validFrom: year.optional(),
  validTo: year.optional(),
});

export const honourSchema = z.strictObject({
  id: slug,
  sport: slug,
  region: z.enum(REGIONS),
  kind: z.enum(HONOUR_KINDS).default("competition"),
  category: z.enum(["team", "individual"]),
  /** 1 is the highest honour in the sport. Cabinets use this to decide what makes the shelf. */
  tier: z.number().int().min(1).max(3),
  names: z
    .array(z.strictObject({ name: z.string().min(1), fromYear: year.optional(), toYear: year.optional() }))
    .min(1),
  lineage: z
    .array(
      z.strictObject({
        to: slug,
        kind: z.enum(["rename", "merge", "split"]),
        /** Whether wins of this honour also count toward the honour it became. */
        countsToward: z.boolean(),
      }),
    )
    .default([]),
  designs: z.array(designSchema).default([]),
});

export const personSchema = z.strictObject({
  id: slug,
  displayName: z.string().min(1),
  fullName: z.string().min(1),
  sport: slug,
  bornOn: isoDate,
  diedOn: isoDate.optional(),
  nationality: z.string().min(1),
  /** The country they compete for, which can differ from their nationality. */
  represents: z.string().optional(),
  position: z.string().optional(),
  retired: z.boolean().default(false),
  featured: z.boolean().default(false),
  summary: z.string().optional(),
  memberships: z.array(z.strictObject({ team: slug, fromYear: year, toYear: year.optional() })).default([]),
  sources: z.array(factSourceSchema).default([]),
});

export const teamSchema = z.strictObject({
  id: slug,
  displayName: z.string().min(1),
  sport: slug,
  teamKind: z.enum(["club", "national", "franchise", "composite"]),
  country: z.string().optional(),
  city: z.string().optional(),
  foundedOn: isoDate.optional(),
  /** For sources that only give a year. Never invent a day and month to fill foundedOn. */
  foundedYear: year.optional(),
  featured: z.boolean().default(false),
  summary: z.string().optional(),
  names: z
    .array(z.strictObject({ name: z.string().min(1), fromYear: year.optional(), toYear: year.optional() }))
    .default([]),
  managers: z
    .array(
      z.strictObject({
        name: z.string().min(1),
        role: z.string().default("Manager"),
        fromYear: year,
        toYear: year.optional(),
      }),
    )
    .default([]),
  sources: z.array(factSourceSchema).default([]),
});

export const WIN_STATUSES = ["valid", "vacated", "disputed", "shared"] as const;

/** A year or a season. Anything else has no year to order wins by. */
const editionLabel = z.string().regex(/^\d{4}([-/]\d{2})?$/, 'expected an edition label like "2009" or "2004-05"');

const editionDetail = z.strictObject({
  label: editionLabel,
  startOn: isoDate.optional(),
  endOn: isoDate.optional(),
  result: z.string().default("winner"),
  status: z.enum(WIN_STATUSES).default("valid"),
  /** The win that replaces this one, as `recipient:honour:label`. */
  supersededBy: z.string().optional(),
  note: z.string().optional(),
  statusEvents: z
    .array(z.strictObject({ status: z.enum(WIN_STATUSES), on: isoDate, reason: z.string().min(1) }))
    .default([]),
});

/** One honour won in many editions fits on one row, which keeps curation fast. */
export const winGroupSchema = z.strictObject({
  honour: slug,
  recipient: slug,
  representing: slug.optional(),
  participants: z
    .array(
      z.strictObject({
        person: slug,
        role: z.string().default("player"),
        medalStatus: z.string().optional(),
      }),
    )
    .default([]),
  editions: z
    .array(
      z.union([editionLabel, editionDetail], {
        error: 'expected a year or season in quotes, like "2009" or "2004-05", or an entry with a label',
      }),
    )
    .min(1),
  sources: z.array(factSourceSchema).default([]),
});

/** `all` counts wins received or played in; `direct` only those received, `played-in` only those played in. */
export const TOTAL_COUNTING = ["all", "direct", "played-in"] as const;

/** A figure a source states, checked against the wins so that a missing or doubled row shows up. */
export const totalSchema = z.strictObject({
  who: slug,
  /** One honour, or several counted together, such as the four golf majors. */
  honour: z.union([slug, z.array(slug).min(2)]).optional(),
  counting: z.enum(TOTAL_COUNTING).default("all"),
  count: z.number().int().min(0),
  source: slug,
});
export type Total = z.output<typeof totalSchema>;

const assetFile = z.strictObject({
  key: z.string().min(1),
  triangles: z.number().int().positive(),
  bytes: z.number().int().positive(),
});

/** One 3D model of a trophy design, with the record of where it came from. */
export const trophyAssetSchema = z.strictObject({
  id: z.string().min(1),
  design: slug,
  sha256: z.string().length(64),
  status: z.enum(["draft", "approved", "retired", "takedown"]),
  lod0: assetFile,
  lod1: assetFile,
  rights: z.strictObject({
    origin: z.enum(["procedural", "generated", "licensed"]),
    tool: z.string().min(1),
    plan: z.string().optional(),
    termsSnapshot: z.string().optional(),
    prompt: z.string().optional(),
    licence: z.string().min(1),
    attribution: z.string().optional(),
    commercialOk: z.boolean(),
  }),
});

/** A player's photo and the credit its licence asks for. Only free licences that allow reuse. */
export const portraitSchema = z.strictObject({
  person: slug,
  /** The path under apps/web/public. */
  file: z.string().regex(/^portraits\/[\w.-]+\.(jpg|webp)$/),
  sha256: z.string().length(64),
  status: z.enum(["draft", "approved", "retired", "takedown"]).default("draft"),
  alt: z.string().min(1),
  author: z.string().min(1),
  licence: z.string().regex(/^(CC0|Public domain|CC BY(-SA)? [234]\.0)$/, "needs a licence that allows reuse"),
  licenceUrl: z.url(),
  sourceUrl: z.url({ hostname: /^commons\.wikimedia\.org$/ }),
  /** The part to keep in view when the photo is cropped, as a CSS object-position. */
  focus: z
    .string()
    .regex(/^\d{1,3}% \d{1,3}%$/)
    .default("50% 50%"),
});
export type Portrait = z.output<typeof portraitSchema>;

export const portraitsFileSchema = z.strictObject({ portraits: z.array(portraitSchema) });

/**
 * The day each edition of an honour was decided: the final, the last round, the ceremony.
 * Kept apart from wins because one edition can appear in several files (a club's and a
 * player's), and its date must be the same in all of them.
 */
export const editionDatesSchema = z.strictObject({
  honour: slug,
  /** Labels as in the wins files ("2008-09", "2009"), mapped to ISO dates. */
  dates: z.record(z.string(), isoDate),
  sources: z.array(factSourceSchema).min(1),
});
export type EditionDates = z.infer<typeof editionDatesSchema>;

export const editionsFileSchema = z.strictObject({ editions: z.array(editionDatesSchema) });

/**
 * A highlights video for one edition. Only the 11-character YouTube ID is stored, never a URL,
 * so nothing but an ID can reach the embed's `src`. Use official channels, not re-uploads.
 */
export const highlightSchema = z.strictObject({
  honour: slug,
  /** The edition's label as in the wins files ("2005-06", "2009"). */
  label: z.string().min(1),
  youtubeId: z.string().regex(/^[\w-]{11}$/, "expected an 11-character YouTube video ID, not a URL"),
  title: z.string().min(1),
  channel: z.string().min(1),
});
export type Highlight = z.output<typeof highlightSchema>;

export const highlightsFileSchema = z.strictObject({ highlights: z.array(highlightSchema) });
export const assetsFileSchema = z.strictObject({ assets: z.array(trophyAssetSchema) });
export const sportsFileSchema = z.strictObject({ sports: z.array(sportSchema) });
export const sourcesFileSchema = z.strictObject({ sources: z.array(sourceSchema) });
export const honoursFileSchema = z.strictObject({ honours: z.array(honourSchema) });
export const peopleFileSchema = z.strictObject({ people: z.array(personSchema) });
export const teamsFileSchema = z.strictObject({ teams: z.array(teamSchema) });
/** The warnings `content:check` lets through, each written as it prints them. */
export const allowedWarningsFileSchema = z.strictObject({ allowed: z.array(z.string().min(1)) });
export const winsFileSchema = z.strictObject({
  totals: z.array(totalSchema).default([]),
  wins: z.array(winGroupSchema),
});

export type Sport = z.output<typeof sportSchema>;
export type Source = z.output<typeof sourceSchema>;
export type FactSource = z.output<typeof factSourceSchema>;
export type Design = z.output<typeof designSchema>;
export type Honour = z.output<typeof honourSchema>;
export type Person = z.output<typeof personSchema>;
export type Team = z.output<typeof teamSchema>;
export type WinGroup = z.output<typeof winGroupSchema>;
export type TrophyAsset = z.output<typeof trophyAssetSchema>;
