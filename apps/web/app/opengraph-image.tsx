import { CARD_SIZE, shareCard } from "@/lib/share-card";

export const alt = "Champions: the most decorated names in sport";
export const size = CARD_SIZE;
export const contentType = "image/png";

/** The card for every page without one of its own. */
export default function Image() {
  return shareCard({
    eyebrow: "The most decorated names in sport",
    title: "Trophy cabinets",
    headline: "Step inside and walk around",
    details: [],
  });
}
