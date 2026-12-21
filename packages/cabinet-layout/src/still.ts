/** A trophy's still image sits beside its model and shares its content hash, so the model's path gives the image's. */
export function trophyStillKey(lod0Key: string) {
  return lod0Key.replace(/\.lod0\.glb$/, ".webp");
}
