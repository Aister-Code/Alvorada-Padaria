export function operationalUnitLabel(unit: string) {
  if (unit === "matriz" || unit === "alvorada-01") return "Matriz";
  if (["filial", "filial-1", "alvorada-02"].includes(unit)) return "Filial";
  return unit
    .replace(/[-_]+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}
