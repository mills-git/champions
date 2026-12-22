import Link from "next/link";
import { buildLayout, trophyStillKey } from "@champions/cabinet-layout";
import { getCabinet } from "@champions/db";
import { getDb } from "@/lib/db";
import { CabinetPeekLoader } from "./CabinetPeekLoader";
import styles from "./CabinetPreview.module.css";

const SHOWN = 4;

/** A glimpse of the cabinet from a profile: the stands you meet first, each linking to that spot in the viewer. */
export async function CabinetPreview({ id, kind }: { id: string; kind: "person" | "team" }) {
  const cabinet = await getCabinet(getDb(), id, kind);
  if (!cabinet || cabinet.exhibits.length === 0) return null;

  // The layout's order is the order of the stands, so the preview matches the room.
  const { exhibits } = buildLayout(cabinet.exhibits);
  const shown = exhibits.filter((exhibit) => exhibit.model).slice(0, SHOWN);
  const more = exhibits.length - shown.length;
  const cabinetHref = `/${kind === "person" ? "players" : "teams"}/${id}/cabinet`;

  return (
    <section id="cabinet" className={styles.preview} aria-labelledby="cabinet-title">
      <h2 id="cabinet-title">Trophy cabinet</h2>
      <div className={styles.stage}>
        <CabinetPeekLoader exhibits={cabinet.exhibits} title={cabinet.displayName} cabinetHref={cabinetHref}>
          <ul className={styles.shelf}>
            {shown.map((exhibit) => (
              <li key={exhibit.designId}>
                <Link href={`${cabinetHref}?trophy=${encodeURIComponent(exhibit.designId)}`}>
                  <img src={trophyStillKey(exhibit.model!.lod0.url)} alt="" width={480} height={560} loading="lazy" />
                  <span className={styles.name}>{exhibit.honourName}</span>
                  <span className={styles.count}>
                    {exhibit.count} {exhibit.count === 1 ? "title" : "titles"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {more > 0 && (
            <p className={styles.more}>
              and {more} more {more === 1 ? "trophy" : "trophies"} inside
            </p>
          )}
        </CabinetPeekLoader>
      </div>
    </section>
  );
}
