export type Tier = "low" | "mid" | "desktop";

export type TierBudget = {
  fps: number;
  triangles: number;
  drawCalls: number;
  textureMemoryMb: number;
  dpr: number;
};

export const TIER_BUDGETS: Record<Tier, TierBudget> = {
  low: { fps: 30, triangles: 100_000, drawCalls: 80, textureMemoryMb: 96, dpr: 1.25 },
  mid: { fps: 30, triangles: 250_000, drawCalls: 120, textureMemoryMb: 192, dpr: 1.5 },
  desktop: { fps: 60, triangles: 1_000_000, drawCalls: 300, textureMemoryMb: 512, dpr: 2 },
};

export type DeviceSignals = {
  isTouch: boolean;
  /** Undefined on Safari and Firefox, which don't expose it. */
  deviceMemoryGb?: number;
  cores: number;
};

export function detectTier({ isTouch, deviceMemoryGb, cores }: DeviceSignals): Tier {
  if (!isTouch) return "desktop";
  if ((deviceMemoryGb !== undefined && deviceMemoryGb <= 3) || cores <= 4) return "low";
  return "mid";
}

function isTier(value: string | null): value is Tier {
  return value === "low" || value === "mid" || value === "desktop";
}

/** Reads the current browser. `?tier=low` forces a tier for testing. */
export function readTier(): Tier {
  const override = new URLSearchParams(window.location.search).get("tier");
  if (isTier(override)) return override;
  return detectTier({
    isTouch: window.matchMedia("(pointer: coarse)").matches,
    deviceMemoryGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    cores: navigator.hardwareConcurrency,
  });
}
