import Link from "next/link";
import styles from "./AgeNote.module.css";

/** The site's minimum age is stated rather than recorded, so put this beside sign-in buttons that have room for it. */
export function AgeNote() {
  return (
    <p className={styles.note}>
      By signing in you confirm you&apos;re 13 or over. <Link href="/privacy">Privacy notice</Link>
    </p>
  );
}
