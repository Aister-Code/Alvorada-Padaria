import { describe, expect, it } from "vitest";
import { allStations, productionStationFor } from "./contracts";

describe("DEC531 — postos aprovados", () => {
  it("reserva Padaria para encomendas, mantendo os produtos prontos em Separação", () => {
    const product = { productionSector: "atendimento" };
    expect(productionStationFor(product, { slug: "padaria" })).toBe(
      "separacao",
    );
    expect(productionStationFor(product, { slug: "padaria" }, true)).toBe(
      "padaria",
    );
    expect(productionStationFor(product, { slug: "conveniencia" }, true)).toBe(
      "separacao",
    );
  });
  it("retira Montador das opções ativas e encaminha caldos e porções a Tradicionais", () => {
    expect(allStations).not.toContain("montador");
    expect(allStations).toContain("padaria");
    for (const slug of ["caldos", "porcoes"])
      expect(
        productionStationFor({ productionSector: "cozinha" }, { slug }),
      ).toBe("tradicionais");
  });
});
