import { CARD_SIZE, profileShareCard } from "@/lib/share-card";

export const alt = "A player's name, sport and honours";
export const size = CARD_SIZE;
export const contentType = "image/png";
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

/** Also used by the cabinet page below this one. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  return profileShareCard((await params).slug, "person");
}
