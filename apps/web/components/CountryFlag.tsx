import ar from "flag-icons/flags/4x3/ar.svg";
import ch from "flag-icons/flags/4x3/ch.svg";
import es from "flag-icons/flags/4x3/es.svg";
import gbEng from "flag-icons/flags/4x3/gb-eng.svg";
import ie from "flag-icons/flags/4x3/ie.svg";
import it from "flag-icons/flags/4x3/it.svg";
import no from "flag-icons/flags/4x3/no.svg";
import pt from "flag-icons/flags/4x3/pt.svg";
import rs from "flag-icons/flags/4x3/rs.svg";
import ru from "flag-icons/flags/4x3/ru.svg";
import us from "flag-icons/flags/4x3/us.svg";
import type { ChampionSummary } from "@champions/db";
import styles from "./CountryFlag.module.css";

type Country = NonNullable<ChampionSummary["country"]>;

/** Imported one by one to ship only these, each as its URL. Typed so a new country needs a flag to compile. */
const FLAGS: Record<Country["code"], string> = {
  ar,
  ch,
  es,
  "gb-eng": gbEng,
  ie,
  it,
  no,
  pt,
  rs,
  ru,
  us,
};

/** An image rather than an emoji, because Windows shows flag emoji as two letters. */
export function CountryFlag({ country }: { country: Country }) {
  return (
    <img
      className={styles.flag}
      src={FLAGS[country.code]}
      alt={country.name}
      title={country.name}
      width={20}
      height={15}
      loading="lazy"
    />
  );
}
