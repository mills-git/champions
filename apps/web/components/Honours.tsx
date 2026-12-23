import Link from "next/link";
import { describeLabels, type ExhibitInput } from "@champions/cabinet-layout";
import type { HonourEdition, HonourGroup } from "@champions/db";
import { TrophyStill } from "./TrophyStill";
import styles from "./Honours.module.css";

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

/** The years that count, oldest first. Editions arrive newest first. */
function yearsWon(group: HonourGroup) {
  return describeLabels(
    group.editions
      .filter((edition) => edition.counted)
      .map((edition) => edition.label)
      .reverse(),
  );
}

function HonourCard({ group, exhibit }: { group: HonourGroup; exhibit: ExhibitInput | undefined }) {
  return (
    <li className={styles.card}>
      <div className={styles.picture}>
        <TrophyStill exhibit={exhibit} />
      </div>
      <h3 className={styles.name}>
        <Link href={`/competitions/${encodeURIComponent(group.honourId)}`}>{group.name}</Link>
      </h3>
      <p className={styles.count}>
        <strong>{group.count}</strong> {group.count === 1 ? "title" : "titles"}
      </p>
      <p className={styles.years}>{yearsWon(group)}</p>
      <details className={styles.all}>
        <summary>
          All years<span className={styles.hidden}> of {group.name}</span>
        </summary>
        <ul>
          {group.editions.map((edition) => (
            <Edition key={edition.winId} edition={edition} honourName={group.name} />
          ))}
        </ul>
      </details>
    </li>
  );
}

export function Honours({ honours, exhibits }: { honours: HonourGroup[]; exhibits: ExhibitInput[] }) {
  return (
    <>
      {tiersOf(honours).map((tier) => (
        <section key={tier} id={`honours-tier-${tier}`} className={styles.tier}>
          <h2>{TIER_TITLES[tier]}</h2>
          <ul className={styles.grid}>
            {honours
              .filter((group) => group.tier === tier)
              .map((group) => (
                // A redesigned trophy has several stands: the last is the one presented most recently.
                <HonourCard
                  key={group.honourId}
                  group={group}
                  exhibit={exhibits.filter((exhibit) => exhibit.honourName === group.name).at(-1)}
                />
              ))}
          </ul>
        </section>
      ))}
    </>
  );
}
