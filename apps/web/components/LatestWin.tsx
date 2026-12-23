import Link from "next/link";
import type { ExhibitInput } from "@champions/cabinet-layout";
import type { LatestWin as Win } from "@champions/db";
import { formatDate } from "@/lib/format-date";
import { TrophyStill } from "./TrophyStill";
import styles from "./LatestWin.module.css";

export function LatestWin({ win, exhibit }: { win: Win; exhibit: ExhibitInput | undefined }) {
  const { edition, sameDay } = win;
  const detail = [
    edition.through ? `with ${edition.through}` : null,
    edition.status !== "valid" ? edition.status : null,
    edition.note,
  ].filter(Boolean);
  return (
    <section className={styles.latest} aria-labelledby="latest-honour">
      <div className={styles.picture}>
        <TrophyStill exhibit={exhibit} />
      </div>
      <div>
        <h2 id="latest-honour">Latest honour</h2>
        <Link href={`/honours/${encodeURIComponent(edition.honourId)}/${encodeURIComponent(edition.label)}`}>
          {edition.nameAtTime}
        </Link>
        <p>
          <time dateTime={edition.endOn}>{formatDate(edition.endOn)}</time>
        </p>
        {detail.length > 0 && <p>{detail.join(" · ")}</p>}
        {sameDay > 0 && (
          <p>
            and {sameDay} more {sameDay === 1 ? "honour" : "honours"} that day
          </p>
        )}
      </div>
    </section>
  );
}
