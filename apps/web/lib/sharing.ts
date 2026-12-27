/** The words used to describe a champion to search engines and in link previews. */
const honoursCount = (total: number) => `${total} ${total === 1 ? "honour" : "honours"}`;

export function profileDescription({
  displayName,
  summary,
  total,
}: {
  displayName: string;
  summary: string | null;
  total: number;
}): string {
  if (summary) return summary;
  return `${displayName}: ${honoursCount(total)}, listed with sources.`;
}

export function profileCardText(profile: {
  displayName: string;
  sportName: string;
  total: number;
  honours: { name: string; count: number }[];
}) {
  return {
    eyebrow: profile.sportName,
    title: profile.displayName,
    headline: honoursCount(profile.total),
    details: profile.honours
      .filter((honour) => honour.count > 0)
      .slice(0, 2)
      .map((honour) => `${honour.count} × ${honour.name}`),
  };
}
