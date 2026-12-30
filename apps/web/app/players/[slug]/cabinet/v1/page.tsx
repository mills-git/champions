import type { Metadata } from "next";
import { CabinetPage } from "@/components/CabinetPage";
import { cabinetMetadata } from "@/lib/cabinet-metadata";

export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ slug: string }> };

/** The cabinet's first look, kept for comparison, so search engines should only know about the current one. */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  return { ...(await cabinetMetadata((await params).slug, "person")), robots: { index: false, follow: false } };
}

export default async function PlayerCabinetV1Page({ params }: Params) {
  const { slug } = await params;
  return <CabinetPage id={slug} kind="person" version="v1" />;
}
