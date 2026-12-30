import { CabinetViewer, type CabinetProps } from "./CabinetViewer";
import { HallScene } from "./hall/HallScene";

/** The trophy hall: the same cabinet and controls as `CabinetCanvas`, in a different room. */
export function CabinetCanvasV2(props: CabinetProps) {
  return <CabinetViewer {...props} Scene={HallScene} />;
}
