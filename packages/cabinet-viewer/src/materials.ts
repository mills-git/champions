import { MeshStandardMaterial, type Material } from "three";

// The shared library every trophy uses, so that different sources look like one family.
export const gold = new MeshStandardMaterial({
  color: "#e9b949",
  metalness: 1,
  roughness: 0.16,
});

export const silver = new MeshStandardMaterial({
  color: "#dfe3ea",
  metalness: 1,
  roughness: 0.2,
});

export const enamel = new MeshStandardMaterial({
  color: "#0a1c4a",
  metalness: 0.2,
  roughness: 0.08,
});

/** Only stand-ins use this. Pipeline models stay within gold, silver and enamel. */
export const bronze = new MeshStandardMaterial({
  color: "#d0945e",
  metalness: 1,
  roughness: 0.3,
});

/** Only the jacket stand-in uses this. */
export const jacketGreen = new MeshStandardMaterial({
  color: "#1f5e3a",
  metalness: 0,
  roughness: 0.75,
});

export const plinth = new MeshStandardMaterial({
  color: "#0b1a3d",
  metalness: 0.3,
  roughness: 0.35,
});

/** Pipeline files name their materials, and the viewer swaps in these by name. */
export const LIBRARY: Record<string, Material> = { gold, silver, enamel };
