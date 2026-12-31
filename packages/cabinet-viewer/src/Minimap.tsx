import { useEffect, useMemo, type RefObject } from "react";
import { floorPlan, type Layout, type Waypoint } from "@champions/cabinet-layout";
import styles from "./Minimap.module.css";

/** The largest the plan is drawn, in pixels. Smaller screens scale it down. */
const BOX = { width: 100, height: 240 };

export type Follow = RefObject<((visitor: Waypoint) => void) | null>;

type Props = {
  layout: Layout;
  open: boolean;
  touch: boolean;
  onToggle: () => void;
  /** Where the visitor is when the plan opens. */
  position: RefObject<Waypoint>;
  /** Filled in while the plan is open, to be called as the visitor moves. */
  follow: Follow;
};

export function Minimap({ open, touch, onToggle, ...plan }: Props) {
  return (
    <div className={styles.minimap}>
      <button type="button" className={styles.toggle} aria-keyshortcuts="M" aria-pressed={open} onClick={onToggle}>
        Map {!touch && <kbd>M</kbd>}
      </button>
      {open && <Plan {...plan} />}
    </div>
  );
}

function Plan({ layout, position, follow }: Pick<Props, "layout" | "position" | "follow">) {
  const plan = useMemo(() => floorPlan(layout, BOX), [layout]);
  const arrow = useMemo(() => ({ current: null as SVGPathElement | null }), []);

  /** The visitor moves every frame, so the arrow is moved directly rather than through React state. */
  useEffect(() => {
    const move = (visitor: Waypoint) => {
      const { x, y, angle } = plan.locate(visitor);
      arrow.current?.setAttribute("transform", `translate(${x} ${y}) rotate(${angle})`);
    };
    follow.current = move;
    move(position.current);
    return () => {
      follow.current = null;
    };
  }, [arrow, follow, plan, position]);

  return (
    <svg
      className={styles.plan}
      width={plan.width}
      height={plan.height}
      viewBox={`0 0 ${plan.width} ${plan.height}`}
      role="img"
      aria-label="Map of the cabinet, with the entrance at the bottom and an arrow showing where you are"
    >
      {plan.stands.map((stand, index) => (
        <rect key={index} className={styles.stand} {...stand} />
      ))}
      {plan.walls.map(({ from, to }, index) => (
        <line key={index} className={styles.wall} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
      ))}
      <path
        ref={(node) => {
          arrow.current = node;
        }}
        className={styles.arrow}
        d="M0 -8 L6 6 L0 3 L-6 6 Z"
      />
    </svg>
  );
}
