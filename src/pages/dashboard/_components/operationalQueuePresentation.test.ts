import { expect, it } from "vitest";
import {
  operationalQueueStatus,
  visibleOperationalStatus,
} from "./operationalQueuePresentation";

it("DEC481 a situação acompanha a fila exata e reaparece quando o pedido muda de etapa", () => {
  const queue = operationalQueueStatus("open");
  expect(visibleOperationalStatus("Aberto", queue)).toBeNull();
  expect(visibleOperationalStatus("Em produção", queue)).toBe("Em produção");
  expect(visibleOperationalStatus("Reaberto", queue)).toBe("Reaberto");
  expect(
    visibleOperationalStatus(
      "Aguardando produção",
      operationalQueueStatus("preparing"),
    ),
  ).toBe("Aguardando produção");
});

it.each([
  "Pago",
  "Saldo pendente · R$ 40,00",
  "Rascunho",
  "Cancelado",
  "Revisão necessária",
  "Pedido conferido",
  "Aguardando recebimento",
])(
  "DEC481 conserva fato independente mesmo com contexto inválido: %s",
  (status) =>
    expect(visibleOperationalStatus(status, status as never)).toBe(status),
);

it.each([
  "history",
  "balcao",
  "mesa",
  "atendimento",
  "preparo",
  "finalized",
  "",
])(
  "DEC481 contexto misto ou desconhecido não presume uma situação: %s",
  (view) =>
    expect(
      visibleOperationalStatus("Aberto", operationalQueueStatus(view)),
    ).toBe("Aberto"),
);
