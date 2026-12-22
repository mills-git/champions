import Link from "next/link";
import type { ReactNode } from "react";
import type { ChampionSummary, HonourGroup, Portrait } from "@champions/db";
import { googleConfigured } from "@/lib/auth";
import { CountryFlag } from "./CountryFlag";
import { Honours, TIER_TITLES, tiersOf } from "./Honours";
import { ProfileActions } from "./ProfileActions";
import { ProfileJumpTo, ProfileToc, type TocEntry } from "./ProfileToc";
import { SiteHeader } from "./SiteHeader";
import styles from "./Profile.module.css";

type Props = {
  entityId: string;
  name: string;
  sport: string;
  country: ChampionSummary["country"];
  /** Players get a full-width band behind their name; teams keep it in the column. */
  hero?: boolean;
  /** Fills the hero band behind the name. */
  portrait?: Portrait | null;
  canBeIdol?: boolean;
  summary: string | null;
  facts: { label: string; value: ReactNode; wide?: boolean }[];
  total: number;
  honours: HonourGroup[];
  sources: { publisher: string; title: string; url: string }[];
  cabinetHref: string;
  /** A look into the cabinet, shown only when there are honours to put in it. */
  preview: ReactNode;
};

/** The licence asks for the author, the licence and a note of any change, with links. */
function PhotoCredit({ portrait }: { portrait: Portrait }) {
  return (
    <p className={styles.credit}>
      Photo: <a href={portrait.sourceUrl}>{portrait.author}</a>, <a href={portrait.licenceUrl}>{portrait.licence}</a>,
      via Wikimedia Commons (cropped and resized)
    </p>
  );
}

export function Profile(props: Props) {
  const { entityId, name, sport, country, hero, portrait, canBeIdol = false, summary } = props;
  const { facts, total, honours, sources, cabinetHref, preview } = props;
  const sections: TocEntry[] = [
    ...(total > 0 ? [{ id: "cabinet", label: "Cabinet" }] : []),
    ...(facts.length > 0 ? [{ id: "facts", label: "Facts" }] : []),
    ...tiersOf(honours).map((tier) => ({ id: `honours-tier-${tier}`, label: TIER_TITLES[tier] ?? "Honours" })),
    ...(sources.length > 0 ? [{ id: "sources", label: "Sources" }] : []),
  ];
  const showToc = sections.length >= 3;
  // "#top" has no target element on purpose: browsers scroll to the very top of the page, site header included.
  const toc: TocEntry[] = [{ id: "top", label: "Top" }, ...sections];
  const title = (
    <>
      <p className={styles.sport}>{sport}</p>
      <div className={styles.title}>
        <h1>{name}</h1>
        {country && <CountryFlag country={country} />}
      </div>
    </>
  );
  const count = (
    <div className={styles.total}>
      <strong>{total}</strong>
      <span>honours</span>
    </div>
  );
  const intro = summary && <p className={styles.summary}>{summary}</p>;
  const actions = (
    <>
      {total > 0 && (
        <Link className={styles.cabinet} href={cabinetHref}>
          Walk the trophy cabinet
        </Link>
      )}
      <ProfileActions entityId={entityId} name={name} canBeIdol={canBeIdol} googleConfigured={googleConfigured} />
    </>
  );
  return (
    <>
      <SiteHeader />
      <main className={styles.layout}>
        {hero && (
          <div className={portrait ? `${styles.hero} ${styles.photo}` : styles.hero}>
            {portrait && (
              <img src={`/${portrait.file}`} alt={portrait.alt} style={{ objectPosition: portrait.focus }} />
            )}
            <header className={styles.heroInner}>
              {title}
              {count}
            </header>
            {portrait && <PhotoCredit portrait={portrait} />}
          </div>
        )}
        <div className={styles.page}>
          {hero ? (
            <div className={styles.header}>
              {intro}
              {actions}
            </div>
          ) : (
            <header className={styles.header}>
              {title}
              {intro}
              {count}
              {actions}
            </header>
          )}
          {showToc && <ProfileJumpTo entries={toc} />}
          {total > 0 && preview}
          <dl id="facts" className={styles.facts}>
            {facts.map((fact) => (
              <div key={fact.label} className={fact.wide ? styles.wide : undefined}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
          <Honours honours={honours} />
          <footer id="sources" className={styles.sources}>
            <h2>Sources</h2>
            <ul>
              {sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url} rel="noreferrer">
                    {source.publisher}: {source.title}
                  </a>
                </li>
              ))}
            </ul>
          </footer>
        </div>
        {showToc && <ProfileToc entries={toc} />}
      </main>
    </>
  );
}
