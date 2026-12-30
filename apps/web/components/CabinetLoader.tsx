"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import type { ExhibitWin, Layout, WinSlots } from "@champions/cabinet-viewer";
import { formatDate } from "@/lib/format-date";
import { PanelVideo } from "./PanelVideo";
import { TrophyStill } from "./TrophyStill";

const loading = () => <p style={{ padding: 24 }}>Opening the cabinet…</p>;

// three.js stays out of the server render and out of every other route's bundle.
const CANVASES = {
  v1: dynamic(() => import("@champions/cabinet-viewer").then((m) => m.CabinetCanvas), { ssr: false, loading }),
  v2: dynamic(() => import("@champions/cabinet-viewer").then((m) => m.CabinetCanvasV2), { ssr: false, loading }),
};

/** "v2" is the trophy hall, which visitors see. "v1" is the first cabinet, kept at `/cabinet/v1`. */
export type CabinetVersion = keyof typeof CANVASES;

export function hasWebGl() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

const SLOTS: WinSlots = {
  renderVideo: (video, exhibit) => <PanelVideo {...video} picture={<TrophyStill exhibit={exhibit} />} />,
  winHref: (win) => `/honours/${encodeURIComponent(win.honourId)}/${encodeURIComponent(win.label)}`,
  formatDate,
};

type Props = {
  layout: Layout;
  title: string;
  backHref: string;
  wins: Record<string, ExhibitWin[]>;
  version: CabinetVersion;
};

export function CabinetLoader({ layout, title, backHref, wins, version }: Props) {
  const supported = useSyncExternalStore(
    () => () => {},
    hasWebGl,
    () => true,
  );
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
  const Canvas = CANVASES[version];
  return <Canvas layout={layout} title={title} backHref={backHref} wins={wins} slots={SLOTS} />;
}
