"use client";

import { useState } from "react";
import { YouTubeEmbed } from "./YouTubeEmbed";
import styles from "./PanelVideo.module.css";

type Props = { youtubeId: string; title: string; channel: string };

/** On a short screen the player can start partly below the panel's fold, so scroll all of it into view. */
const bringIntoView = (player: HTMLDivElement | null) => player?.scrollIntoView({ block: "nearest" });

/** A play button that fetches the player only when pressed, so browsing years never contacts YouTube. */
export function PanelVideo(video: Props) {
  const [playing, setPlaying] = useState(false);
  if (playing)
    return (
      <div ref={bringIntoView}>
        <YouTubeEmbed {...video} autoPlay />
      </div>
    );
  return (
    <button type="button" className={styles.play} onClick={() => setPlaying(true)}>
      <span aria-hidden>▶</span> Play highlights
      <small>
        {video.title}, {video.channel}
      </small>
    </button>
  );
}
