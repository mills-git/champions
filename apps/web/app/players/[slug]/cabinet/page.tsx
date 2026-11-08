import type { Metadata } from "next";
import { CabinetPage } from "@/components/CabinetPage";
import { SITE_NAME } from "@/lib/site";

export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ slug: string }> };

export const metadata: Metadata = { title: `Trophy cabinet | ${SITE_NAME}` };

export default async function PlayerCabinetPage({ params }: Params) {
  const { slug } = await params;
  return <CabinetPage id={slug} kind="person" />;
}
