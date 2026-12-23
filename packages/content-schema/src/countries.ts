/** Flag codes (ISO 3166, with the UK's nations) for the countries a champion can represent. */
export const FLAG_CODES = {
  Argentina: "ar",
  England: "gb-eng",
  France: "fr",
  Germany: "de",
  Ireland: "ie",
  Italy: "it",
  Norway: "no",
  Portugal: "pt",
  Russia: "ru",
  "Saudi Arabia": "sa",
  Serbia: "rs",
  Spain: "es",
  Switzerland: "ch",
  "United States": "us",
} as const;

export type FlagCode = (typeof FLAG_CODES)[keyof typeof FLAG_CODES];

export function flagCode(country: string): FlagCode | undefined {
  return Object.hasOwn(FLAG_CODES, country) ? FLAG_CODES[country as keyof typeof FLAG_CODES] : undefined;
}
