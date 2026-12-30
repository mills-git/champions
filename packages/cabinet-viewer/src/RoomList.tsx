import { useMemo } from "react";
import { groupExhibitsByRoom, type Layout } from "@champions/cabinet-layout";
import { ListDialog } from "./ListDialog";
import styles from "./ListDialog.module.css";

type Props = {
  layout: Layout;
  /** The room the visitor is in, which starts with focus. */
  current: number;
  onSelect: (room: number) => void;
  onClose: () => void;
};

export function RoomList({ layout, current, onSelect, onClose }: Props) {
  const groups = useMemo(() => groupExhibitsByRoom(layout), [layout]);
  return (
    <ListDialog title="Rooms" onClose={onClose}>
      <ol>
        {groups.map(({ room, exhibits }) => (
          <li key={room.index}>
            <button
              type="button"
              data-row
              data-start={room.index === current || undefined}
              className={styles.item}
              aria-current={room.index === current ? "location" : undefined}
              onClick={() => onSelect(room.index)}
            >
              <span className={styles.name}>
                {room.index + 1}. {room.title}
              </span>
              <span className={styles.meta}>
                {exhibits.length} {exhibits.length === 1 ? "trophy" : "trophies"}:{" "}
                {exhibits.map(({ exhibit }) => exhibit.honourName).join(", ")}
              </span>
              {room.index === current && <span className={styles.here}>You are here</span>}
            </button>
          </li>
        ))}
      </ol>
    </ListDialog>
  );
}
