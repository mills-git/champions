import {
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// IDs are stable slugs from the content files, so a re-sync always lands on the same row.
// `removedAt` marks content taken out of git. Rows stay, because users will follow them later.

export const entityKind = pgEnum("entity_kind", ["person", "team"]);
export const teamKind = pgEnum("team_kind", ["club", "national", "franchise", "composite"]);
export const honourCategory = pgEnum("honour_category", ["team", "individual"]);
export const honourKind = pgEnum("honour_kind", ["competition", "award"]);
export const lineageKind = pgEnum("lineage_kind", ["rename", "merge", "split"]);
export const objectKind = pgEnum("object_kind", [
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
]);
export const winStatus = pgEnum("win_status", ["valid", "vacated", "disputed", "shared"]);
export const sourceRole = pgEnum("source_role", ["primary", "independent"]);
export const factType = pgEnum("fact_type", ["person", "team", "win", "edition"]);
export const assetStatus = pgEnum("asset_status", ["draft", "approved", "retired", "takedown"]);

export const sport = pgTable("sport", {
  id: text().primaryKey(),
  name: text().notNull(),
  parentId: text(),
});

export const entity = pgTable(
  "entity",
  {
    id: text().primaryKey(),
    kind: entityKind().notNull(),
    sportId: text()
      .notNull()
      .references(() => sport.id),
    displayName: text().notNull(),
    isFeatured: boolean().notNull().default(false),
    summary: text(),
    removedAt: timestamp({ withTimezone: true }),
  },
  (t) => [index("entity_featured_idx").on(t.isFeatured)],
);

export const person = pgTable("person", {
  entityId: text()
    .primaryKey()
    .references(() => entity.id),
  fullName: text().notNull(),
  bornOn: date().notNull(),
  diedOn: date(),
  nationality: text().notNull(),
  represents: text(),
  position: text(),
  retired: boolean().notNull().default(false),
});

export const team = pgTable("team", {
  entityId: text()
    .primaryKey()
    .references(() => entity.id),
  teamKind: teamKind().notNull(),
  country: text(),
  city: text(),
  foundedOn: date(),
  foundedYear: integer(),
});

export const teamNamePeriod = pgTable("team_name_period", {
  id: serial().primaryKey(),
  teamId: text()
    .notNull()
    .references(() => entity.id),
  name: text().notNull(),
  fromYear: integer(),
  toYear: integer(),
});

export const teamManagerPeriod = pgTable("team_manager_period", {
  id: serial().primaryKey(),
  teamId: text()
    .notNull()
    .references(() => entity.id),
  name: text().notNull(),
  role: text().notNull(),
  fromYear: integer().notNull(),
  toYear: integer(),
});

export const membership = pgTable(
  "membership",
  {
    id: serial().primaryKey(),
    personId: text()
      .notNull()
      .references(() => entity.id),
    teamId: text()
      .notNull()
      .references(() => entity.id),
    fromYear: integer().notNull(),
    toYear: integer(),
  },
  (t) => [index("membership_person_idx").on(t.personId)],
);

export const honour = pgTable("honour", {
  id: text().primaryKey(),
  sportId: text()
    .notNull()
    .references(() => sport.id),
  category: honourCategory().notNull(),
  tier: integer().notNull(),
  /** A region id from the content schema. The default only covers rows that predate the column, until sync runs. */
  region: text().notNull().default("world"),
  kind: honourKind().notNull().default("competition"),
  removedAt: timestamp({ withTimezone: true }),
});

export const honourNamePeriod = pgTable("honour_name_period", {
  id: serial().primaryKey(),
  honourId: text()
    .notNull()
    .references(() => honour.id),
  name: text().notNull(),
  fromYear: integer(),
  toYear: integer(),
});

export const honourLineage = pgTable(
  "honour_lineage",
  {
    fromHonourId: text()
      .notNull()
      .references(() => honour.id),
    toHonourId: text()
      .notNull()
      .references(() => honour.id),
    kind: lineageKind().notNull(),
    countsToward: boolean().notNull(),
  },
  (t) => [primaryKey({ columns: [t.fromHonourId, t.toHonourId] })],
);

export const edition = pgTable(
  "edition",
  {
    id: text().primaryKey(),
    honourId: text()
      .notNull()
      .references(() => honour.id),
    label: text().notNull(),
    year: integer().notNull(),
    startOn: date(),
    endOn: date(),
  },
  (t) => [index("edition_honour_idx").on(t.honourId)],
);

/** A curated highlights video for an edition. Rebuilt on every sync, since nothing refers to it. */
export const editionHighlight = pgTable(
  "edition_highlight",
  {
    editionId: text()
      .notNull()
      .references(() => edition.id),
    /** The 11-character YouTube ID only, so no URL is ever stored or embedded. */
    youtubeId: text().notNull(),
    title: text().notNull(),
    channel: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.editionId, t.youtubeId] })],
);

