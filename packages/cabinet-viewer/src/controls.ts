/** Key codes the viewer reacts to outside walking. The key handler and the help text both read these. */
export const KEYS = {
  next: "KeyN",
  previous: "KeyB",
  list: "KeyT",
  rooms: "KeyR",
  inspect: "KeyE",
  map: "KeyM",
  help: "KeyH",
  run: "ShiftLeft",
  jump: "Space",
  back: "Escape",
} as const;

export type ControlGroup = "Move" | "Look" | "Trophies" | "Close-up" | "Help";

export type Control = {
  group: ControlGroup;
  /** One entry per key cap, as shown on screen. */
  keys: readonly string[];
  /** How the keys are joined: "/" means any one of them works, " " means they are separate caps. */
  join: "or" | "set";
  /** Full wording, for the controls panel and the screen reader label. */
  action: string;
  /** Short wording for the always-visible strip. Leave out to keep the control off the strip. */
  short?: string;
  /** The key codes this entry documents, so tests can check the list covers every binding. */
  codes?: readonly string[];
  device: "keyboard" | "touch";
  state: "walking" | "inspecting";
};

export const CONTROLS: readonly Control[] = [
  {
    group: "Move",
    keys: ["W", "A", "S", "D"],
    join: "set",
    action: "Walk. The arrow keys work too.",
    short: "walk",
    device: "keyboard",
    state: "walking",
  },
  {
    group: "Move",
    keys: ["Shift"],
    join: "or",
    action: "Hold to run",
    short: "hold to run",
    codes: [KEYS.run, "ShiftRight"],
    device: "keyboard",
    state: "walking",
  },
  {
    group: "Move",
    keys: ["Space"],
    join: "or",
    action: "Jump",
    short: "jump",
    codes: [KEYS.jump],
    device: "keyboard",
    state: "walking",
  },
  {
    group: "Look",
    keys: ["Mouse"],
    join: "or",
    action: "Click and drag to look around. Press Esc to let go of the mouse.",
    short: "drag to look",
    device: "keyboard",
    state: "walking",
  },
  {
    group: "Look",
    keys: ["M"],
    join: "or",
    action: "Show or hide the map",
    codes: [KEYS.map],
    device: "keyboard",
    state: "walking",
  },
  {
    group: "Trophies",
    keys: ["N", "B"],
    join: "or",
    action: "Jump to the next or previous trophy",
    short: "next or previous trophy",
    codes: [KEYS.next, KEYS.previous],
    device: "keyboard",
    state: "walking",
  },
  {
    group: "Trophies",
    keys: ["T"],
    join: "or",
    action: "Open or close the trophy list",
    short: "list",
    codes: [KEYS.list],
    device: "keyboard",
    state: "walking",
  },
  {
    group: "Trophies",
    keys: ["R"],
    join: "or",
    action: "Jump to a room",
    short: "rooms",
    codes: [KEYS.rooms],
    device: "keyboard",
    state: "walking",
  },
  {
    group: "Close-up",
    keys: ["E"],
    join: "or",
    action: "Look closer at the trophy in front of you",
    short: "look closer",
    codes: [KEYS.inspect],
    device: "keyboard",
    state: "walking",
  },
  {
    group: "Close-up",
    keys: ["E", "Esc"],
    join: "or",
    action: "Leave the close-up",
    short: "back",
    codes: [KEYS.inspect, KEYS.back],
    device: "keyboard",
    state: "inspecting",
  },
  {
    group: "Close-up",
    keys: ["Drag", "←", "→"],
    join: "or",
    action: "Turn the trophy by dragging, or with the left and right arrow keys",
    short: "turn the trophy",
    device: "keyboard",
    state: "inspecting",
  },
  {
    group: "Close-up",
    keys: ["N", "B"],
    join: "or",
    action: "Move on to the next or previous trophy without leaving the close-up",
    short: "next or previous",
    codes: [KEYS.next, KEYS.previous],
    device: "keyboard",
    state: "inspecting",
  },
  {
    group: "Close-up",
    keys: ["W", "A", "S", "D"],
    join: "set",
    action: "Walk away from the close-up",
    short: "walk away",
    device: "keyboard",
    state: "inspecting",
  },
  {
    group: "Help",
    keys: ["?", "H"],
    join: "or",
    action: "Show or hide these controls",
    short: "all controls",
    codes: [KEYS.help],
    device: "keyboard",
    state: "walking",
  },
  {
    group: "Move",
    keys: ["Left thumb"],
    join: "or",
    action: "Drag on the left half of the screen to walk",
    short: "walk",
    device: "touch",
    state: "walking",
  },
  {
    group: "Move",
    keys: ["Left thumb"],
    join: "or",
    action: "Drag further, past the joystick's edge, to run",
    device: "touch",
    state: "walking",
  },
  {
    group: "Look",
    keys: ["Right thumb"],
    join: "or",
    action: "Drag on the right half of the screen to look around",
    short: "look",
    device: "touch",
    state: "walking",
  },
  {
    group: "Look",
    keys: ["Map"],
    join: "or",
    action: "Tap to show or hide the map",
    device: "touch",
    state: "walking",
  },
  {
    group: "Close-up",
    keys: ["Drag"],
    join: "or",
    action: "When looking closely at a trophy, drag to turn it",
    short: "turn the trophy",
    device: "touch",
    state: "inspecting",
  },
  {
    group: "Close-up",
    keys: ["‹", "›"],
    join: "or",
    action: "Tap the arrows to see the next or previous trophy",
    short: "next or previous",
    device: "touch",
    state: "inspecting",
  },
];

export type Situation = { touch: boolean; inspecting: boolean };

/** What the always-visible strip should say right now, in order. */
export function hintFor({ touch, inspecting }: Situation): Control[] {
  const device = touch ? "touch" : "keyboard";
  const state = inspecting ? "inspecting" : "walking";
  return CONTROLS.filter((c) => c.device === device && c.state === state && c.short);
}

/** Every control for a device, grouped for the panel. */
export function groupedControls(touch: boolean): { group: ControlGroup; controls: Control[] }[] {
  const device = touch ? "touch" : "keyboard";
  const groups = new Map<ControlGroup, Control[]>();
  for (const control of CONTROLS) {
    if (control.device !== device) continue;
    const list = groups.get(control.group) ?? [];
    list.push(control);
    groups.set(control.group, list);
  }
  return [...groups].map(([group, controls]) => ({ group, controls }));
}

/** The canvas label for screen readers, built from the same list so it cannot drift. */
export function canvasLabel(title: string): string {
  const spoken = groupedControls(false)
    .flatMap(({ controls }) => controls)
    .filter((c) => c.state === "walking")
    .map((c) => `${c.keys.join(c.join === "or" ? " or " : ", ")}: ${c.action.replace(/\.$/, "")}`)
    .join(". ");
  return `${title}'s trophy cabinet. ${spoken}.`;
}

/** True for the keys that open and close the controls panel. */
export function isHelpKey(event: { code: string; key: string }): boolean {
  return event.code === KEYS.help || event.key === "?";
}

/** Keys that are only part of a shortcut or are moving focus, so they are not a press to skip with. */
const NOT_A_PRESS = /^(Tab|Shift|Control|Alt|AltGraph|Meta|CapsLock|F\d{1,2})$/;

/** True for the keys that end the opening walk-in: any of them, short of a browser shortcut. */
export function skipsIntro(event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): boolean {
  return !(event.ctrlKey || event.metaKey || event.altKey) && !NOT_A_PRESS.test(event.key);
}
