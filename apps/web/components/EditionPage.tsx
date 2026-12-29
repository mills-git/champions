import Link from "next/link";
import type { getEditionPage } from "@champions/db";
import { formatDate } from "@/lib/format-date";
import { displayLabel } from "./Honours";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { TrophyCard } from "./TrophyCard";
import { TrophyPicture } from "./TrophyStill";
import { YouTubeEmbed } from "./YouTubeEmbed";
import styles from "./EditionPage.module.css";

type Edition = NonNullable<Awaited<ReturnType<typeof getEditionPage>>>;
type Named = { id: string; name: string; kind: "person" | "team"; linkable: boolean };

function EntityName({ entity }: { entity: Named }) {
  if (!entity.linkable) return <>{entity.name}</>;
  return <Link href={`/${entity.kind === "person" ? "players" : "teams"}/${entity.id}`}>{entity.name}</Link>;
}

/** The same neutral wording the honours list uses: a placing or a non-standard status is shown, never hidden. */
function detailOf(winner: Edition["winners"][number]) {
  return [
    winner.result !== "winner" ? winner.result.charAt(0).toUpperCase() + winner.result.slice(1) : null,
    winner.note,
  ].filter(Boolean);
}

export function EditionPage({ edition }: { edition: Edition }) {
  const { honourName, label, endOn, winners, highlights, sources, trophy } = edition;
  return (
    <>
      <SiteHeader />
      <main className={styles.page}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>
            <Link href={`/competitions/${encodeURIComponent(edition.honourId)}`}>{honourName}</Link>
          </p>
          <h1>{displayLabel(label)}</h1>
          {endOn && <p className={styles.date}>Decided on {formatDate(endOn)}</p>}
        </header>

        <section className={styles.section} aria-labelledby="winners">
          <h2 id="winners">{winners.length > 1 ? "Winners" : "Winner"}</h2>
          <div className={styles.winnersRow}>
            <ul className={styles.winners}>
              {winners.map((winner) => (
                <li key={winner.winId} className={styles.winner}>
                  <span className={styles.winnerName}>
                    <EntityName entity={winner} />
                  </span>
                  {winner.status !== "valid" && <span className={styles.status}> {winner.status}</span>}
                  {detailOf(winner).length > 0 && (
                    <span className={styles.detail}> {detailOf(winner).join(" · ")}</span>
                  )}
                  {winner.participants.length > 0 && (
                    <ul className={styles.players} aria-label={`Players for ${winner.name}`}>
                      {winner.participants.map((player) => (
                        <li key={player.id}>
                          <EntityName entity={player} />
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
            {trophy && <TrophyCard trophy={trophy} honourName={honourName} />}
          </div>
        </section>

        {highlights.length > 0 && (
          <section className={styles.section} aria-labelledby="highlights">
            <h2 id="highlights">Highlights</h2>
            <ul className={styles.videos}>
              {highlights.map((video) => (
                <li key={video.youtubeId}>
                  <YouTubeEmbed {...video} picture={<TrophyPicture src={trophy?.image ?? null} />} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {sources.length > 0 && (
          <footer className={`${styles.section} ${styles.sources}`}>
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
        )}
      </main>
      <SiteFooter />
    </>
  );
}
