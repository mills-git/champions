"use client";

/** The cabinet on a profile: the window into the room, the trophy list that drives it, and the trophy chosen. */
import dynamic from "next/dynamic";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { buildLayout, describeLabels, HALL_WIDTH, readTier, type ExhibitInput } from "@champions/cabinet-layout";
import { groupByTier, repeatedNames } from "@/lib/trophies";
import { hasWebGl } from "./CabinetLoader";
import { displayLabel, TIER_TITLES } from "./Honours";
import { TrophyStill } from "./TrophyStill";
import styles from "./CabinetStage.module.css";

// three.js is fetched only where the room is wanted.
const CabinetPeek = dynamic(() => import("@champions/cabinet-viewer").then((m) => m.CabinetPeek), { ssr: false });

function useStageState(exhibits: ExhibitInput[], title: string, cabinetHref: string) {
  // The layout's order is the order of the stands, so the list matches the room.
  const layout = useMemo(() => buildLayout(exhibits, HALL_WIDTH), [exhibits]);
  const [selected, setSelected] = useState(layout.exhibits[0]?.designId);
  const current = layout.exhibits.find((exhibit) => exhibit.designId === selected);
  return { layout, selected, setSelected, current, title, cabinetHref };
}

const StageContext = createContext<ReturnType<typeof useStageState> | null>(null);

function useStage() {
  const stage = useContext(StageContext);
  if (!stage) throw new Error("Cabinet parts must sit inside CabinetProvider");
  return stage;
}

type ProviderProps = { exhibits: ExhibitInput[]; title: string; cabinetHref: string; children: ReactNode };

export function CabinetProvider({ exhibits, title, cabinetHref, children }: ProviderProps) {
  const stage = useStageState(exhibits, title, cabinetHref);
  return <StageContext.Provider value={stage}>{children}</StageContext.Provider>;
}

/** The room loads by itself only where it is cheap and there is space to enjoy it. */
function wantsRoomAtOnce() {
  return window.matchMedia("(min-width: 1100px) and (pointer: fine)").matches && readTier() !== "low" && hasWebGl();
}

export function CabinetWindow() {
  const { layout, selected, setSelected, current, title, cabinetHref } = useStage();
  const [open, setOpen] = useState<"closed" | "auto" | "asked">("closed");
  const [ready, setReady] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const closedByVisitor = useRef(false);
  // False on the server, so without JavaScript there is no button that does nothing.
  const supported = useSyncExternalStore(
    () => () => {},
    hasWebGl,
    () => false,
  );

  useEffect(() => {
    if (!wantsRoomAtOnce()) return;
    const load = () => setOpen("auto");
    if ("requestIdleCallback" in window) {
      const handle = window.requestIdleCallback(load, { timeout: 2500 });
      return () => window.cancelIdleCallback(handle);
    }
    const handle = setTimeout(load, 1200);
    return () => clearTimeout(handle);
  }, []);

  // Closing puts keyboard users back where they started.
  useEffect(() => {
    if (open === "closed" && closedByVisitor.current) button.current?.focus();
  }, [open]);

  const close = () => {
    closedByVisitor.current = true;
    setReady(false);
    setOpen("closed");
  };

  return (
    <div className={styles.window}>
      {open !== "closed" && (
        <CabinetPeek
          layout={layout}
          title={title}
          selected={selected}
          onSelect={setSelected}
          autoFocus={open === "asked"}
          onClose={open === "asked" ? close : undefined}
          onReady={() => setReady(true)}
          fullViewerHref={(designId) =>
            designId ? `${cabinetHref}?trophy=${encodeURIComponent(designId)}` : cabinetHref
          }
        />
      )}
      {/* Stays over the room until it has drawn, so the window is never blank. */}
      {!ready && current && (
        <div className={open === "closed" ? styles.still : `${styles.still} ${styles.cover}`}>
          <TrophyStill exhibit={current} />
          <p>{current.honourName}</p>
          {open !== "closed" ? (
            <p role="status">Opening the cabinet…</p>
          ) : (
            supported && (
              <button ref={button} type="button" className={styles.look} onClick={() => setOpen("asked")}>
                Look inside
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

export function TrophyRail() {
  const { layout, selected, setSelected } = useStage();
  const repeated = repeatedNames(layout.exhibits);
  return (
    <nav className={styles.list} aria-label="Trophies">
      {groupByTier(layout.exhibits).map(({ tier, exhibits }) => (
        <div key={tier} className={styles.group}>
          <h2>{TIER_TITLES[tier] ?? "Honours"}</h2>
          <ul>
            {exhibits.map((exhibit) => (
              <li key={exhibit.designId}>
                <button
                  type="button"
                  aria-pressed={exhibit.designId === selected}
                  onClick={() => setSelected(exhibit.designId)}
                >
                  <TrophyStill exhibit={exhibit} />
                  <span>
                    {exhibit.honourName}
                    {repeated.has(exhibit.honourName) && <small>{describeLabels(exhibit.labels)}</small>}
                  </span>
                  <strong>{exhibit.count}</strong>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function SelectedTrophy() {
  const { current } = useStage();
  if (!current) return null;
  return (
    <section className={styles.selected} aria-live="polite">
      <h2>{current.honourName}</h2>
      <p>
        {current.count} {current.count === 1 ? "title" : "titles"}
      </p>
      <ul>
        {current.labels.map((label) => (
          <li key={label}>{displayLabel(label)}</li>
        ))}
      </ul>
    </section>
  );
}
