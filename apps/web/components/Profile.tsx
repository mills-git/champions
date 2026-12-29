import Link from "next/link";
import type { ReactNode } from "react";
import type { ExhibitInput } from "@champions/cabinet-layout";
import { latestWin, type ChampionSummary, type HonourGroup, type Portrait } from "@champions/db";
import { googleConfigured } from "@/lib/auth";
import { CabinetProvider, CabinetWindow, SelectedTrophy, TrophyRail } from "./CabinetStage";
import { CountryFlag } from "./CountryFlag";
import { Honours, TIER_TITLES, tiersOf } from "./Honours";
import { LatestWin } from "./LatestWin";
import { ProfileActions } from "./ProfileActions";
import { ProfileJumpTo, type TocEntry } from "./ProfileToc";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import styles from "./Profile.module.css";

type Props = {
  entityId: string;
  kind: "person" | "team";
  name: string;
  sport: string;
  country: ChampionSummary["country"];
  portrait?: Portrait | null;
  canBeIdol?: boolean;
  summary: string | null;
  facts: { label: string; value: ReactNode; wide?: boolean }[];
  total: number;
  honours: HonourGroup[];
  sources: { publisher: string; title: string; url: string }[];
  cabinetHref: string;
  /** What stands in the cabinet. Empty when there are no honours to put in it. */
  exhibits: ExhibitInput[];
};

/** The licence asks for the author, the licence and a note of any change, with links. */
function PortraitFigure({ portrait }: { portrait: Portrait }) {
  return (
    <figure className={styles.portrait}>
      <img src={`/${portrait.file}`} alt={portrait.alt} style={{ objectPosition: portrait.focus }} />
      <figcaption>
        Photo: <a href={portrait.sourceUrl}>{portrait.author}</a>, <a href={portrait.licenceUrl}>{portrait.licence}</a>,
        via Wikimedia Commons (cropped and resized)
      </figcaption>
    </figure>
  );
}

export function Profile(props: Props) {
  const { entityId, name, sport, country, portrait, canBeIdol = false, summary } = props;
  const { facts, total, honours, sources, cabinetHref, exhibits } = props;
  const hasCabinet = exhibits.length > 0;
  const latest = latestWin(honours);
  const sections: TocEntry[] = [
    ...(hasCabinet ? [{ id: "cabinet", label: "Cabinet" }] : []),
    ...(facts.length > 0 ? [{ id: "facts", label: "Facts" }] : []),
    ...tiersOf(honours).map((tier) => ({ id: `honours-tier-${tier}`, label: TIER_TITLES[tier] ?? "Honours" })),
    ...(sources.length > 0 ? [{ id: "sources", label: "Sources" }] : []),
  ];

  const showroom = (
    <div className={hasCabinet ? styles.showroom : `${styles.showroom} ${styles.bare}`}>
      {/* First in the page so the name is read first; wide screens place it on the right. */}
      <div className={styles.identity}>
        {portrait && <PortraitFigure portrait={portrait} />}
        <header className={styles.heading}>
          <p className={styles.sport}>{sport}</p>
          <div className={styles.name}>
            <h1>{name}</h1>
            {country && <CountryFlag country={country} />}
          </div>
          <p className={styles.total}>
            <strong>{total}</strong> honours
          </p>
        </header>
        {latest && (
          // A redesigned trophy has several stands: the last is the one presented most recently.
          <LatestWin win={latest} exhibit={exhibits.filter((e) => e.honourName === latest.honour.name).at(-1)} />
        )}
        {summary && <p className={styles.summary}>{summary}</p>}
        <div className={styles.actions}>
          {total > 0 && (
            <Link className={styles.cabinet} href={cabinetHref}>
              Walk the trophy cabinet
            </Link>
          )}
          <ProfileActions entityId={entityId} name={name} canBeIdol={canBeIdol} googleConfigured={googleConfigured} />
        </div>
        {hasCabinet && <SelectedTrophy />}
        <dl id="facts" className={styles.facts}>
          {facts.map((fact) => (
            <div key={fact.label} className={fact.wide ? styles.wide : undefined}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {hasCabinet && (
        <>
          <section id="cabinet" className={styles.stage} aria-label="Trophy cabinet">
            <CabinetWindow />
          </section>
          <div className={styles.rail}>
            <TrophyRail />
          </div>
        </>
      )}
    </div>
  );

  return (
    <>
      <SiteHeader />
      <main>
        {sections.length >= 3 && <ProfileJumpTo entries={[{ id: "top", label: "Top" }, ...sections]} />}
        {hasCabinet ? (
          <CabinetProvider exhibits={exhibits} title={name} cabinetHref={cabinetHref}>
            {showroom}
          </CabinetProvider>
        ) : (
          showroom
        )}
        <div className={styles.rest}>
          <Honours honours={honours} exhibits={exhibits} />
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
      </main>
      <SiteFooter profile={{ kind: props.kind, slug: entityId, name }} />
    </>
  );
}
