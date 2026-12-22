import { useEffect, useMemo, useRef, type KeyboardEvent } from "react";
import { groupExhibitsByRoom, type Layout } from "@champions/cabinet-layout";
import styles from "./RoomList.module.css";

type Props = {
  layout: Layout;
  /** The room the visitor is in, which starts with focus. */
  current: number;
  onSelect: (room: number) => void;
  onClose: () => void;
};

/**
 * Rendered only while open, as a native modal dialog like the controls panel.
 * Tab and the arrows stay on the rooms. Close is reached by mouse, R or Esc.
 */
export function RoomList({ layout, current, onSelect, onClose }: Props) {
  const groups = useMemo(() => groupExhibitsByRoom(layout), [layout]);
  const dialog = useRef<HTMLDialogElement>(null);
  const rooms = useRef<(HTMLButtonElement | null)[]>([]);
  const start = useRef(current);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    // `autoFocus` would run before the dialog is shown, when nothing in it can take focus.
    rooms.current[start.current]?.focus();
    return () => element?.close();
  }, []);

  const onKeyDown = (event: KeyboardEvent) => {
    const back = event.key === "ArrowUp" || (event.key === "Tab" && event.shiftKey);
    if (!back && event.key !== "ArrowDown" && event.key !== "Tab") return;
    event.preventDefault();
    const focused = rooms.current.indexOf(document.activeElement as HTMLButtonElement);
    const from = focused < 0 ? current : focused;
    rooms.current[(from + (back ? -1 : 1) + groups.length) % groups.length]?.focus();
  };

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="rooms-title"
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.header}>
        <h2 id="rooms-title">Rooms</h2>
        <button type="button" className={styles.close} onClick={onClose}>
          Close
        </button>
      </div>
      <ol className={styles.list}>
        {groups.map(({ room, exhibits }, position) => (
          <li key={room.index}>
            <button
              type="button"
              ref={(element) => {
                rooms.current[position] = element;
              }}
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
    </dialog>
  );
}
