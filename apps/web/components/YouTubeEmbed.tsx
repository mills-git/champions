"use client";

import { useState, type ReactNode } from "react";
import styles from "./YouTubeEmbed.module.css";

type Props = {
  youtubeId: string;
  title: string;
  channel: string;
  /** Our own picture of the trophy. A YouTube thumbnail would contact Google before the click. */
  picture: ReactNode;
  onPlay?: () => void;
};

/** The button that started the player is gone, so hand it the keyboard. The panel does its own scrolling. */
const takeFocus = (player: HTMLIFrameElement | null) => player?.focus({ preventScroll: true });

/**
 * A poster of our own, swapped for the privacy-enhanced YouTube player only when pressed. The ID is
 * validated as 11 characters of `[\w-]` when content loads, so nothing else can reach the `src`. The
 * link below is there for when the owner removes the video or turns embedding off.
 */
export function YouTubeEmbed({ youtubeId, title, channel, picture, onPlay }: Props) {
  const [playing, setPlaying] = useState(false);
  const play = () => {
    setPlaying(true);
    onPlay?.();
  };
  return (
    <figure className={styles.video}>
      <div className={styles.frame}>
        {playing ? (
          <iframe
            ref={takeFocus}
            className={styles.player}
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1`}
            title={`${title} (${channel})`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button type="button" className={styles.poster} onClick={play}>
            <span className={styles.picture} aria-hidden>
              {picture}
            </span>
            <span className={styles.words}>
              <span className={styles.title}>
                <span className={styles.hidden}>Play </span>
                {title}
              </span>
              <span className={styles.mark} aria-hidden>
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </span>
              <span className={styles.channel}>{channel} · Plays from YouTube</span>
            </span>
          </button>
        )}
      </div>
      <figcaption className={styles.caption}>
        <a href={`https://www.youtube.com/watch?v=${youtubeId}`} rel="noreferrer">
          Watch on YouTube
        </a>
      </figcaption>
    </figure>
  );
}
