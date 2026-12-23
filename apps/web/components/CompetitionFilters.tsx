import Link from "next/link";
import type { CompetitionFilter, CompetitionFilterOptions } from "@champions/db";
import styles from "./CompetitionFilters.module.css";

function href({ sportId, region }: CompetitionFilter) {
  const query = new URLSearchParams();
  if (sportId) query.set("sport", sportId);
  if (region) query.set("region", region);
  return query.size > 0 ? `/competitions?${query}` : "/competitions";
}

function Option(props: { to: CompetitionFilter; current: boolean; name: string; count: number }) {
  return (
    <Link href={href(props.to)} aria-current={props.current ? "page" : undefined} className={styles.option}>
      <span>{props.name}</span>
      <span className={styles.count}>{props.count}</span>
    </Link>
  );
}

/** The sport and region lists. Picking from one keeps the choice made in the other. */
export function CompetitionFilters({
  filter,
  options,
}: {
  filter: CompetitionFilter;
  options: CompetitionFilterOptions;
}) {
  const { sportId, region } = filter;
  return (
    <>
      <nav aria-label="Filter by sport" className={styles.group}>
        <p className={styles.heading} aria-hidden>
          Sport
        </p>
        <ul className={styles.list}>
          <li>
            <Option to={{ region }} current={!sportId} name="All sports" count={options.allSports} />
          </li>
          {options.sports.map((sport) => (
            <li key={sport.sportId}>
              <Option
                to={{ sportId: sport.sportId, region }}
                current={sportId === sport.sportId}
                name={sport.name}
                count={sport.count}
              />
            </li>
          ))}
        </ul>
      </nav>

      <nav aria-label="Filter by region" className={styles.group}>
        <p className={styles.heading} aria-hidden>
          Region
        </p>
        <ul className={styles.list}>
          <li>
            <Option to={{ sportId }} current={!region} name="All regions" count={options.allRegions} />
          </li>
          {options.regions.map((parent) => (
            <li key={parent.region}>
              <Option
                to={{ sportId, region: parent.region }}
                current={region === parent.region}
                name={parent.name}
                count={parent.count}
              />
              {parent.countries.length > 0 && (
                <ul className={`${styles.list} ${styles.countries}`}>
                  {parent.countries.map((country) => (
                    <li key={country.region}>
                      <Option
                        to={{ sportId, region: country.region }}
                        current={region === country.region}
                        name={country.name}
                        count={country.count}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
