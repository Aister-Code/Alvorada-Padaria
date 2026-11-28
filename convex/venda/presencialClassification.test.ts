import { describe, expect, it } from "vitest";
import type { Doc } from "../_generated/dataModel";
import {
  assignedOrderSector,
  pdvDeliveryStage,
} from "./presencialClassification";

const row = (extra: Partial<Doc<"pedidos">> = {}) =>
  ({
    canalOrigem: "balcao",
    modalidadeAtendimento: "delivery",
    status: "aberto",
    statusEntidade: "ativo",
    ...extra,
  }) as Doc<"pedidos">;
const encomenda = {
  dueAt: 1,
  version: 1,
  details: { flavors: "", measure: "", decoration: "", note: "" },
};
describe("DEC434 — vínculo factual e etapa inicial", () => {
  it("exclui modalidade indefinida e reconhece os quatro setores", () => {
    expect(assignedOrderSector(row({ modalidadeAtendimento: "" }))).toBeNull();
    expect(assignedOrderSector(row())).toBe("delivery");
    expect(
      assignedOrderSector(row({ modalidadeAtendimento: "retirada" })),
    ).toBe("balcao");
    expect(
      assignedOrderSector(
        row({ modalidadeAtendimento: "mesa", canalOrigem: "garcom" }),
      ),
    ).toBe("mesa");
    expect(assignedOrderSector(row({ encomenda }))).toBe("encomendas");
    expect(pdvDeliveryStage(row({ encomenda }), "open")).toBeNull();
  });
  it("usa jornada canônica desde aberto e não antecipa estados", () => {
    expect(pdvDeliveryStage(row(), "open")).toBe("received");
    for (const stage of ["preparing", "ready", "delivery", "completed"])
      expect(pdvDeliveryStage(row(), stage)).toBe(stage);
    expect(pdvDeliveryStage(row(), undefined)).toBeNull();
    expect(pdvDeliveryStage(row({ status: "cancelado" }), "open")).toBeNull();
    expect(
      pdvDeliveryStage(row({ statusEntidade: "cancelado" }), "preparing"),
    ).toBeNull();
    expect(
      pdvDeliveryStage(row({ modalidadeAtendimento: "mesa" }), "ready"),
    ).toBeNull();
  });
});
