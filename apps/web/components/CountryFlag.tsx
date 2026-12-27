import type { ChampionSummary } from "@champions/db";
import styles from "./CountryFlag.module.css";

type Country = NonNullable<ChampionSummary["country"]>;

/** An image rather than an emoji, because Windows shows flag emoji as two letters. */
export function CountryFlag({ country }: { country: Country }) {
  return (
    <span
      className={`fi fi-${country.code} ${styles.flag}`}
      role="img"
      aria-label={country.name}
      title={country.name}
    />
  );
}
