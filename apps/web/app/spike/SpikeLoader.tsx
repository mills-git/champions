"use client";

import dynamic from "next/dynamic";

// three.js stays out of the server render and out of every other route's bundle.
const CabinetCanvas = dynamic(
  () => import("@champions/cabinet-viewer").then((m) => m.CabinetCanvas),
  {
    ssr: false,
    loading: () => <p style={{ padding: 24 }}>Opening the cabinet…</p>,
  },
);

export function SpikeLoader() {
  return <CabinetCanvas />;
}
