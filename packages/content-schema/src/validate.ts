import { flagCode } from "./countries";
import { countsTowardTotal, resolveHonourFamily } from "./honours";
import type { Content, Win } from "./load";
import type { Design, Honour, Total } from "./schema";

export type Issue = { severity: "error" | "warning"; where: string; message: string };

function duplicates(ids: string[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) repeated.add(id);
    seen.add(id);
  }
  return [...repeated];
}

/** The design a recipient receives for a given year. Redesigns are separate dated rows. */
export function designFor(honour: Honour, recipientKind: Design["recipientKind"], year: number): Design | undefined {
  return honour.designs.find(
    (design) =>
      design.recipientKind === recipientKind &&
      (design.validFrom === undefined || design.validFrom <= year) &&
      (design.validTo === undefined || year <= design.validTo),
  );
}

/** The honours a total names; none means it covers every honour. */
const honoursOf = (total: Total): string[] => (total.honour === undefined ? [] : [total.honour].flat());

/** The titles a total covers. Its honours include older ones that count toward them, as profiles do. */
function titlesFor(total: Total, content: Content): Win[] {
  const lineage = content.honours.flatMap((h) => h.lineage.map((l) => ({ from: h.id, ...l })));
  const named = honoursOf(total);
  return content.wins.filter((win) => {
    const received = win.recipient === total.who;
    const played = win.participants.some((p) => p.person === total.who);
    const theirs = { all: received || played, direct: received, "played-in": played }[total.counting];
    const honoured =
      named.length === 0 || named.includes(win.honour) || named.includes(resolveHonourFamily(win.honour, lineage));
    return theirs && honoured && win.result === "winner" && countsTowardTotal(win);
  });
}

