import { existsSync } from "node:fs";
import { join } from "node:path";
import Form from "next/form";
import Link from "next/link";
import { HERO_POSTER_PATH, HERO_POSTER_SIZE } from "@champions/cabinet-layout";
import {
  describeUpdate,
  getAnniversaries,
  getChampionSummaries,
  listFollows,
  profilePath,
  type Anniversary,
  type CalendarDay,
  type ChampionSummary,
} from "@champions/db";
import { CountryFlag } from "@/components/CountryFlag";
import { FollowButton } from "@/components/FollowButton";
import { HeroCanvasLoader, type HeroPoster } from "@/components/HeroCanvasLoader";
import { SearchInput } from "@/components/SearchInput";
import { SiteHeader } from "@/components/SiteHeader";
import { currentUser, googleConfigured } from "@/lib/auth";
import { filterChampions, parseKind } from "@/lib/champion-filter";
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

/** Today's date in the UK, where Champions is run from. */
function todayInLondon(): CalendarDay {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date());
  const part = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return { year: part("year"), month: part("month"), day: part("day") };
}

const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

function OnThisDay({ items }: { items: Anniversary[] }) {
  if (items.length === 0) return null;
  const anyToday = items.some((item) => item.daysAhead === 0);
  return (
    <section className={styles.onThisDay} aria-labelledby="on-this-day-title">
      <h2 id="on-this-day-title">{anyToday ? "On this day" : "This week in trophy history"}</h2>
      <ul>
        {items.map((item) => {
          const { who, text } = describeUpdate(item);
          const years = `${item.yearsAgo} ${item.yearsAgo === 1 ? "year" : "years"} ago`;
          return (
            <li key={item.winId} className={item.daysAhead === 0 ? styles.today : undefined}>
              <time dateTime={item.on}>
                {item.daysAhead === 0 ? `Today, ${years}` : `${dayMonth.format(new Date(item.on))}, ${years}`}
              </time>
              <p>
                <Link href={profilePath(who)}>{who.displayName}</Link> {text}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function profileHref(champion: ChampionSummary) {
  return `/${champion.kind === "person" ? "players" : "teams"}/${champion.id}`;
}

/** The ids the signed-in visitor follows, or null when nobody is signed in. */
async function followedIds() {
  const user = await currentUser();
  if (!user) return null;
  return new Set((await listFollows(getDb(), user.id)).map((follow) => follow.entityId));
}

function ChampionCard({
  champion,
  rank,
  followed,
}: {
  champion: ChampionSummary;
  rank: number;
  followed: Set<string> | null;
}) {
  return (
    <li className={styles.card}>
      <p className={styles.cardSport}>
        <span className={styles.rank}>#{rank}</span> {champion.sportName}
        {champion.country && <CountryFlag country={champion.country} />}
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
      <div className={styles.cardActions}>
        <Link href={`${profileHref(champion)}/cabinet`} className={styles.cabinetLink}>
          Walk the cabinet
        </Link>
        <FollowButton
          entityId={champion.id}
          name={champion.displayName}
          signedIn={followed !== null}
          initiallyFollowing={followed?.has(champion.id) ?? false}
          googleConfigured={googleConfigured}
        />
      </div>
    </li>
  );
}

interface DiscoverState {
  q?: string;
  kind?: string;
  sport?: string;
}

/** A link into the Discover section that keeps whichever of search, type and sport are set. */
function discoverHref(state: DiscoverState) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(state)) if (value) params.set(key, value);
  const query = params.toString();
  return `/${query ? `?${query}` : ""}#discover`;
}

export default async function HomePage({ searchParams }: { searchParams: Promise<DiscoverState> }) {
  const { q: rawQ, kind: rawKind, sport: rawSport } = await searchParams;
  const q = rawQ?.trim().slice(0, 100) || undefined;
  const kind = parseKind(rawKind);
  const [summaries, anniversaries, followed] = await Promise.all([
    getChampionSummaries(getDb()),
    getAnniversaries(getDb(), todayInLondon(), { days: 7, limit: 6 }),
    followedIds(),
  ]);
  const champions = summaries.sort((a, b) => b.total - a.total || a.displayName.localeCompare(b.displayName));
  const sports = [...new Map(champions.map((c) => [c.sportId, c.sportName]))].sort((a, b) => a[1].localeCompare(b[1]));
  const sport = sports.some(([id]) => id === rawSport) ? rawSport : undefined;
  const shown = filterChampions(champions, { q, kind, sport });
  const filtered = Boolean(q || kind || sport);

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

      <OnThisDay items={anniversaries} />

      <section id="discover" className={styles.discover} aria-labelledby="discover-title">
        <h2 id="discover-title">Discover the champions</h2>
        {/* The hash is for visitors without JavaScript, whose search reloads the page. */}
        <Form action="/#discover" scroll={false} role="search" className={styles.search}>
          <label htmlFor="discover-search">Search champions</label>
          <SearchInput
            id="discover-search"
            name="q"
            query={q ?? ""}
            placeholder="Name or sport"
            maxLength={100}
            autoComplete="off"
          />
          {kind && <input type="hidden" name="kind" value={kind} />}
          {sport && <input type="hidden" name="sport" value={sport} />}
          <button type="submit">Search</button>
        </Form>
        <nav aria-label="Filter by type" className={styles.filters}>
          <Link href={discoverHref({ q, sport })} scroll={false} aria-current={!kind ? "page" : undefined}>
            Players and teams
          </Link>
          <Link
            href={discoverHref({ q, sport, kind: "player" })}
            scroll={false}
            aria-current={kind === "player" ? "page" : undefined}
          >
            Players
          </Link>
          <Link
            href={discoverHref({ q, sport, kind: "team" })}
            scroll={false}
            aria-current={kind === "team" ? "page" : undefined}
          >
            Teams
          </Link>
        </nav>
        <nav aria-label="Filter by sport" className={styles.filters}>
          <Link href={discoverHref({ q, kind })} scroll={false} aria-current={!sport ? "page" : undefined}>
            All sports
          </Link>
          {sports.map(([id, name]) => (
            <Link
              key={id}
              href={discoverHref({ q, kind, sport: id })}
              scroll={false}
              aria-current={sport === id ? "page" : undefined}
            >
              {name}
            </Link>
          ))}
        </nav>
        <p role="status" className={styles.count}>
          {shown.length} {shown.length === 1 ? "champion" : "champions"}
          {filtered && (
            <>
              {" "}
              <Link href="/#discover" scroll={false}>
                Clear filters
              </Link>
            </>
          )}
        </p>
        {shown.length > 0 ? (
          <ol className={styles.grid}>
            {shown.map((champion) => (
              <ChampionCard
                key={champion.id}
                champion={champion}
                rank={champions.indexOf(champion) + 1}
                followed={followed}
              />
            ))}
          </ol>
        ) : (
          <p>No champions match.</p>
        )}
      </section>
    </main>
  );
}
