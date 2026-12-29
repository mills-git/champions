import type { Metadata } from "next";
import Link from "next/link";
import { getFeaturedEntities, getIdol, getIdolRankings } from "@champions/db";
import { AgeNote } from "@/components/AgeNote";
import { SignInButton } from "@/components/SignInButton";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { currentUser, googleConfigured } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { newAccountNote } from "@/lib/idol-messages";
import { IDOL_RULES } from "@/lib/idols";
import { SITE_NAME } from "@/lib/site";
import styles from "./idols.module.css";

export const metadata: Metadata = {
  title: `Sporting Idols | ${SITE_NAME}`,
  description: "The players people chose as their one Sporting Idol.",
};

// Counts change whenever someone chooses, and the visitor's own idol is shown.
export const dynamic = "force-dynamic";

function profileHref(kind: "person" | "team", id: string) {
  return `/${kind === "person" ? "players" : "teams"}/${id}`;
}

export default async function IdolsPage({ searchParams }: { searchParams: Promise<{ sport?: string }> }) {
  const { sport } = await searchParams;
  const db = getDb();
  const [champions, user] = await Promise.all([getFeaturedEntities(db), currentUser()]);
  const players = champions.filter((c) => c.kind === "person");
  const sports = [...new Map(players.map((c) => [c.sportId, c.sportName]))].sort((a, b) => a[1].localeCompare(b[1]));
  const sportId = sports.some(([id]) => id === sport) ? sport : undefined;
  const [ranking, myIdol] = await Promise.all([
    getIdolRankings(db, { sportId, rules: IDOL_RULES }),
    user ? getIdol(db, user.id) : null,
  ]);
  const fans = (count: number) => `${count} ${count === 1 ? "fan" : "fans"}`;

  return (
    <>
      <SiteHeader />
      <main className={styles.page}>
        <h1>Sporting Idols</h1>
        <p className={styles.intro}>
          The players people chose as their one Sporting Idol. {newAccountNote(IDOL_RULES.minAccountAgeHours)}
        </p>

        <div className={styles.mine}>
          {!user ? (
            <>
              <p>Sign in, then choose your idol from any player&apos;s page.</p>
              <SignInButton googleConfigured={googleConfigured} className={styles.signIn} />
              <AgeNote />
            </>
          ) : myIdol ? (
            <p>
              Your Sporting Idol is <Link href={profileHref(myIdol.kind, myIdol.entityId)}>{myIdol.displayName}</Link>.
            </p>
          ) : (
            <p>
              You haven&apos;t chosen a Sporting Idol yet. Open any <Link href="/#discover">player&apos;s page</Link> to
              choose one.
            </p>
          )}
        </div>

        <nav aria-label="Filter by sport" className={styles.filters}>
          <Link href="/idols" aria-current={!sportId ? "page" : undefined}>
            All sports
          </Link>
          {sports.map(([id, name]) => (
            <Link key={id} href={`/idols?sport=${id}`} aria-current={sportId === id ? "page" : undefined}>
              {name}
            </Link>
          ))}
        </nav>

        {!ranking.shown ? (
          <p>Rankings appear once enough people have chosen an idol.</p>
        ) : ranking.rows.length === 0 ? (
          <p>No choices have been counted {sportId ? "in this sport " : ""}yet.</p>
        ) : (
          <ol className={styles.ranking}>
            {ranking.rows.map((row) => (
              <li key={row.entityId} className={myIdol?.entityId === row.entityId ? styles.isMine : undefined}>
                <span className={styles.rank}>{row.rank}</span>
                <span className={styles.name}>
                  <Link href={profileHref(row.kind, row.entityId)}>{row.displayName}</Link>
                  {!sportId && <span className={styles.sport}>{row.sportName}</span>}
                </span>
                <span className={styles.count}>{fans(row.count)}</span>
              </li>
            ))}
          </ol>
        )}
        {ranking.shown && ranking.total > 0 && (
          <p className={styles.total}>
            {fans(ranking.total)} in all{sportId ? " in this sport" : ""}.
          </p>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
