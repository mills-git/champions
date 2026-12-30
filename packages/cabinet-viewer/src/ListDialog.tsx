import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import styles from "./ListDialog.module.css";

type Props = {
  title: string;
  /** A line under the title, such as totals. */
  summary?: string;
  onClose: () => void;
  /** The rows. Each one to move between is a button with `data-row`; the one to start on also has `data-start`. */
  children: ReactNode;
};

/**
 * A list to jump from, as a native modal dialog like the controls panel. Render it only while open.
 * Tab and the arrows stay on the rows. Close is reached by mouse, Esc or the key that opened it.
 */
export function ListDialog({ title, summary, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    // `autoFocus` would run before the dialog is shown, when nothing in it can take focus.
    element?.querySelector<HTMLElement>("[data-start]")?.focus();
    return () => element?.close();
  }, []);

  const onKeyDown = (event: KeyboardEvent) => {
    const back = event.key === "ArrowUp" || (event.key === "Tab" && event.shiftKey);
    if (!back && event.key !== "ArrowDown" && event.key !== "Tab") return;
    event.preventDefault();
    const rows = [...(dialog.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])];
    const focused = rows.indexOf(document.activeElement as HTMLElement);
    const from = focused < 0 ? rows.findIndex((row) => row.hasAttribute("data-start")) : focused;
    rows[(from + (back ? -1 : 1) + rows.length) % rows.length]?.focus();
  };

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="list-dialog-title"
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
        <div>
          <h2 id="list-dialog-title">{title}</h2>
          {summary && <p className={styles.summary}>{summary}</p>}
        </div>
        <button type="button" className={styles.close} onClick={onClose}>
          Close
        </button>
      </div>
      <div className={styles.scroll}>{children}</div>
    </dialog>
  );
}
