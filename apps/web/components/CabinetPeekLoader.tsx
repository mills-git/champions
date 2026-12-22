"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { buildLayout, type ExhibitInput } from "@champions/cabinet-layout";
import { hasWebGl } from "./CabinetLoader";
import styles from "./CabinetPreview.module.css";

// three.js is fetched only when someone asks to look inside.
const CabinetPeek = dynamic(() => import("@champions/cabinet-viewer").then((m) => m.CabinetPeek), {
  ssr: false,
  loading: () => <p className={styles.more}>Opening the cabinet…</p>,
});

type Props = {
  exhibits: ExhibitInput[];
  title: string;
  cabinetHref: string;
  /** The still pictures, shown until the room is opened. */
  children: ReactNode;
};

export function CabinetPeekLoader({ exhibits, title, cabinetHref, children }: Props) {
  const [open, setOpen] = useState(false);
  const wasOpen = useRef(false);
  const button = useRef<HTMLButtonElement>(null);
  // False on the server, so without JavaScript there is no button that does nothing.
  const supported = useSyncExternalStore(
    () => () => {},
    hasWebGl,
    () => false,
  );
  const layout = useMemo(() => (open ? buildLayout(exhibits) : null), [open, exhibits]);

  // Closing puts keyboard users back where they started.
  useEffect(() => {
    if (!open && wasOpen.current) button.current?.focus();
    wasOpen.current = open;
  }, [open]);

  if (layout) {
    return (
      <CabinetPeek
        layout={layout}
        title={title}
        fullViewerHref={(designId) =>
          designId ? `${cabinetHref}?trophy=${encodeURIComponent(designId)}` : cabinetHref
        }
        onClose={() => setOpen(false)}
      />
    );
  }
  return (
    <>
      {children}
      {supported && (
        <button ref={button} type="button" className={styles.look} onClick={() => setOpen(true)}>
          Look inside
        </button>
      )}
    </>
  );
}
