import Link from "next/link";
import type { HonourEdition, HonourGroup } from "@champions/db";
import styles from "./Profile.module.css";

export const TIER_TITLES: Record<number, string> = {
  1: "Major honours",
  2: "Other honours",
  3: "Minor honours",
};

export function tiersOf(honours: HonourGroup[]) {
  return [...new Set(honours.map((group) => group.tier))].sort();
}

export function displayLabel(label: string) {
  return label.replace("-", "–");
}

function Edition({ edition, honourName }: { edition: HonourEdition; honourName: string }) {
  const detail = [
    edition.result !== "winner" ? edition.result.charAt(0).toUpperCase() + edition.result.slice(1) : null,
    edition.nameAtTime !== honourName ? edition.nameAtTime : null,
    edition.through,
    edition.note,
  ].filter(Boolean);
  return (
    <li className={edition.counted ? undefined : styles.uncounted}>
      <Link
        className={styles.editionLabel}
        href={`/honours/${encodeURIComponent(edition.honourId)}/${encodeURIComponent(edition.label)}`}
      >
        {displayLabel(edition.label)}
      </Link>
      {edition.status !== "valid" && <span className={styles.status}> {edition.status}</span>}
      {detail.length > 0 && <span className={styles.editionDetail}> {detail.join(" · ")}</span>}
    </li>
  );
}

function HonourRow({ group }: { group: HonourGroup }) {
  return (
    <details className={styles.honour}>
      <summary>
        <span className={styles.count}>{group.count}</span>
        <span className={styles.honourName}>{group.name}</span>
      </summary>
      <ul className={styles.editions}>
        {group.editions.map((edition) => (
          <Edition key={edition.winId} edition={edition} honourName={group.name} />
        ))}
      </ul>
    </details>
  );
}

export function Honours({ honours }: { honours: HonourGroup[] }) {
  return (
    <>
      {tiersOf(honours).map((tier) => (
        <section key={tier} id={`honours-tier-${tier}`} className={styles.tier}>
          <h2>{TIER_TITLES[tier]}</h2>
          {honours
            .filter((group) => group.tier === tier)
            .map((group) => (
              <HonourRow key={group.honourId} group={group} />
            ))}
        </section>
      ))}
    </>
  );
}