export function validateContent(content: Content): Issue[] {
  const issues: Issue[] = [];
  const error = (where: string, message: string) => issues.push({ severity: "error", where, message });
  const warn = (where: string, message: string) => issues.push({ severity: "warning", where, message });

  const sports = new Set(content.sports.map((s) => s.id));
  const sources = new Set(content.sources.map((s) => s.id));
  const people = new Map(content.people.map((p) => [p.id, p]));
  const teams = new Map(content.teams.map((t) => [t.id, t]));
  const honours = new Map(content.honours.map((h) => [h.id, h]));
  const wins = new Set(content.wins.map((w) => w.id));

  const entityIds = [...people.keys(), ...teams.keys()];
  for (const [label, ids] of [
    ["sport", content.sports.map((s) => s.id)],
    ["source", content.sources.map((s) => s.id)],
    ["honour", content.honours.map((h) => h.id)],
    ["person", content.people.map((p) => p.id)],
    ["team", content.teams.map((t) => t.id)],
    ["entity", entityIds],
    ["design", content.honours.flatMap((h) => h.designs.map((d) => d.id))],
  ] as const) {
    for (const id of duplicates([...ids])) error(id, `duplicate ${label} id`);
  }

  for (const id of duplicates(content.wins.map((w) => w.id))) error(id, "win listed twice");

  const checkSources = (where: string, refs: { source: string }[]) => {
    for (const ref of refs) {
      if (!sources.has(ref.source)) error(where, `unknown source "${ref.source}"`);
    }
  };

  /** Every champion's card shows a flag, so a featured entity needs a country that has one. */
  const checkFlag = (entity: { id: string; featured: boolean }, field: string, country: string | undefined) => {
    if (entity.featured && !country) error(entity.id, `featured, so it needs "${field}" for its flag`);
    else if (entity.featured && country && !flagCode(country)) error(entity.id, `no flag for "${country}"`);
  };

  for (const sport of content.sports) {
    if (sport.parent && !sports.has(sport.parent)) error(sport.id, `unknown parent "${sport.parent}"`);
  }

  for (const honour of content.honours) {
    if (!sports.has(honour.sport)) error(honour.id, `unknown sport "${honour.sport}"`);
    for (const link of honour.lineage) {
      if (!honours.has(link.to)) error(honour.id, `lineage points to unknown honour "${link.to}"`);
    }
    if (honour.kind === "award" && honour.category !== "individual") error(honour.id, "an award must be individual");
    if (honour.designs.length === 0) warn(honour.id, "has no trophy design");
  }

  for (const person of content.people) {
    if (!sports.has(person.sport)) error(person.id, `unknown sport "${person.sport}"`);
    checkSources(person.id, person.sources);
    checkFlag(person, "represents", person.represents);
    for (const membership of person.memberships) {
      if (!teams.has(membership.team)) error(person.id, `unknown team "${membership.team}"`);
    }
    if (person.featured && person.sources.length === 0) error(person.id, "featured, so it needs a source");
  }

  for (const team of content.teams) {
    if (!sports.has(team.sport)) error(team.id, `unknown sport "${team.sport}"`);
    checkSources(team.id, team.sources);
    checkFlag(team, "country", team.country);
    if (team.foundedOn && team.foundedYear) error(team.id, "give foundedOn or foundedYear, not both");
    if (team.featured && team.sources.length === 0) error(team.id, "featured, so it needs a source");
  }

  const designs = new Set(content.honours.flatMap((h) => h.designs.map((d) => d.id)));
  for (const id of duplicates(content.assets.map((a) => a.id))) error(id, "duplicate asset id");
  for (const asset of content.assets) {
    if (!designs.has(asset.design)) error(asset.id, `unknown trophy design "${asset.design}"`);
    if (asset.rights.origin === "generated" && !asset.rights.termsSnapshot) {
      error(asset.id, "a generated asset needs the terms it was made under");
    }
  }

  for (const id of duplicates(content.portraits.map((p) => p.person))) error(id, "has two portraits");
  for (const portrait of content.portraits) {
    if (!people.has(portrait.person)) error(portrait.person, "portrait of an unknown person");
  }

  const editionsWon = new Map<string, Win[]>();
  for (const win of content.wins) editionsWon.set(win.editionId, [...(editionsWon.get(win.editionId) ?? []), win]);
  for (const id of duplicates(content.editionDates.map((d) => d.editionId))) error(id, "edition dated twice");
  for (const dated of content.editionDates) {
    checkSources(dated.editionId, dated.sources);
    if (!honours.has(dated.honour)) {
      error(dated.editionId, `unknown honour "${dated.honour}"`);
      continue;
    }
    const won = editionsWon.get(dated.editionId);
    if (!won) {
      error(dated.editionId, "dated, but no win is in this edition (check the label)");
      continue;
    }
    // A season or an NFL year can end early the next calendar year, but never further off.
    const year = Number(dated.endOn.slice(0, 4));
    if (Math.abs(year - won[0]!.year) > 1)
      error(dated.editionId, `date ${dated.endOn} is far from the edition's year ${won[0]!.year}`);
    for (const win of won) {
      if (win.endOn && win.endOn !== dated.endOn)
        error(win.id, `endOn ${win.endOn} disagrees with the editions file's ${dated.endOn}`);
    }
  }

  for (const id of duplicates(content.highlights.map((h) => `${h.editionId}:${h.youtubeId}`))) {
    warn(id, "highlights video listed twice");
  }
  for (const video of content.highlights) {
    if (!editionsWon.has(video.editionId)) {
      error(video.editionId, `highlights video ${video.youtubeId} is for an edition no win is in (check the label)`);
    }
  }

  for (const win of content.wins) {
    const honour = honours.get(win.honour);
    if (!honour) {
      error(win.id, `unknown honour "${win.honour}"`);
      continue;
    }

    /** A mistyped year would otherwise pass. A season under way ends no later than next year. */
    if (win.year > new Date().getFullYear() + 1) error(win.id, `${win.year} is in the future`);

    const recipientKind = people.has(win.recipient) ? "person" : teams.has(win.recipient) ? "team" : undefined;
    if (!recipientKind) {
      error(win.id, `unknown recipient "${win.recipient}"`);
      continue;
    }

    if (honour.category === "team" && recipientKind === "person") {
      // Sports like tennis and golf award their main titles to individuals.
      const individualSport = honour.designs.some((d) => d.recipientKind === "person");
      if (!individualSport) error(win.id, "team honour awarded directly to a person");
    }
    if (honour.category === "individual" && recipientKind === "team") {
      error(win.id, "individual honour awarded to a team");
    }

    if (!designFor(honour, recipientKind, win.year)) {
      warn(win.id, `no ${recipientKind} design covers ${win.year}`);
    }

    if (win.representing && !teams.has(win.representing)) {
      error(win.id, `representing unknown team "${win.representing}"`);
    }
    if (win.supersededBy && !wins.has(win.supersededBy)) {
      error(win.id, `superseded by unknown win "${win.supersededBy}"`);
    }
    if (win.status === "vacated" && win.statusEvents.length === 0) {
      error(win.id, "a vacated win needs a status event explaining it");
    }

    for (const participant of win.participants) {
      const person = people.get(participant.person);
      if (!person) {
        error(win.id, `unknown participant "${participant.person}"`);
        continue;
      }
      if (recipientKind === "team") {
        const atClub = person.memberships.some(
          (m) => m.team === win.recipient && m.fromYear <= win.year && (m.toYear === undefined || win.year <= m.toYear),
        );
        if (!atClub) warn(win.id, `${person.id} has no membership of ${win.recipient} in ${win.year}`);
      }
    }

    checkSources(win.id, win.sources);
    if (win.sources.length === 0) error(win.id, "has no source");
  }

  const totalId = (t: Total) =>
    [t.who, honoursOf(t).sort().join("+"), t.counting === "all" ? undefined : t.counting].filter(Boolean).join(":");
  for (const id of duplicates(content.totals.map(totalId))) error(id, "total stated twice");
  for (const total of content.totals) {
    const where = `${totalId(total)} total`;
    checkSources(where, [total]);
    if (!people.has(total.who) && !teams.has(total.who)) error(where, `unknown person or team "${total.who}"`);
    else {
      const unknown = honoursOf(total).filter((id) => !honours.has(id));
      for (const id of unknown) error(where, `unknown honour "${id}"`);
      if (unknown.length > 0) continue;
      const found = titlesFor(total, content).length;
      if (found !== total.count) {
        error(where, `expected ${total.count}, found ${found}; update the total or check the win`);
      }
    }
  }

  const cited = new Set(
    [...content.people, ...content.teams, ...content.wins, ...content.editionDates]
      .flatMap((fact) => fact.sources.map((ref) => ref.source))
      .concat(content.totals.map((total) => total.source)),
  );
  for (const source of content.sources) {
    if (!cited.has(source.id)) warn(source.id, "source that nothing cites");
  }

  return issues;
}
