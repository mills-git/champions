import { notFound } from "next/navigation";
import { buildLayout, HALL_WIDTH } from "@champions/cabinet-layout";
import { getCabinet, getCabinetWins } from "@champions/db";
import { getDb } from "@/lib/db";
import { CabinetLoader, type CabinetVersion } from "./CabinetLoader";

type Props = { id: string; kind: "person" | "team"; version?: CabinetVersion };

export async function CabinetPage({ id, kind, version = "v2" }: Props) {
  const [cabinet, wins] = await Promise.all([getCabinet(getDb(), id, kind), getCabinetWins(getDb(), id, kind)]);
  if (!cabinet) notFound();

  const profileHref = `/${kind === "person" ? "players" : "teams"}/${id}`;
  return (
    <>
      <CabinetLoader
        layout={version === "v2" ? buildLayout(cabinet.exhibits, HALL_WIDTH) : buildLayout(cabinet.exhibits)}
        title={cabinet.displayName}
        backHref={profileHref}
        wins={wins}
        version={version}
      />
      <noscript>
        <p style={{ padding: 24 }}>
          The cabinet needs JavaScript. <a href={profileHref}>See the honours as a list</a>.
        </p>
      </noscript>
    </>
  );
}
