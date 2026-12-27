import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getCompetition } from "@champions/db";
import { CompetitionPage } from "@/components/CompetitionPage";
import { getDb } from "@/lib/db";
import { SITE_NAME } from "@/lib/site";

export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ honour: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const competition = await getCompetition(getDb(), (await params).honour);
  if (!competition || !("name" in competition)) return { title: SITE_NAME };
  return {
    title: `${competition.name} | ${SITE_NAME}`,
    description: `${competition.name}: the recorded editions and who won them.`,
  };
}

export default async function CompetitionRoute({ params }: Params) {
  const competition = await getCompetition(getDb(), (await params).honour);
  if (!competition) notFound();
  if ("redirectTo" in competition) permanentRedirect(`/competitions/${competition.redirectTo}`);
  return <CompetitionPage competition={competition} />;
}
