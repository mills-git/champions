import { useEffect, useState } from "react";
import { RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture } from "three";
import type { Tier } from "@champions/cabinet-layout";

type SurfaceName = "walnut" | "stone" | "plaster";
type MapName = "map" | "normalMap" | "roughnessMap";
export type SurfaceMaps = Record<SurfaceName, Partial<Record<MapName, Texture>>>;

/** Photographed CC0 surfaces, named after their content. docs/legal/surfaces.md says where each came from. */
const FILES: Record<512 | 1024, Record<SurfaceName, Partial<Record<MapName, string>>>> = {
  512: {
    walnut: {
      map: "/surfaces/walnut-colour-512.b9ae3ad246df.webp",
      normalMap: "/surfaces/walnut-normal-512.8dd70392c799.webp",
      roughnessMap: "/surfaces/walnut-arm-512.9370deeb6e4b.webp",
    },
    stone: {
      map: "/surfaces/stone-colour-512.db78332e19ba.webp",
      normalMap: "/surfaces/stone-normal-512.38d60507ed11.webp",
      roughnessMap: "/surfaces/stone-arm-512.fa37fb2ba7bf.webp",
    },
    plaster: { normalMap: "/surfaces/plaster-normal-512.668c02da6518.webp" },
  },
  1024: {
    walnut: {
      map: "/surfaces/walnut-colour-1024.a5568c0202ed.webp",
      normalMap: "/surfaces/walnut-normal-1024.632b4f726488.webp",
      roughnessMap: "/surfaces/walnut-arm-1024.d30a921b73e1.webp",
    },
    stone: {
      map: "/surfaces/stone-colour-1024.f63f5eb7e259.webp",
      normalMap: "/surfaces/stone-normal-1024.8aa3da8e4941.webp",
      roughnessMap: "/surfaces/stone-arm-1024.5dc8134404a1.webp",
    },
    plaster: { normalMap: "/surfaces/plaster-normal-1024.cf7cae513916.webp" },
  },
};

const TEXTURE_SIZE: Record<Tier, 512 | 1024> = { low: 512, mid: 1024, desktop: 1024 };
/** Keeps floorboards and stone sharp when seen at a low angle. */
const ANISOTROPY: Record<Tier, number> = { low: 1, mid: 4, desktop: 8 };

async function loadSurfaces(tier: Tier): Promise<SurfaceMaps> {
  const loader = new TextureLoader();
  const maps: SurfaceMaps = { walnut: {}, stone: {}, plaster: {} };
  const files = Object.entries(FILES[TEXTURE_SIZE[tier]]) as [SurfaceName, Partial<Record<MapName, string>>][];
  await Promise.all(
    files.flatMap(([surface, urls]) =>
      (Object.entries(urls) as [MapName, string][]).map(async ([name, url]) => {
        const texture = await loader.loadAsync(url);
        texture.wrapS = texture.wrapT = RepeatWrapping;
        texture.anisotropy = ANISOTROPY[tier];
        if (name === "map") texture.colorSpace = SRGBColorSpace;
        maps[surface][name] = texture;
      }),
    ),
  );
  return maps;
}

function dispose(maps: SurfaceMaps) {
  for (const surface of Object.values(maps)) for (const texture of Object.values(surface)) texture.dispose();
}

/** Null until every photograph has arrived, or for good if one can't be loaded. The room uses plain colours then. */
export function useSurfaces(tier: Tier): SurfaceMaps | null {
  const [maps, setMaps] = useState<SurfaceMaps | null>(null);
  useEffect(() => {
    let current = true;
    let loaded: SurfaceMaps | null = null;
    loadSurfaces(tier).then(
      (result) => {
        if (!current) return dispose(result);
        loaded = result;
        setMaps(result);
      },
      (error: unknown) => console.warn("The hall's surfaces could not be loaded", error),
    );
    return () => {
      current = false;
      if (loaded) dispose(loaded);
    };
  }, [tier]);
  return maps;
}
