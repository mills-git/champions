import Link from "next/link";
import type { ReactNode } from "react";
import type { HonourGroup } from "@champions/db";
import { googleConfigured } from "@/lib/auth";
import { Honours, TIER_TITLES, tiersOf } from "./Honours";
import { ProfileActions } from "./ProfileActions";
import { ProfileJumpTo, ProfileToc, type TocEntry } from "./ProfileToc";
import { SiteHeader } from "./SiteHeader";
import styles from "./Profile.module.css";

type Props = {
  entityId: string;
  name: string;
  sport: string;
  summary: string | null;
  facts: { label: string; value: ReactNode; wide?: boolean }[];
  total: number;
  honours: HonourGroup[];
  sources: { publisher: string; title: string; url: string }[];
  cabinetHref: string;
};

export function Profile({ entityId, name, sport, summary, facts, total, honours, sources, cabinetHref }: Props) {
  const sections: TocEntry[] = [
    ...(facts.length > 0 ? [{ id: "facts", label: "Facts" }] : []),
    ...tiersOf(honours).map((tier) => ({ id: `honours-tier-${tier}`, label: TIER_TITLES[tier] ?? "Honours" })),
    ...(sources.length > 0 ? [{ id: "sources", label: "Sources" }] : []),
  ];
  const showToc = sections.length >= 3;
  // "#top" has no target element on purpose: browsers scroll to the very top of the page, site header included.
  const toc: TocEntry[] = [{ id: "top", label: "Top" }, ...sections];
  return (
    <>
      <SiteHeader />
      <div className={styles.layout}>
        <main className={styles.page}>
          <header className={styles.header}>
            <p className={styles.sport}>{sport}</p>
            <h1>{name}</h1>
            {summary && <p className={styles.summary}>{summary}</p>}
            <div className={styles.total}>
              <strong>{total}</strong>
              <span>honours</span>
            </div>
            {total > 0 && (
              <Link className={styles.cabinet} href={cabinetHref}>
                Walk the trophy cabinet
              </Link>
            )}
            <ProfileActions entityId={entityId} name={name} googleConfigured={googleConfigured} />
          </header>
          {showToc && <ProfileJumpTo entries={toc} />}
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
        </main>
        {showToc && <ProfileToc entries={toc} />}
      </div>
    </>
  );
}
