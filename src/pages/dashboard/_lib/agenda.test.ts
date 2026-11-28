import { describe, expect, it } from "vitest";
import { agendaDate, agendaRange, readAgendaView } from "./agenda";
describe("DEC-CATALOGO-257 — período da Agenda", () => {
  it("não muda o dia local ao passar meia-noite UTC", () => {
    expect(agendaDate(new Date("2026-10-07T01:00:00Z"))).toBe("2026-10-06");
    expect(
      agendaRange(
        { period: "today", scope: "own" },
        new Date("2026-10-07T01:00:00Z"),
      ),
    ).toEqual({ from: "2026-10-06", to: "2026-10-06" });
  });
  it("semana atravessa mês e Mensal respeita fevereiro bissexto", () => {
    expect(
      agendaRange(
        { period: "week", scope: "own" },
        new Date("2026-10-30T12:00:00Z"),
      ),
    ).toEqual({ from: "2026-10-30", to: "2026-11-05" });
    expect(
      agendaRange(
        { period: "month", scope: "own" },
        new Date("2028-02-10T12:00:00Z"),
      ),
    ).toEqual({ from: "2028-02-10", to: "2028-02-29" });
  });
  it("equipe não herda filtro do gerente, nem preferências inválidas", () => {
    expect(readAgendaView({ period: "month", scope: "unit" }, false)).toEqual({
      period: "month",
      scope: "own",
    });
    expect(readAgendaView({ period: "invalid" }, true)).toEqual({
      period: "today",
      scope: "own",
    });
  });
});
