"use client";

import { useRef } from "react";
import styles from "./ProfileToc.module.css";

export type TocEntry = { id: string; label: string };

/** "Jump to" dropdown, shown on narrow screens. Closes once a link is chosen. */
export function ProfileJumpTo({ entries }: { entries: TocEntry[] }) {
  const details = useRef<HTMLDetailsElement>(null);
  return (
    <nav className={styles.jump} aria-label="Jump to section">
      <details ref={details}>
        <summary>Jump to</summary>
        <ul onClick={(event) => event.target instanceof HTMLAnchorElement && details.current?.removeAttribute("open")}>
          {entries.map((entry) => (
            <li key={entry.id}>
              <a href={`#${entry.id}`}>{entry.label}</a>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  );
}
