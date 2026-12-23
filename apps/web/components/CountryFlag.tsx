import ar from "flag-icons/flags/4x3/ar.svg";
import ch from "flag-icons/flags/4x3/ch.svg";
import de from "flag-icons/flags/4x3/de.svg";
import es from "flag-icons/flags/4x3/es.svg";
import fr from "flag-icons/flags/4x3/fr.svg";
import gbEng from "flag-icons/flags/4x3/gb-eng.svg";
import ie from "flag-icons/flags/4x3/ie.svg";
import it from "flag-icons/flags/4x3/it.svg";
import no from "flag-icons/flags/4x3/no.svg";
import pt from "flag-icons/flags/4x3/pt.svg";
import rs from "flag-icons/flags/4x3/rs.svg";
import ru from "flag-icons/flags/4x3/ru.svg";
import sa from "flag-icons/flags/4x3/sa.svg";
import us from "flag-icons/flags/4x3/us.svg";
import type { ChampionSummary } from "@champions/db";
import styles from "./CountryFlag.module.css";

type Country = NonNullable<ChampionSummary["country"]>;

/** Imported one by one to ship only these. Typed so a new country needs a flag to compile. */
const FLAGS: Record<Country["code"], typeof ar> = {
  ar,
  ch,
  de,
  es,
  fr,
  "gb-eng": gbEng,
  ie,
  it,
  no,
  pt,
  rs,
  ru,
  sa,
  us,
};

/** An image rather than an emoji, because Windows shows flag emoji as two letters. */
export function CountryFlag({ country }: { country: Country }) {
  const image = FLAGS[country.code];
  // Next 16.4 gave a server component the URL itself, and 16.5 gives an object that holds it.
  const src = typeof image === "string" ? image : image.src;
  return (
    <img
      className={styles.flag}
      src={src}
      alt={country.name}
      title={country.name}
      width={20}
      height={15}
      loading="lazy"
    />
  );
}
