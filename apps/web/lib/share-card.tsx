import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { getEntityProfile } from "@champions/db";
import { getDb } from "./db";
import { SITE_NAME } from "./site";
import { profileCardText } from "./sharing";

export const CARD_SIZE = { width: 1200, height: 630 };

type Card = { eyebrow: string; title: string; headline: string; details: string[] };

/** Text only: a portrait's licence would need its credit on the picture itself. */
export function shareCard({ eyebrow, title, headline, details }: Card) {
  // The image renderer can't read CSS variables, so these repeat the ones in `app/globals.css`.
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: "linear-gradient(135deg, #122247, #050b1c 70%)",
        color: "#f3efe3",
        borderBottom: "16px solid #e8b84a",
      }}
    >
      <div style={{ display: "flex", fontSize: 34, color: "#b4b9c9" }}>{eyebrow}</div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: title.length > 18 ? 84 : 112, lineHeight: 1.1 }}>{title}</div>
        <div style={{ display: "flex", fontSize: 56, color: "#e8b84a", marginTop: 16 }}>{headline}</div>
        {details.map((detail) => (
          <div key={detail} style={{ display: "flex", fontSize: 34, color: "#f5dfa8", marginTop: 8 }}>
            {detail}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", fontSize: 40, color: "#e8b84a" }}>{SITE_NAME}</div>
    </div>,
    CARD_SIZE,
  );
}

export async function profileShareCard(slug: string, kind: "person" | "team") {
  const profile = await getEntityProfile(getDb(), slug, kind);
  if (!profile) notFound();
  return shareCard(profileCardText(profile));
}
