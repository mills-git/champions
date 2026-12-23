import { trophyStillKey, type ExhibitInput } from "@champions/cabinet-layout";

/** A trophy's still picture, or a plain outline where none has been rendered. */
export function TrophyPicture({ src }: { src: string | null }) {
  if (src) return <img src={src} alt="" width={480} height={560} loading="lazy" />;
  return (
    <svg viewBox="0 0 48 56" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M14 8h20v12a10 10 0 0 1-20 0zM14 12H7a8 8 0 0 0 8 10M34 12h7a8 8 0 0 1-8 10M24 30v12M14 48h20v-6H14z" />
    </svg>
  );
}

export function TrophyStill({ exhibit }: { exhibit: ExhibitInput | undefined }) {
  return <TrophyPicture src={exhibit?.model ? trophyStillKey(exhibit.model.lod0.url) : null} />;
}
