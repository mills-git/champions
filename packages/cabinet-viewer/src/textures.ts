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
