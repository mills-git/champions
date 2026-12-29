import { hintFor, type Control, type Situation } from "./controls";
import styles from "./ControlsHint.module.css";

function Keys({ control }: { control: Control }) {
  return (
    <>
      {control.keys.map((key, index) => (
        <span key={key}>
          {index > 0 && control.join === "or" && <span aria-hidden> / </span>}
          <kbd>{key}</kbd>
        </span>
      ))}
    </>
  );
}

/** A quiet reminder of the controls that apply right now. The screen reader label already covers them. */
export function ControlsHint({ touch, inspecting }: Situation) {
  const controls = hintFor({ touch, inspecting });
  return (
    // Keyed so it brightens again whenever the situation changes.
    <ul
      className={[styles.hint, inspecting && styles.aside, touch && styles.touch].filter(Boolean).join(" ")}
      key={`${touch}-${inspecting}`}
      aria-hidden
    >
      {controls.map((control) => (
        <li key={control.short}>
          <Keys control={control} /> {control.short}
        </li>
      ))}
    </ul>
  );
}
