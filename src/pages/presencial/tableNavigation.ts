import type { Id } from "@/convex/_generated/dataModel";
export type TableScreen =
  | { kind: "home" }
  | { kind: "settings" }
  | { kind: "table" | "open"; key: string }
  | { kind: "comanda"; key: string; id: Id<"presencialComandas"> };
export function tableBack(screen: TableScreen): TableScreen {
  return screen.kind === "comanda" || screen.kind === "open"
    ? { kind: "table", key: screen.key }
    : { kind: "home" };
}
