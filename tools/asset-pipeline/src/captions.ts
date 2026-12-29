import type { Content, TrophyAsset } from "@champions/content-schema";

export interface CaptionedModel {
  asset: TrophyAsset;
  /** Competition, design, sport, then the model's id and review status. */
  lines: string[];
}

type CaptionContent = Pick<Content, "honours" | "sports">;

/** A renamed competition is captioned with the name it goes by now, or went by last. */
function currentName(names: Content["honours"][number]["names"]): string {
  return (names.find((n) => n.toYear === undefined) ?? names[names.length - 1]!).name;
}

export function captionModels(assets: TrophyAsset[], content: CaptionContent): CaptionedModel[] {
  const sports = new Map(content.sports.map((sport) => [sport.id, sport.name]));
  const designs = new Map(
    content.honours.flatMap((honour) => honour.designs.map((design) => [design.id, { honour, design }] as const)),
  );
  return assets.map((asset) => {
    const match = designs.get(asset.design);
    if (!match) throw new Error(`${asset.design} has no matching trophy design in content/honours`);
    const { honour, design } = match;
    return {
      asset,
      lines: [
        currentName(honour.names),
        design.name,
        sports.get(honour.sport) ?? honour.sport,
        `${asset.design} · ${asset.status}`,
      ],
    };
  });
}
