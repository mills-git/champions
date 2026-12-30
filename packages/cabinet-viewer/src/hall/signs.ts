import type { Tier } from "@champions/cabinet-layout";
import { canvasTexture, fitText } from "../textures";

const SERIF = (size: number) => `600 ${size}px Georgia, "Times New Roman", serif`;
const SANS = (size: number) => `600 ${size}px system-ui, sans-serif`;

/** Pixels per plaque unit. Phones with little memory get half the detail. */
const SCALE: Record<Tier, number> = { low: 1, mid: 2, desktop: 2 };
/** Keeps lettering sharp on stands seen from the side. */
const ANISOTROPY = 8;

/** Fine horizontal strokes, from a fixed sequence so a plaque always looks the same. */
function brushedBrass(context: CanvasRenderingContext2D, width: number, height: number) {
  const base = context.createLinearGradient(0, 0, width, height);
  base.addColorStop(0, "#b98a3f");
  base.addColorStop(0.35, "#dcb468");
  base.addColorStop(0.6, "#c79a4c");
  base.addColorStop(1, "#a87a34");
  context.fillStyle = base;
  context.fillRect(0, 0, width, height);
  for (let y = 0, seed = 7; y < height; y++) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    context.fillStyle = seed % 2 === 0 ? "rgba(255,240,200,0.06)" : "rgba(60,35,5,0.07)";
    context.fillRect(0, y, width, 1);
  }
}

/** Letters cut into metal: dark, with light catching the lower edge. */
function engrave(context: CanvasRenderingContext2D, text: string, x: number, y: number) {
  context.fillStyle = "rgba(255,238,196,0.65)";
  context.fillText(text, x, y + 1.2);
  context.fillStyle = "#2b1a07";
  context.fillText(text, x, y);
}

function engravedFrame(context: CanvasRenderingContext2D, width: number, height: number) {
  for (const [inset, line] of [
    [9, 2.4],
    [14, 0.9],
  ] as const) {
    context.lineWidth = line;
    context.strokeStyle = "rgba(255,238,196,0.55)";
    context.strokeRect(inset, inset + 1, width - inset * 2, height - inset * 2);
    context.strokeStyle = "#4a2f10";
    context.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
  }
}

/** An engraved brass plate with a title and, optionally, a line below it. The size is in plaque units. */
export function plaqueTexture(title: string, line: string | null, width: number, height: number, tier: Tier) {
  const scale = SCALE[tier];
  const texture = canvasTexture(width * scale, height * scale, (context) => {
    context.scale(scale, scale);
    brushedBrass(context, width, height);
    engravedFrame(context, width, height);
    context.textAlign = "center";
    context.textBaseline = "middle";
    const room = width - 56;
    fitText(context, title, SERIF, line ? 40 : height * 0.52, room);
    engrave(context, title, width / 2, line ? height * 0.38 : height * 0.52);
    if (!line) return;
    fitText(context, line, SANS, 25, room);
    engrave(context, line, width / 2, height * 0.71);
  });
  texture.anisotropy = ANISOTROPY;
  return texture;
}

/** Raised brass letters for the wall over the entrance: the name, a rule and the totals, on nothing. */
export function letteringTexture(name: string, line: string) {
  const texture = canvasTexture(2048, 512, (context) => {
    const brass = (top: number, bottom: number) => {
      const gradient = context.createLinearGradient(0, top, 0, bottom);
      gradient.addColorStop(0, "#fff0c4");
      gradient.addColorStop(0.45, "#e2b65f");
      gradient.addColorStop(0.55, "#bf8c38");
      gradient.addColorStop(1, "#e9c375");
      return gradient;
    };
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.shadowColor = "rgba(0,0,0,0.65)";
    context.shadowBlur = 14;
    context.shadowOffsetY = 12;
    fitText(context, name, SERIF, 250, 1960);
    context.fillStyle = brass(70, 310);
    context.fillText(name, 1024, 190);
    context.shadowOffsetY = 5;
    context.shadowBlur = 6;
    context.fillStyle = brass(350, 358);
    context.fillRect(724, 350, 600, 6);
    fitText(context, line, SANS, 84, 1960);
    context.fillStyle = "#f0d9a4";
    context.fillText(line, 1024, 432);
  });
  texture.anisotropy = ANISOTROPY;
  return texture;
}
