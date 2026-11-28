import { expect, it } from "vitest";
import { cashSalesReport } from "./cashSalesReport";

const day = (date: string, hour: string) => Date.parse(date + "T" + hour + ":00-04:00");
const entries = [
  { at: day("2026-11-09", "09:00"), kind: "sale", cents: 2000 },
  { at: day("2026-11-09", "18:00"), kind: "sale", cents: 5000 },
  { at: day("2026-11-09", "18:05"), kind: "adjustment", cents: -1000 },
  { at: day("2026-11-09", "18:10"), kind: "reclassification", cents: 1000 },
  { at: day("2026-11-17", "10:00"), kind: "legacy", cents: 1000 },
] as const;
const shifts = [
  { key: "morning", start: day("2026-11-09", "08:00"), end: day("2026-11-09", "16:00"), ordinal: 1, movementCents: 500 },
  { key: "night", start: day("2026-11-09", "16:00"), end: day("2026-11-09", "22:00"), ordinal: 2, movementCents: -120 },
  { key: "next", start: day("2026-11-16", "08:00"), end: day("2026-11-16", "22:00"), ordinal: 1, movementCents: 0 },
];

it("mantém recorte de calendário e compara médias com os dias realmente observados", () => {
  const result = cashSalesReport([...entries], shifts, "2026-11-09", "2026-11-17", "weekday");
  expect(result.total).toBe(7000);
  expect(result.chart).toEqual([{ label: "Segunda · 2 dias", cents: 3000 }, { label: "Terça · 1 dia", cents: 1000 }]);
  expect(result.cash).toEqual([{ label: "1º turno", cents: 500 }, { label: "2º turno", cents: -120 }]);
});

it("usa os intervalos dos turnos e conserva vendas sem turno", () => {
  expect(cashSalesReport([...entries], shifts, "2026-11-09", "2026-11-17", "shift").chart).toEqual([
    { label: "1º turno", cents: 2000 }, { label: "2º turno", cents: 4000 }, { label: "Sem turno vinculado", cents: 1000 },
  ]);
});

it("mantém separado um turno da véspera que atravessa a meia-noite", () => {
  const overnight = [
    { key: "previous", start: day("2026-11-08", "18:00"), end: day("2026-11-09", "06:00"), ordinal: 1, movementCents: 100 },
    shifts[0],
  ];
  const result = cashSalesReport([
    { at: day("2026-11-09", "01:00"), kind: "sale", cents: 1500 }, entries[0],
  ], overnight, "2026-11-09", "2026-11-09", "shift");
  expect(result.chart.map(row => row.cents)).toEqual([1500, 2000]);
  expect(result.cash.map(row => row.cents)).toEqual([100, 500]);
});
