import type { ReactNode } from "react";
import { CatalogReadingSurface } from "@/pages/catalog/page";
import type { InterfaceScale } from "./InterfaceScalePopover";

export function OperationalReadingSurface({
  children,
  scale,
}: {
  children: ReactNode;
  scale?: InterfaceScale;
}) {
  return (
    <CatalogReadingSurface
      scaleFactor={
        scale ? { small: "0.94", normal: "1", large: "1.08" }[scale] : undefined
      }
    >
      {children}
    </CatalogReadingSurface>
  );
}
