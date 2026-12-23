import { useEffect, useRef, type RefObject } from "react";
import styles from "./IntroOverlay.module.css";

type Props = {
  touch: boolean;
  /** The bars slide away and the button leaves the tab order. */
  done: boolean;
  /** Its width is set by the viewer as the walk-in goes. */
  progress: RefObject<HTMLSpanElement | null>;
  onSkip: () => void;
};

/** Frames the opening walk-in. The whole view is the skip button, so a press can't do anything else. */
export function IntroOverlay({ touch, done, progress, onSkip }: Props) {
  const button = useRef<HTMLButtonElement>(null);

  // Left focused, it would still swallow Space, which jumps.
  useEffect(() => {
    if (done) button.current?.blur();
  }, [done]);

  return (
    <button
      ref={button}
      type="button"
      className={done ? `${styles.intro} ${styles.done}` : styles.intro}
      aria-label="Skip intro"
      onClick={onSkip}
      autoFocus
    >
      <span className={styles.top} />
      <span className={styles.bottom}>
        <span className={styles.title}>Entering the cabinet</span>
        <span className={styles.track}>
          <span ref={progress} className={styles.progress} />
        </span>
        <span className={styles.how}>{touch ? "Tap to skip" : "Press any key or click to skip"}</span>
      </span>
    </button>
  );
}
