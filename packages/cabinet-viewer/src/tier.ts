import type { Tier } from "@champions/cabinet-layout";

export { TIER_BUDGETS, type Tier, type TierBudget } from "@champions/cabinet-layout";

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
