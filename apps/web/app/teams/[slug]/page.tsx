import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCabinet, getEntityProfile } from "@champions/db";
import { Profile } from "@/components/Profile";
import { getDb } from "@/lib/db";
import { SITE_NAME } from "@/lib/site";
import { profileDescription } from "@/lib/sharing";

export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const profile = await getEntityProfile(getDb(), slug, "team");
  if (!profile) return { title: SITE_NAME };
  return { title: `${profile.displayName} | ${SITE_NAME}`, description: profileDescription(profile) };
}

export default async function TeamPage({ params }: Params) {
  const { slug } = await params;
  const [profile, cabinet] = await Promise.all([
    getEntityProfile(getDb(), slug, "team"),
    getCabinet(getDb(), slug, "team"),
  ]);
  if (!profile || profile.kind !== "team") notFound();

  const { team, managers } = profile;
  const current = managers.find((manager) => manager.toYear === null);
  const founded = team.foundedOn ? new Date(team.foundedOn).getUTCFullYear() : team.foundedYear;

  return (
    <Profile
      entityId={slug}
      kind="team"
      name={profile.displayName}
      sport={profile.sportName}
      country={profile.country}
      summary={profile.summary}
      total={profile.total}
      honours={profile.honours}
      sources={profile.sources}
      cabinetHref={`/teams/${slug}/cabinet`}
      exhibits={cabinet?.exhibits ?? []}
      facts={[
        ...(founded ? [{ label: "Founded", value: founded }] : []),
        ...(team.city ? [{ label: "City", value: `${team.city}${team.country ? `, ${team.country}` : ""}` }] : []),
        ...(current ? [{ label: current.role, value: current.name }] : []),
      ]}
    />
  );
}
