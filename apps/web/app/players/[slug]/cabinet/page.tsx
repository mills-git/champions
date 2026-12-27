import type { Metadata } from "next";
import { CabinetPage } from "@/components/CabinetPage";
import { cabinetMetadata } from "@/lib/cabinet-metadata";

export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  return cabinetMetadata((await params).slug, "person");
}

export default async function PlayerCabinetPage({ params }: Params) {
  const { slug } = await params;
  return <CabinetPage id={slug} kind="person" />;
}
