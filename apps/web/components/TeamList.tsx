import Link from "next/link";
import styles from "./Profile.module.css";

export type TeamSpell = { teamId: string; name: string; linkable: boolean; years: string[] };

export function TeamList({ spells }: { spells: TeamSpell[] }) {
  return (
    <ul className={styles.teamList}>
      {spells.map(({ teamId, name, linkable, years }) => (
        <li key={teamId}>
          <span className={styles.teamItem}>
            {linkable ? (
              <Link href={`/teams/${teamId}`}>{name}</Link>
            ) : (
              <span className={styles.teamName}>{name}</span>
            )}
            <span className={styles.teamYears}>{years.join(", ")}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
