import Link from "next/link";
import type { getCompetition, FormerName } from "@champions/db";
import { displayLabel } from "./Honours";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { TrophyPicture } from "./TrophyStill";
import styles from "./CompetitionPage.module.css";

type Competition = Extract<NonNullable<Awaited<ReturnType<typeof getCompetition>>>, { editions: unknown }>;
type Edition = Competition["editions"][number];
type Winner = Edition["winners"][number];
type Named = Pick<Winner, "id" | "name" | "kind" | "linkable">;

function EntityName({ entity }: { entity: Named }) {
  if (!entity.linkable) return <>{entity.name}</>;
  return <Link href={`/${entity.kind === "person" ? "players" : "teams"}/${entity.id}`}>{entity.name}</Link>;
}

/** "Football League Cup (to 2016)". A name with no years is shown alone. */
function withYears({ name, fromYear, toYear }: FormerName) {
  if (fromYear && toYear) return `${name} (${fromYear} to ${toYear})`;
  if (toYear) return `${name} (to ${toYear})`;
  if (fromYear) return `${name} (from ${fromYear})`;
  return name;
}

/** A placing or a non-standard status is shown, never hidden, as on the edition page. */
function WinnerLine({ winner }: { winner: Winner }) {
  const detail = [
    winner.result !== "winner" ? winner.result.charAt(0).toUpperCase() + winner.result.slice(1) : null,
    winner.note,
  ].filter(Boolean);
  return (
    <li>
      <span className={styles.winnerName}>
        <EntityName entity={winner} />
      </span>
      {winner.status !== "valid" && <span className={styles.status}> {winner.status}</span>}
      {detail.length > 0 && <span className={styles.detail}> {detail.join(" · ")}</span>}
      {winner.players.length > 0 && (
        <span className={styles.players}>
          {" with "}
          {winner.players.map((player, index) => (
            <span key={player.id}>
              {index > 0 && ", "}
              <EntityName entity={player} />
            </span>
          ))}
        </span>
      )}
    </li>
  );
}

function EditionRow({ edition, competitionName }: { edition: Edition; competitionName: string }) {
  const { honourId, label, nameAtTime, winners } = edition;
  return (
    <li className={styles.edition}>
      <div className={styles.when}>
        <Link href={`/honours/${encodeURIComponent(honourId)}/${encodeURIComponent(label)}`}>
          {displayLabel(label)}
        </Link>
        {nameAtTime !== competitionName && <span className={styles.detail}>{nameAtTime}</span>}
      </div>
      <ul className={styles.winners}>
        {winners.map((winner) => (
          <WinnerLine key={winner.winId} winner={winner} />
        ))}
      </ul>
    </li>
  );
}

export function CompetitionPage({ competition }: { competition: Competition }) {
  const { name, sportId, sportName, regionName, kind, image, formerNames, editions } = competition;
  return (
    <>
      <SiteHeader />
      <main className={styles.page}>
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>
              <Link href={`/competitions?sport=${sportId}`}>{sportName}</Link> ·{" "}
              {kind === "award" ? "Individual award" : regionName}
            </p>
            <h1>{name}</h1>
            {formerNames.length > 0 && (
              <p className={styles.former}>Also known as {formerNames.map(withYears).join(", ")}</p>
            )}
          </div>
          <div className={styles.picture}>
            <TrophyPicture src={image} />
          </div>
        </header>

        <section aria-labelledby="winners">
          <h2 id="winners">Winners among our champions</h2>
          <p className={styles.note}>
            Only wins by champions on this site are listed, so a missing year doesn’t mean nobody won.
          </p>
          <ol className={styles.editions}>
            {editions.map((edition) => (
              <EditionRow key={`${edition.honourId}:${edition.label}`} edition={edition} competitionName={name} />
            ))}
          </ol>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
