import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { defaultWin, type ExhibitWin, type PlacedExhibit, type WinVideo } from "@champions/cabinet-layout";
import { viewShift, type Shift } from "./viewShift";
import styles from "./InspectCard.module.css";

/** What the page around the viewer supplies, since the viewer knows nothing of routes or video players. */
export type WinSlots = {
  renderVideo: (video: WinVideo, exhibit: PlacedExhibit) => ReactNode;
  /** A small picture of a trophy, for the trophy list. */
  renderPicture: (exhibit: PlacedExhibit) => ReactNode;
  /** The address of the page about one year of one honour. */
  winHref: (win: ExhibitWin) => string;
  formatDate: (isoDate: string) => string;
};

const displayLabel = (label: string) => label.replace("-", "–");
const capitalise = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

type DetailsProps = { win: ExhibitWin; exhibit: PlacedExhibit; slots: WinSlots; onLeave: () => void };

function WinDetails({ win, exhibit, slots, onLeave }: DetailsProps) {
  const standing = [
    win.status !== "valid" ? capitalise(win.status) : null,
    win.result !== "winner" ? capitalise(win.result) : null,
    win.note,
  ].filter(Boolean);
  return (
    <>
      <div aria-live="polite">
        <h3>{displayLabel(win.label)}</h3>
        <p>{win.nameAtTime}</p>
        {win.endOn && <p>Decided on {slots.formatDate(win.endOn)}</p>}
        {standing.length > 0 && <p className={styles.note}>{standing.join(" · ")}</p>}
        {win.through && <p>With {win.through}</p>}
        {win.players.length > 0 && <p>Featuring {win.players.join(", ")}</p>}
      </div>
      {win.highlights.map((video) => (
        // Keyed by video, so choosing another year stops the one that was playing.
        <div key={video.youtubeId} className={styles.video}>
          {slots.renderVideo(video, exhibit)}
        </div>
      ))}
      <a className={styles.more} href={slots.winHref(win)} onClick={onLeave}>
        Full page for {displayLabel(win.label)}
      </a>
    </>
  );
}

/** Coming back with the browser's Back button should land at this stand, not the entrance. */
function rememberStand(designId: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("trophy", designId);
  window.history.replaceState(window.history.state, "", url);
}

type Props = {
  exhibit: PlacedExhibit;
  wins: ExhibitWin[];
  slots: WinSlots;
  touch: boolean;
  /** Where the picture should slide to so this panel doesn't cover the trophy. */
  shift: RefObject<Shift>;
  onClose: () => void;
};

export function InspectCard({ exhibit, wins, slots, touch, shift, onClose }: Props) {
  const panel = useRef<HTMLElement>(null);
  const [selected, setSelected] = useState(() => defaultWin(wins)?.winId);
  const win = wins.find((candidate) => candidate.winId === selected);

  // On a phone the years are one long row, so bring the chosen one into it.
  useEffect(() => {
    panel.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, []);

  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    const measure = () => {
      shift.current = viewShift(
        { width: window.innerWidth, height: window.innerHeight },
        element.getBoundingClientRect(),
      );
    };
    // At once, so moving between trophies never leaves a frame with the picture un-shifted.
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      shift.current = { x: 0, y: 0 };
    };
  }, [shift]);

  return (
    <aside ref={panel} className={styles.card} aria-label={`${exhibit.honourName} details`} data-inspect-panel>
      <h2>{exhibit.honourName}</h2>
      <p className={styles.design}>
        {exhibit.designName} · {exhibit.count} {exhibit.count === 1 ? "title" : "titles"}
      </p>
      <div className={styles.body}>
        <ul className={styles.years} aria-label="Years won">
          {wins.map((each) => (
            <li key={each.winId}>
              <button type="button" aria-pressed={each.winId === selected} onClick={() => setSelected(each.winId)}>
                {displayLabel(each.label)}
              </button>
            </li>
          ))}
        </ul>
        {win && (
          <WinDetails win={win} exhibit={exhibit} slots={slots} onLeave={() => rememberStand(exhibit.designId)} />
        )}
      </div>
      <button type="button" className={styles.close} onClick={onClose}>
        <span className={styles.closeText}>Back to the cabinet{!touch && " (Esc)"}</span>
        <span className={styles.closeIcon} aria-hidden>
          ✕
        </span>
      </button>
    </aside>
  );
}

/** Kept outside the card, which is rebuilt for each trophy, so a focused arrow stays focused. */
export function TrophyArrows({ onPrevious, onNext }: { onPrevious: () => void; onNext: () => void }) {
  return (
    <>
      <button
        type="button"
        className={`${styles.arrow} ${styles.previous}`}
        aria-label="Previous trophy"
        onClick={onPrevious}
      >
        <span aria-hidden>‹</span>
      </button>
      <button type="button" className={`${styles.arrow} ${styles.next}`} aria-label="Next trophy" onClick={onNext}>
        <span aria-hidden>›</span>
      </button>
    </>
  );
}