export const trophyDesign = pgTable("trophy_design", {
  id: text().primaryKey(),
  honourId: text()
    .notNull()
    .references(() => honour.id),
  name: text().notNull(),
  recipientKind: entityKind().notNull(),
  objectKind: objectKind().notNull(),
  placement: text().notNull(),
  validFrom: integer(),
  validTo: integer(),
  removedAt: timestamp({ withTimezone: true }),
});

export const win = pgTable(
  "win",
  {
    id: text().primaryKey(),
    editionId: text()
      .notNull()
      .references(() => edition.id),
    recipientEntityId: text()
      .notNull()
      .references(() => entity.id),
    representingTeamId: text().references(() => entity.id),
    result: text().notNull(),
    status: winStatus().notNull(),
    supersededByWinId: text(),
    note: text(),
    removedAt: timestamp({ withTimezone: true }),
  },
  (t) => [index("win_recipient_idx").on(t.recipientEntityId)],
);

export const winParticipant = pgTable(
  "win_participant",
  {
    winId: text()
      .notNull()
      .references(() => win.id),
    personId: text()
      .notNull()
      .references(() => entity.id),
    role: text().notNull(),
    medalStatus: text(),
  },
  (t) => [primaryKey({ columns: [t.winId, t.personId] }), index("win_participant_person_idx").on(t.personId)],
);

/** Append-only history. Sync adds new rows and never edits or deletes old ones. */
export const winStatusEvent = pgTable("win_status_event", {
  id: text().primaryKey(),
  winId: text()
    .notNull()
    .references(() => win.id),
  status: winStatus().notNull(),
  occurredOn: date().notNull(),
  reason: text().notNull(),
});

export const source = pgTable("source", {
  id: text().primaryKey(),
  publisher: text().notNull(),
  title: text().notNull(),
  url: text().notNull(),
  retrievedOn: date().notNull(),
  licence: text(),
});

export const factSource = pgTable(
  "fact_source",
  {
    factType: factType().notNull(),
    factId: text().notNull(),
    sourceId: text()
      .notNull()
      .references(() => source.id),
    role: sourceRole().notNull(),
    locator: text(),
    verifiedBy: text(),
    verifiedOn: date(),
  },
  (t) => [
    primaryKey({ columns: [t.factType, t.factId, t.sourceId, t.role] }),
    index("fact_source_fact_idx").on(t.factType, t.factId),
  ],
);

export const asset = pgTable("asset", {
  id: text().primaryKey(),
  storageKey: text().notNull(),
  lodStorageKey: text(),
  sha256: text().notNull(),
  triangles: integer(),
  lodTriangles: integer(),
  bytes: integer(),
  status: assetStatus().notNull().default("draft"),
});

export const assetRights = pgTable("asset_rights", {
  assetId: text()
    .primaryKey()
    .references(() => asset.id),
  origin: text().notNull(),
  tool: text(),
  plan: text(),
  termsSnapshot: text(),
  prompt: text(),
  licence: text(),
  attribution: text(),
  commercialOk: boolean().notNull().default(false),
  expiresOn: date(),
  reviewedBy: text(),
});

export const designAsset = pgTable(
  "design_asset",
  {
    designId: text()
      .notNull()
      .references(() => trophyDesign.id),
    assetId: text()
      .notNull()
      .references(() => asset.id),
    /** Lower wins, so a licensed model can outrank an inspired one. */
    priority: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.designId, t.assetId] })],
);

