import { existsSync } from "node:fs";
import { join } from "node:path";
import Link from "next/link";
import { HERO_POSTER_PATH, HERO_POSTER_SIZE } from "@champions/cabinet-layout";
import { getChampionSummaries, type ChampionSummary } from "@champions/db";
import { HeroCanvasLoader, type HeroPoster } from "@/components/HeroCanvasLoader";
import { SiteHeader } from "@/components/SiteHeader";
import { getDb } from "@/lib/db";
import { SITE_NAME } from "@/lib/site";
import styles from "./home.module.css";

// Reads the database per request, so a build never needs one.
export const dynamic = "force-dynamic";

/** The still the asset pipeline renders, if it has been run. */
function heroPoster(): HeroPoster | undefined {
  if (!existsSync(join(process.cwd(), "public", HERO_POSTER_PATH))) return undefined;
  return { src: `/${HERO_POSTER_PATH}`, ...HERO_POSTER_SIZE };
}

function profileHref(champion: ChampionSummary) {
  return `/${champion.kind === "person" ? "players" : "teams"}/${champion.id}`;
}

function ChampionCard({ champion, rank }: { champion: ChampionSummary; rank: number }) {
  return (
    <li className={styles.card}>
      <p className={styles.cardSport}>
        <span className={styles.rank}>#{rank}</span> {champion.sportName}
      </p>
      <h3 className={styles.cardName}>
        <Link href={profileHref(champion)} className={styles.cardLink}>
          {champion.displayName}
        </Link>
      </h3>
      <p className={styles.cardTotal}>
        <strong>{champion.total}</strong> honours
      </p>
      <ul className={styles.highlights}>
        {champion.highlights.map((highlight) => (
          <li key={highlight.name}>
            <span className={styles.highlightCount}>{highlight.count}</span> {highlight.name}
          </li>
        ))}
      </ul>
      <Link href={`${profileHref(champion)}/cabinet`} className={styles.cabinetLink}>
        Walk the cabinet
      </Link>
    </li>
  );
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ sport?: string }> }) {
  const { sport } = await searchParams;
  const champions = (await getChampionSummaries(getDb())).sort(
    (a, b) => b.total - a.total || a.displayName.localeCompare(b.displayName),
  );
  const sports = [...new Map(champions.map((c) => [c.sportId, c.sportName]))].sort((a, b) => a[1].localeCompare(b[1]));
  const shown = sport ? champions.filter((c) => c.sportId === sport) : champions;

  return (
    <main>
      <section className={styles.hero}>
        <SiteHeader overlay />
        <div className={styles.heroInner}>
          <HeroCanvasLoader className={styles.heroCanvas} poster={heroPoster()} />
          <div className={styles.heroText}>
            <p className={styles.eyebrow}>The most decorated names in sport</p>
            <h1 className={styles.wordmark}>{SITE_NAME}</h1>
            <p className={styles.intro}>
              Step inside the trophy cabinets of {champions.length} of the greatest players and teams, across{" "}
              {sports.length} sports.
            </p>
            <a href="#discover" className={styles.cta}>
              Discover the champions
            </a>
          </div>
        </div>
      </section>

      <section id="discover" className={styles.discover} aria-labelledby="discover-title">
        <h2 id="discover-title">Discover the champions</h2>
        <nav aria-label="Filter by sport" className={styles.filters}>
          <Link href="/#discover" aria-current={!sport ? "page" : undefined}>
            All sports
          </Link>
          {sports.map(([id, name]) => (
            <Link key={id} href={`/?sport=${id}#discover`} aria-current={sport === id ? "page" : undefined}>
              {name}
            </Link>
          ))}
        </nav>
        {shown.length > 0 ? (
          <ol className={styles.grid}>
            {shown.map((champion) => (
              <ChampionCard key={champion.id} champion={champion} rank={champions.indexOf(champion) + 1} />
            ))}
          </ol>
        ) : (
          <p>No champions for that sport yet.</p>
        )}
      </section>
    </main>
  );
}
