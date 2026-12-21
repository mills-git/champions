import Link from "next/link";
import type { getEditionPage } from "@champions/db";
import styles from "./TrophyCard.module.css";

type Trophy = NonNullable<NonNullable<Awaited<ReturnType<typeof getEditionPage>>>["trophy"]>;

/** Medals, rings and jackets are called what they are; everything else is a trophy. */
function nounFor(objectKind: string) {
  return ["medal", "ring", "jacket"].includes(objectKind) ? objectKind : "trophy";
}

export function TrophyCard({ trophy, honourName }: { trophy: Trophy; honourName: string }) {
  return (
    <figure className={styles.card}>
      {/* A still of the cabinet's own model, so the page never has to load three.js. */}
      <img className={styles.image} src={trophy.image} alt={trophy.name} width={480} height={560} />
      <figcaption className={styles.caption}>
        <span>
          {honourName} {nounFor(trophy.objectKind)}
        </span>
        {trophy.cabinets.map((cabinet) => (
          <Link
            key={cabinet.id}
            className={styles.link}
            href={`/${cabinet.kind === "person" ? "players" : "teams"}/${cabinet.id}/cabinet`}
          >
            Open {cabinet.name}’s cabinet <span aria-hidden>→</span>
          </Link>
        ))}
      </figcaption>
    </figure>
  );
}
