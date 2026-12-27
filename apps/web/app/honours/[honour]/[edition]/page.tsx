import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEditionPage } from "@champions/db";
import { EditionPage } from "@/components/EditionPage";
import { displayLabel } from "@/components/Honours";
import { getDb } from "@/lib/db";
import { SITE_NAME } from "@/lib/site";

export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ honour: string; edition: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { honour, edition } = await params;
  const page = await getEditionPage(getDb(), honour, decodeURIComponent(edition));
  if (!page) return { title: SITE_NAME };
  const name = `${page.honourName} ${displayLabel(page.label)}`;
  return { title: `${name} | ${SITE_NAME}`, description: `${name}: who won it, with sources.` };
}

export default async function EditionRoute({ params }: Params) {
  const { honour, edition } = await params;
  const page = await getEditionPage(getDb(), honour, decodeURIComponent(edition));
  if (!page) notFound();
  return <EditionPage edition={page} />;
}
