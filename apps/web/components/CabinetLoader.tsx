"use client";

import dynamic from "next/dynamic";
import { createContext, useContext, useState, useSyncExternalStore } from "react";
import { cabinetSummary, describeSummary } from "@champions/cabinet-layout";
import type { ExhibitWin, Layout, WinSlots } from "@champions/cabinet-viewer";
import { formatDate } from "@/lib/format-date";
import { PanelVideo } from "./PanelVideo";
import { TrophyStill } from "./TrophyStill";
import styles from "./CabinetLoader.module.css";

/** `dynamic` gives its loading screen no props, so the name and totals reach it this way. */
const Sign = createContext({ title: "", summary: "" });

/**
 * Shown from the first paint, while three.js downloads. Its large type is also what keeps the page's
 * largest paint from waiting for the 3D code.
 */
function Loading() {
  const { title, summary } = useContext(Sign);
  return (
    <div className={styles.loading}>
      <p className={styles.title}>{title}</p>
      <p className={styles.summary}>{summary}</p>
      <p className={styles.status}>Opening the cabinet…</p>
    </div>
  );
}

// three.js stays out of the server render and out of every other route's bundle.
const CabinetViewer = dynamic(() => import("@champions/cabinet-viewer").then((m) => m.CabinetViewer), {
  ssr: false,
  loading: Loading,
});

let webGl: boolean | undefined;

/** Asked once, because each try makes a new drawing context and browsers only allow a few. */
export function hasWebGl() {
  if (webGl === undefined) {
    try {
      webGl = !!document.createElement("canvas").getContext("webgl2");
    } catch {
      webGl = false;
    }
  }
  return webGl;
}

const SLOTS: WinSlots = {
  renderVideo: (video, exhibit) => <PanelVideo {...video} picture={<TrophyStill exhibit={exhibit} />} />,
  renderPicture: (exhibit) => <TrophyStill exhibit={exhibit} />,
  winHref: (win) => `/honours/${encodeURIComponent(win.honourId)}/${encodeURIComponent(win.label)}`,
  formatDate,
};

type Props = {
  layout: Layout;
  title: string;
  backHref: string;
  wins: Record<string, ExhibitWin[]>;
};

export function CabinetLoader({ layout, title, backHref, wins }: Props) {
  const supported = useSyncExternalStore(
    () => () => {},
    hasWebGl,
    () => true,
  );
  const [sign] = useState(() => ({ title, summary: describeSummary(cabinetSummary(layout)) }));
  if (!supported) {
    return (
      <main style={{ padding: 24 }}>
        <p>This device can't show the 3D cabinet.</p>
        <p>
          <a href={backHref}>See {title}&apos;s honours as a list</a>
        </p>
      </main>
    );
  }
  return (
    <Sign value={sign}>
      <CabinetViewer layout={layout} title={title} backHref={backHref} wins={wins} slots={SLOTS} />
    </Sign>
  );
}
