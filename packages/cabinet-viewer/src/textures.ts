import { CanvasTexture, SRGBColorSpace } from "three";

export function canvasTexture(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function radialTexture(inner: string, outer: string) {
  return canvasTexture(256, 256, (context) => {
    const gradient = context.createRadialGradient(128, 128, 0, 128, 128, 128);
    gradient.addColorStop(0, inner);
    gradient.addColorStop(1, outer);
    context.fillStyle = gradient;
    context.fillRect(0, 0, 256, 256);
  });
}

/** Stands in for a baked lightmap: bright where the trim washes the wall, falling off upward. */
export function wallTexture() {
  return canvasTexture(4, 256, (context) => {
    const gradient = context.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, "#0b1838");
    gradient.addColorStop(0.1, "#1c2f66");
    gradient.addColorStop(0.55, "#0f2050");
    gradient.addColorStop(1, "#16275a");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 4, 256);
  });
}

export function fitText(
  context: CanvasRenderingContext2D,
  text: string,
  font: (size: number) => string,
  size: number,
  maxWidth: number,
) {
  let fitted = size;
  context.font = font(fitted);
  while (context.measureText(text).width > maxWidth && fitted > 12) {
    fitted -= 2;
    context.font = font(fitted);
  }
}

/** The name over the first doorway, with the cabinet's totals under it. */
export function entranceTexture(name: string, line: string) {
  return canvasTexture(1024, 256, (context) => {
    context.fillStyle = "#060d20";
    context.fillRect(0, 0, 1024, 256);
    context.strokeStyle = "#e9b949";
    context.lineWidth = 6;
    context.strokeRect(12, 12, 1000, 232);
    context.textAlign = "center";
    context.fillStyle = "#e9b949";
    fitText(context, name, (size) => `600 ${size}px Georgia, serif`, 104, 940);
    context.fillText(name, 512, 138);
    context.fillStyle = "#c9c4b4";
    fitText(context, line, (size) => `${size}px system-ui, sans-serif`, 48, 940);
    context.fillText(line, 512, 208);
  });
}

export function labelTexture(title: string, lines: string[]) {
  return canvasTexture(512, 128, (context) => {
    context.fillStyle = "#060d20";
    context.fillRect(0, 0, 512, 128);
    context.strokeStyle = "#e9b949";
    context.lineWidth = 3;
    context.strokeRect(6, 6, 500, 116);
    context.textAlign = "center";
    context.fillStyle = "#e9b949";
    fitText(context, title, (size) => `600 ${size}px Georgia, serif`, 36, 470);
    context.fillText(title, 256, 52);
    context.fillStyle = "#c9c4b4";
    lines.forEach((line, index) => {
      fitText(context, line, (size) => `${size}px system-ui, sans-serif`, 22, 470);
      context.fillText(line, 256, 84 + index * 26);
    });
  });
}
