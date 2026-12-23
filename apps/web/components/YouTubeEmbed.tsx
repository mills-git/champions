type Props = { youtubeId: string; title: string; channel: string; autoPlay?: boolean };

/**
 * The privacy-enhanced YouTube player, loaded lazily. The ID is validated as 11 characters of
 * `[\w-]` when content loads, so nothing else can reach the `src`. The link below is there for
 * when the owner removes the video or turns embedding off. Swap in a click-to-load facade here
 * if the site later needs to avoid contacting YouTube until someone presses play.
 */
export function YouTubeEmbed({ youtubeId, title, channel, autoPlay }: Props) {
  return (
    <figure style={{ margin: 0 }}>
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${youtubeId}${autoPlay ? "?autoplay=1" : ""}`}
        title={`${title} (${channel})`}
        loading="lazy"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        style={{ width: "100%", aspectRatio: "16 / 9", border: 0, borderRadius: 8 }}
      />
      <figcaption>
        {title}, {channel}.{" "}
        <a href={`https://www.youtube.com/watch?v=${youtubeId}`} rel="noreferrer">
          Watch on YouTube
        </a>
      </figcaption>
    </figure>
  );
}
