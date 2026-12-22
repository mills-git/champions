import type { PlacedExhibit } from "@champions/cabinet-layout";
import styles from "./InspectCard.module.css";

type Props = { exhibit: PlacedExhibit; touch: boolean; onClose: () => void };

export function InspectCard({ exhibit, touch, onClose }: Props) {
  return (
    <aside className={styles.card} aria-label={`${exhibit.honourName} details`}>
      <h2>{exhibit.honourName}</h2>
      <p className={styles.design}>{exhibit.designName}</p>
      <p className={styles.count}>
        {exhibit.count} {exhibit.count === 1 ? "title" : "titles"}
      </p>
      <ul className={styles.years}>
        {exhibit.labels.map((label) => (
          <li key={label}>{label.replace("-", "–")}</li>
        ))}
      </ul>
      <button type="button" onClick={onClose}>
        Back to the cabinet{!touch && " (Esc)"}
      </button>
    </aside>
  );
}
