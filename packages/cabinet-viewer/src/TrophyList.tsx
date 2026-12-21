import { useEffect, useMemo, useRef } from "react";
import { groupExhibitsByRoom, type Layout } from "@champions/cabinet-layout";
import styles from "./TrophyList.module.css";

type Props = {
  layout: Layout;
  /** Index into `layout.exhibits` of the trophy being viewed, or -1. */
  current: number;
  open: boolean;
  onSelect: (index: number) => void;
  onClose: () => void;
};

export function TrophyList({ layout, current, open, onSelect, onClose }: Props) {
  const groups = useMemo(() => groupExhibitsByRoom(layout), [layout]);
  const active = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) active.current?.scrollIntoView({ block: "nearest" });
  }, [open, current]);

  if (!open) return null;
  return (
    <aside className={styles.panel} aria-label="Trophy list">
      <div className={styles.header}>
        <h2>Trophies</h2>
        <button type="button" className={styles.close} onClick={onClose}>
          Close
        </button>
      </div>
      <div className={styles.scroll}>
        {groups.map(({ room, exhibits }) => (
          <section key={room.index}>
            <h3>{room.title}</h3>
            <ul>
              {exhibits.map(({ exhibit, index }) => (
                <li key={exhibit.designId}>
                  <button
                    type="button"
                    ref={index === current ? active : undefined}
                    aria-current={index === current ? "true" : undefined}
                    className={index === current ? `${styles.item} ${styles.active}` : styles.item}
                    onClick={() => onSelect(index)}
                  >
                    <span className={styles.name}>{exhibit.honourName}</span>
                    <span className={styles.meta}>
                      {exhibit.designName} · {exhibit.count} {exhibit.count === 1 ? "title" : "titles"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </aside>
  );
}
