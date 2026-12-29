import type { Metadata } from "next";
import Link from "next/link";
import {
  competitionFilterNames,
  competitionFilterOptions,
  filterCompetitions,
  getCompetitions,
  parseCompetitionFilter,
  withFlag,
  type CompetitionSummary,
} from "@champions/db";
import { CompetitionFilters } from "@/components/CompetitionFilters";
import { CountryFlag } from "@/components/CountryFlag";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { TrophyPicture } from "@/components/TrophyStill";
import { getDb } from "@/lib/db";
import { SITE_NAME } from "@/lib/site";
import styles from "./competitions.module.css";

export const metadata: Metadata = {
  title: `Competitions | ${SITE_NAME}`,
  description: "The competitions and awards behind the trophies, by sport and region.",
};

// The sport filter is read from the address, and a build never needs a database.
export const dynamic = "force-dynamic";

function Cards({ competitions }: { competitions: CompetitionSummary[] }) {
  return (
    <ul className={styles.grid}>
      {competitions.map((competition) => (
        <li key={competition.id} className={styles.card}>
          <div className={styles.picture}>
            <TrophyPicture src={competition.image} />
          </div>
          <Link href={`/competitions/${competition.id}`} className={styles.cardLink}>
            {competition.name}
          </Link>
          <p className={styles.champions}>
            {competition.champions} {competition.champions === 1 ? "champion" : "champions"} here
          </p>
        </li>
      ))}
    </ul>
  );
}

export default async function CompetitionsPage({
  searchParams,
}: {
  searchParams: Promise<{ sport?: string; region?: string }>;
}) {
  const query = await searchParams;
  const sports = await getCompetitions(getDb());
  const filter = parseCompetitionFilter(sports, query);
  const shown = filterCompetitions(sports, filter);
  const filters = <CompetitionFilters filter={filter} options={competitionFilterOptions(sports, filter)} />;
  const chosen = competitionFilterNames(sports, filter);

  return (
    <>
      <SiteHeader />
      <main className={styles.page}>
        <h1>Competitions</h1>
        <p className={styles.intro}>The competitions and awards our champions have won.</p>

        <div className={styles.layout}>
          <div className={styles.sidebar}>{filters}</div>
          {/* Keyed on the choice, so the panel closes once something is picked. */}
          <details key={`${filter.sportId}-${filter.region}`} className={styles.drawer}>
            <summary>{chosen.length > 0 ? `Filters: ${chosen.join(", ")}` : "Filters"}</summary>
            <div className={styles.drawerBody}>{filters}</div>
          </details>

          <div className={styles.results}>
            {shown.length === 0 && (
              <p className={styles.empty}>
                No competitions match. <Link href="/competitions">Clear the filters</Link>
              </p>
            )}

            {shown.map((s) => (
              <section key={s.sportId} className={styles.sport} aria-labelledby={s.sportId}>
                <h2 id={s.sportId}>{s.sportName}</h2>
                {s.regions.map((group) => {
                  const country = withFlag(group.name);
                  return (
                    <section key={group.region} aria-labelledby={`${s.sportId}-${group.region}`}>
                      <h3 id={`${s.sportId}-${group.region}`} className={styles.region}>
                        {/* The heading already names the country, so the flag is only decoration. */}
                        {country && (
                          <span aria-hidden>
                            <CountryFlag country={country} />
                          </span>
                        )}
                        {group.name}
                      </h3>
                      <Cards competitions={group.competitions} />
                    </section>
                  );
                })}
                {s.awards.length > 0 && (
                  <section aria-labelledby={`${s.sportId}-awards`}>
                    <h3 id={`${s.sportId}-awards`} className={styles.region}>
                      Individual awards
                    </h3>
                    <Cards competitions={s.awards} />
                  </section>
                )}
              </section>
            ))}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
