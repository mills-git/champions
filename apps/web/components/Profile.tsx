import Link from "next/link";
import type { ReactNode } from "react";
import type { HonourGroup } from "@champions/db";
import { googleConfigured } from "@/lib/auth";
import { Honours } from "./Honours";
import { ProfileActions } from "./ProfileActions";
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
  return (
    <>
    <SiteHeader />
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
      <dl className={styles.facts}>
        {facts.map((fact) => (
          <div key={fact.label} className={fact.wide ? styles.wide : undefined}>
            <dt>{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>
      <Honours honours={honours} />
      <footer className={styles.sources}>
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
    </>
  );
}
