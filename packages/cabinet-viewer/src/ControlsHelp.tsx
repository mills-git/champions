import { useEffect, useRef } from "react";
import { groupedControls } from "./controls";
import styles from "./ControlsHelp.module.css";

type Props = { touch: boolean; onClose: () => void };

/**
 * Rendered only while open. A native modal dialog gives focus trapping and focus restore for free.
 * Esc arrives as `cancel`, not `close`: closing it in the cleanup below fires `close` on unmount.
 */
export function ControlsHelp({ touch, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="controls-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.header}>
        <h2 id="controls-title">Controls</h2>
        <button type="button" className={styles.close} onClick={onClose} autoFocus>
          Close
        </button>
      </div>
      <div className={styles.body}>
        {groupedControls(touch).map(({ group, controls }) => (
          <section key={group}>
            <h3>{group}</h3>
            <dl>
              {controls.map((control) => (
                <div key={control.action} className={styles.row}>
                  <dt>
                    {control.keys.map((key) => (
                      <kbd key={key}>{key}</kbd>
                    ))}
                  </dt>
                  <dd>{control.action}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        {touch && <p className={styles.note}>The buttons along the bottom do everything else.</p>}
      </div>
    </dialog>
  );
}
