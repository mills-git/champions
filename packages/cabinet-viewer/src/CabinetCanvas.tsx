import { CabinetScene } from "./CabinetScene";
import { CabinetViewer, type CabinetProps } from "./CabinetViewer";

export function CabinetCanvas(props: CabinetProps) {
  return <CabinetViewer {...props} Scene={CabinetScene} />;
}