export const entityImage = pgTable(
  "entity_image",
  {
    entityId: text()
      .notNull()
      .references(() => entity.id),
    assetId: text()
      .notNull()
      .references(() => asset.id),
    role: text().notNull(),
    alt: text().notNull(),
    sourceUrl: text().notNull(),
    licenceUrl: text().notNull(),
    focus: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.entityId, t.assetId] })],
);

// ---------------------------------------------------------------------------------------------
// People who use the site. Content sync never touches these tables.
// The first four are the tables Better Auth expects, with its field names.

const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const user = pgTable("user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  // `image` here, the session's address and browser, and the account's tokens are Better Auth's
  // columns. The web app blanks them all, because the site doesn't use them.
  image: text(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable(
  "session",
  {
    id: text().primaryKey(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    token: text().notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text(),
    userAgent: text(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    password: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/** Each user's one Sporting Idol, always a player. Choosing another replaces the row. */
export const idolChoice = pgTable(
  "idol_choice",
  {
    userId: text()
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    entityId: text()
      .notNull()
      .references(() => entity.id),
    chosenAt: timestamp({ withTimezone: true }).notNull(),
  },
  (t) => [index("idol_choice_entity_idx").on(t.entityId)],
);

/** Every change of idol, so limits on how often someone can switch can be enforced later. */
export const idolChangeLog = pgTable(
  "idol_change_log",
  {
    id: serial().primaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Null when the user had no idol before. */
    fromEntityId: text().references(() => entity.id),
    /** Null when the user cleared their idol. */
    toEntityId: text().references(() => entity.id),
    changedAt: timestamp({ withTimezone: true }).notNull(),
  },
  (t) => [index("idol_change_log_user_idx").on(t.userId, t.changedAt)],
);

/** Champions a user follows, to hear about their new trophies. */
export const follow = pgTable(
  "follow",
  {
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    entityId: text()
      .notNull()
      .references(() => entity.id),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.entityId] }), index("follow_entity_idx").on(t.entityId)],
);

export const domainEventType = pgEnum("domain_event_type", ["win_added"]);

/**
 * Something that happened to the content, written by sync in the same transaction as the
 * change. One per win at most, so a win can never notify twice, even if it's removed and
 * added back.
 */
export const domainEvent = pgTable(
  "domain_event",
  {
    id: serial().primaryKey(),
    type: domainEventType().notNull(),
    winId: text()
      .notNull()
      .references(() => win.id),
    occurredAt: timestamp({ withTimezone: true }).notNull(),
    /** Set for back-filled history, which is recorded but notifies nobody. */
    suppressNotifications: boolean().notNull(),
    /** When followers were notified. Null until the fan-out has run. */
    fannedOutAt: timestamp({ withTimezone: true }),
  },
  (t) => [uniqueIndex("domain_event_type_win_idx").on(t.type, t.winId)],
);

/** One user's copy of an event: what the inbox and the digest show. */
export const notification = pgTable(
  "notification",
  {
    id: serial().primaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    eventId: integer()
      .notNull()
      .references(() => domainEvent.id),
    /** The followed champion that brought this to the user. */
    entityId: text()
      .notNull()
      .references(() => entity.id),
    createdAt: createdAt(),
    readAt: timestamp({ withTimezone: true }),
    /** When it went out in a daily digest. Null if it hasn't, or never will. */
    digestedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    uniqueIndex("notification_user_event_idx").on(t.userId, t.eventId),
    index("notification_user_created_idx").on(t.userId, t.createdAt),
  ],
);

export const notificationPref = pgTable("notification_pref", {
  userId: text()
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  /** Opt-in: nobody is emailed until they ask. */
  dailyDigest: boolean().notNull().default(false),
  lastDigestAt: timestamp({ withTimezone: true }),
  updatedAt: updatedAt(),
});

/** Tries counted by the rate limiter. Keys are hashes, so no address or user is named here. */
export const rateLimit = pgTable("rate_limit", {
  key: text().primaryKey(),
  count: integer().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
});

/** The days each signed-in user visited, only to count active users. */
export const activeDay = pgTable(
  "active_day",
  {
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] }), index("active_day_day_idx").on(t.day)],
);

/** Account counts the maintainer has already been emailed about, so each is sent once. */
export const accountMilestone = pgTable("account_milestone", {
  threshold: integer().primaryKey(),
  sentAt: timestamp({ withTimezone: true }).notNull(),
});
