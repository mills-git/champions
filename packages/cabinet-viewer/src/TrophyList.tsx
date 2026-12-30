import { useMemo, type ReactNode } from "react";
import { describeTotals, groupExhibitsByRoom, type Layout, type PlacedExhibit } from "@champions/cabinet-layout";
import { ListDialog } from "./ListDialog";
import styles from "./ListDialog.module.css";

type Props = {
  layout: Layout;
  /** Index into `layout.exhibits` of the stand the visitor is at, or -1. */
  here: number;
  /** The trophy that starts with focus. */
  start: number;
  renderPicture: (exhibit: PlacedExhibit) => ReactNode;
  onSelect: (index: number) => void;
  onClose: () => void;
};

/** A silver or bronze is a medal, not a title, so the rows add up to the totals above them. */
function describeCount({ count, placement = "winner" }: PlacedExhibit): string {
  const word = placement === "winner" ? "title" : "medal";
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function TrophyList({ layout, here, start, renderPicture, onSelect, onClose }: Props) {
  const groups = useMemo(() => groupExhibitsByRoom(layout), [layout]);
  return (
    <ListDialog title="Trophies" summary={describeTotals(layout)} onClose={onClose}>
      {groups.map(({ room, exhibits }) => (
        <section key={room.index}>
          <h3>{room.title}</h3>
          <ul>
            {exhibits.map(({ exhibit, index }) => (
              <li key={exhibit.designId}>
                <button
                  type="button"
                  data-row
                  data-start={index === start || undefined}
                  className={`${styles.item} ${styles.pictured}`}
                  aria-current={index === here ? "location" : undefined}
                  onClick={() => onSelect(index)}
                >
                  <span className={styles.picture} aria-hidden>
                    {renderPicture(exhibit)}
                  </span>
                  <span>
                    <span className={styles.name}>{exhibit.honourName}</span>
                    <span className={styles.meta}>
                      {exhibit.designName} · {describeCount(exhibit)}
                    </span>
                    {index === here && <span className={styles.here}>You are here</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </ListDialog>
  );
}
