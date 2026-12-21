import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { TIER_BUDGETS, type Tier } from "@champions/cabinet-layout";

const WARMUP_SECONDS = 3;

/** Writes straight to the DOM once a second, so measuring doesn't cause React renders. */
export function StatsProbe({ tier, output }: { tier: Tier; output: RefObject<HTMLPreElement | null> }) {
  const elapsed = useRef(0);
  const windowTime = useRef(0);
  const frames = useRef(0);
  const worst = useRef(Infinity);

  useFrame(({ gl }, delta) => {
    elapsed.current += delta;
    windowTime.current += delta;
    frames.current += 1;
    if (windowTime.current < 1) return;

    const fps = frames.current / windowTime.current;
    if (elapsed.current > WARMUP_SECONDS) worst.current = Math.min(worst.current, fps);
    windowTime.current = 0;
    frames.current = 0;

    if (!output.current) return;
    const budget = TIER_BUDGETS[tier];
    const { calls, triangles } = gl.info.render;
    const worstText = Number.isFinite(worst.current) ? worst.current.toFixed(0) : "-";
    const minutes = Math.floor(elapsed.current / 60);
    const seconds = Math.floor(elapsed.current % 60)
      .toString()
      .padStart(2, "0");
    output.current.textContent = [
      `tier ${tier}  ${minutes}:${seconds}`,
      `fps ${fps.toFixed(0)}  worst ${worstText}  target ${budget.fps}`,
      `draws ${calls}/${budget.drawCalls}`,
      `tris ${triangles}/${budget.triangles}`,
      `textures ${gl.info.memory.textures}  dpr ${gl.getPixelRatio().toFixed(2)}`,
    ].join("\n");
  });

  return null;
}
