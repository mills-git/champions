"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { readTier } from "@champions/cabinet-layout";
import styles from "./HeroCanvasLoader.module.css";

// three.js loads only after the page is idle, so it never delays the headline.
const HeroTrophies = dynamic(() => import("@champions/cabinet-viewer").then((m) => m.HeroTrophies), { ssr: false });

export type HeroPoster = { src: string; width: number; height: number };

/**
 * Live 3D is for desktops. Phones and tablets keep the still image: three.js costs them more
 * loading time than spinning trophies are worth on the first screen.
 */
function wantsLive3d() {
  const tier = readTier();
  if (tier === "low") return false;
  if (tier !== "desktop" && window.matchMedia("(pointer: coarse)").matches) return false;
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

/**
 * The still image is part of the page, so every visitor sees trophies straight away. Desktops
 * then load the live trophies behind it and fade across once every model has loaded. Without a
 * still (the asset pipeline hasn't been run), the live view shows as soon as it starts.
 */
export function HeroCanvasLoader({
  className,
  models,
  poster,
}: {
  className?: string;
  models: Record<string, string>;
  poster?: HeroPoster;
}) {
  const [loadLive, setLoadLive] = useState(false);
  const [liveReady, setLiveReady] = useState(false);
  const onReady = useCallback(() => setLiveReady(true), []);
  const showLive = liveReady || !poster;

  useEffect(() => {
    if (!wantsLive3d()) return;
    if ("requestIdleCallback" in window) {
      const handle = window.requestIdleCallback(() => setLoadLive(true), { timeout: 2500 });
      return () => window.cancelIdleCallback(handle);
    }
    const handle = setTimeout(() => setLoadLive(true), 1200);
    return () => clearTimeout(handle);
  }, []);

  return (
    <div className={className} aria-hidden>
      {poster && (
        <img
          src={poster.src}
          width={poster.width}
          height={poster.height}
          alt=""
          fetchPriority="high"
          className={styles.layer}
          data-hidden={showLive}
        />
      )}
      {loadLive && (
        <div className={styles.layer} data-hidden={!showLive}>
          <HeroTrophies models={models} onReady={onReady} />
        </div>
      )}
    </div>
  );
}
