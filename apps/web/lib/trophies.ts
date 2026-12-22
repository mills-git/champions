type Listed = { honourName: string; tier: number };

/** Trophies under their tier, most important first, keeping the order of the stands within each. */
export function groupByTier<T extends Listed>(exhibits: T[]) {
  const tiers = [...new Set(exhibits.map((exhibit) => exhibit.tier))].sort((a, b) => a - b);
  return tiers.map((tier) => ({ tier, exhibits: exhibits.filter((exhibit) => exhibit.tier === tier) }));
}

/** An honour whose trophy was redesigned has a stand for each design, so its name alone is ambiguous. */
export function repeatedNames(exhibits: Listed[]) {
  const names = exhibits.map((exhibit) => exhibit.honourName);
  return new Set(names.filter((name, index) => names.indexOf(name) !== index));
}
