import { describe, expect, it } from "vitest";
import { ConvexError } from "convex/values";
import {
  printErrorMessage,
  printQueuedMessage,
  printStateName,
} from "./attendancePrintPresentation";
describe("DEC524 — comunicação verdadeira da impressão", () => {
  it("distingue envio ao spooler, espera e resultado incerto", () => {
    expect(printQueuedMessage({ online: false, ready: false })).toContain(
      "Aguardando",
    );
    expect(printQueuedMessage({ online: true, ready: true })).toContain(
      "Enviado",
    );
    expect(printStateName.sent).toContain("spooler");
    expect(printStateName.uncertain).toContain("Verificar");
    expect(
      Object.values(printStateName).some((value) => value === "Impresso"),
    ).toBe(false);
  });
  it("orienta conferência e preserva mensagens de permissão", () => {
    expect(
      printErrorMessage(new ConvexError("print_confirmation_required")),
    ).toContain("papel saiu");
    expect(printErrorMessage(new ConvexError("client_forbidden"))).toContain(
      "Acesso não autorizado",
    );
  });
});
