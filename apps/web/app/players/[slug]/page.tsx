import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCabinet, getEntityProfile } from "@champions/db";
import { Profile } from "@/components/Profile";
import { TeamList, type TeamSpell } from "@/components/TeamList";
import { getDb } from "@/lib/db";
import { SITE_NAME } from "@/lib/site";
import { profileDescription } from "@/lib/sharing";

export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ slug: string }> };

function ageOn(today: Date, bornOn: string) {
  const born = new Date(bornOn);
  const hadBirthday =
    today.getMonth() > born.getMonth() || (today.getMonth() === born.getMonth() && today.getDate() >= born.getDate());
  return today.getFullYear() - born.getFullYear() - (hadBirthday ? 0 : 1);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const profile = await getEntityProfile(getDb(), slug, "person");
  if (!profile) return { title: SITE_NAME };
  return { title: `${profile.displayName} | ${SITE_NAME}`, description: profileDescription(profile) };
}

export default async function PlayerPage({ params }: Params) {
  const { slug } = await params;
  const [profile, cabinet] = await Promise.all([
    getEntityProfile(getDb(), slug, "person"),
    getCabinet(getDb(), slug, "person"),
  ]);
  if (!profile || profile.kind !== "person") notFound();

  const { person, memberships } = profile;
  // One entry per team, in order of first joining, so return spells sit together.
  const spells = new Map<string, TeamSpell>();
  for (const m of memberships) {
    const years = m.fromYear === m.toYear ? `${m.fromYear}` : `${m.fromYear}–${m.toYear ?? "present"}`;
    const spell = spells.get(m.teamId) ?? { teamId: m.teamId, name: m.team, linkable: m.linkable, years: [] };
    spell.years.push(years);
    spells.set(m.teamId, spell);
  }

  return (
    <Profile
      entityId={slug}
      kind="person"
      name={profile.displayName}
      sport={profile.sportName}
      country={profile.country}
      canBeIdol
      portrait={profile.portrait}
      summary={profile.summary}
      total={profile.total}
      honours={profile.honours}
      sources={profile.sources}
      cabinetHref={`/players/${slug}/cabinet`}
      exhibits={cabinet?.exhibits ?? []}
      facts={[
        { label: "Age", value: person.diedOn ? "Deceased" : ageOn(new Date(), person.bornOn) },
        { label: "Nationality", value: person.nationality },
        ...(person.position ? [{ label: "Position", value: person.position }] : []),
        ...(spells.size > 0 ? [{ label: "Teams", value: <TeamList spells={[...spells.values()]} />, wide: true }] : []),
      ]}
    />
  );
}
