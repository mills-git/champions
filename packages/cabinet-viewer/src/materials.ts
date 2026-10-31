import { MeshStandardMaterial } from "three";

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
  color: "#10307a",
  metalness: 0.2,
  roughness: 0.08,
});
