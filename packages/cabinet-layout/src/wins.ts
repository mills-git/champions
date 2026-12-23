export type WinVideo = { youtubeId: string; title: string; channel: string };

/** One win on a stand, with what the close-up can show about it. */
export type ExhibitWin = {
  winId: string;
  honourId: string;
  label: string;
  /** The competition's name that year, such as "European Cup" for 1956. */
  nameAtTime: string;
  /** The day it was decided, as an ISO date, where known. */
  endOn: string | null;
  result: string;
  status: string;
  note: string | null;
  /** A player's team, when the trophy was won as part of one. */
  through: string | null;
  /** The players recorded for a team's win. */
  players: string[];
  highlights: WinVideo[];
};

/** The year a close-up opens on: the latest with something to watch, else the latest. Wins run oldest first. */
export function defaultWin(wins: ExhibitWin[]): ExhibitWin | undefined {
  return [...wins].reverse().find((win) => win.highlights.length > 0) ?? wins[wins.length - 1];
}
