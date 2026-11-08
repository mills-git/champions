import { notFound } from "next/navigation";
import { buildLayout } from "@champions/cabinet-layout";
import { getCabinet } from "@champions/db";
import { getDb } from "@/lib/db";
import { CabinetLoader } from "./CabinetLoader";

export async function CabinetPage({ id, kind }: { id: string; kind: "person" | "team" }) {
  const cabinet = await getCabinet(getDb(), id, kind);
  if (!cabinet) notFound();

  const profileHref = `/${kind === "person" ? "players" : "teams"}/${id}`;
  return (
    <>
      <CabinetLoader layout={buildLayout(cabinet.exhibits)} title={cabinet.displayName} backHref={profileHref} />
      <noscript>
        <p style={{ padding: 24 }}>
          The cabinet needs JavaScript. <a href={profileHref}>See the honours as a list</a>.
        </p>
      </noscript>
    </>
  );
}
