import { expect, it } from "vitest";
import {
  pendingToday,
  pendingQueryFilters,
  pendingFilterChips,
  removePendingFilter,
  type PendingFilterSelection,
} from "./pendingFilterPresentation";
const base: PendingFilterSelection = {
  unit: "matriz",
  view: "sector",
  urgent: false,
  filters: {},
};
it("DEC629 Hoje usa Manaus e não muda o dia à meia-noite UTC", () => {
  expect(pendingToday(new Date("2026-11-19T02:30:00Z"))).toBe("2026-11-18");
  expect(
    pendingQueryFilters({ ...base, period: "today" }, "active", "2026-11-18"),
  ).toMatchObject({ from: "2026-11-18", through: "2026-11-18" });
});
it("DEC629 sete dias incluem hoje e atravessam ano e fevereiro bissexto", () => {
  expect(
    pendingQueryFilters({ ...base, period: "week" }, "closed", "2027-01-03"),
  ).toMatchObject({ from: "2026-12-28", through: "2027-01-03" });
  expect(
    pendingQueryFilters({ ...base, period: "week" }, "active", "2028-03-02"),
  ).toMatchObject({ from: "2028-02-25", through: "2028-03-02" });
});
it("DEC629 mantém intervalos personalizados antigos e não aplica resultado fora de Concluídas", () => {
  const selection = {
    ...base,
    filters: {
      from: "2026-10-01",
      through: "2026-11-18",
      result: "rejected" as const,
    },
  };
  expect(pendingQueryFilters(selection, "active")).toMatchObject({
    from: "2026-10-01",
    through: "2026-11-18",
    result: undefined,
  });
  expect(pendingQueryFilters(selection, "closed").result).toBe("rejected");
  expect(
    pendingQueryFilters({ ...selection, period: "all" }, "closed"),
  ).toMatchObject({ from: undefined, through: undefined });
});
it("DEC629 remover um filtro preserva contexto, demais seleções e o objeto original", () => {
  const selection: PendingFilterSelection = {
    ...base,
    type: "correction",
    period: "custom",
    personLabel: "Ruth",
    urgent: true,
    filters: {
      from: "2026-10-01",
      person: "person" as never,
      role: "owner",
      stage: "Prontos",
    },
  };
  const next = removePendingFilter(selection, "person");
  expect(next.filters).toEqual({ from: "2026-10-01", stage: "Prontos" });
  expect(next.personLabel).toBeUndefined();
  expect(selection.filters.person).toBe("person");
  const withoutPeriod = removePendingFilter(selection, "period");
  expect(withoutPeriod).toMatchObject({
    period: "all",
    filters: { stage: "Prontos" },
  });
  expect(withoutPeriod.filters.from).toBeUndefined();
  expect(pendingFilterChips(selection, "active").map((c) => c.key)).toEqual([
    "type",
    "stage",
    "period",
    "person",
    "urgent",
  ]);
});
