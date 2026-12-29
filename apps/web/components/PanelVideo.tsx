"use client";

import { useRef, type ComponentProps } from "react";
import { YouTubeEmbed } from "./YouTubeEmbed";

/** The video in the cabinet's panel. On a short screen it can start partly below the fold, so scroll it into view. */
export function PanelVideo(video: Omit<ComponentProps<typeof YouTubeEmbed>, "onPlay">) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box}>
      <YouTubeEmbed {...video} onPlay={() => box.current?.scrollIntoView({ block: "nearest" })} />
    </div>
  );
}
