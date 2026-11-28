// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  openProductionPrintWindow,
  showProductionPrintWindow,
} from "./productionPrinting";
import type { ProductionPrintDocument } from "@/convex/operations/fulfillmentContracts";

const sheet: ProductionPrintDocument = {
  number: "#001",
  label: "Entrega",
  version: 3,
  printedAt: 1000,
  printedBy: "Atendente fictício",
  numbers: ["17", "18"],
  items: [
    {
      name: "Pizza dois sabores",
      quantity: 1,
      sector: "cozinha",
      details: [
        "Calabresa / Frango",
        "Sem cebola",
        "Observação longa: " + "x".repeat(300),
      ],
    },
  ],
};
function popup() {
  return {
    document: document.implementation.createHTMLDocument(""),
    opener: window,
    closed: false,
    print: vi.fn(),
    focus: vi.fn(),
    close: vi.fn(),
  };
}
afterEach(() => vi.restoreAllMocks());
describe("DEC-341 — ficha canônica de produção 80 mm", () => {
  it("abre pela ação humana, remove opener e só imprime ao receber a ficha autorizada", () => {
    const target = popup();
    vi.spyOn(window, "open").mockReturnValue(target as unknown as Window);
    const opened = openProductionPrintWindow()!;
    expect(target.opener).toBeNull();
    expect(target.print).not.toHaveBeenCalled();
    showProductionPrintWindow(opened, sheet);
    expect(target.print).toHaveBeenCalledOnce();
    const paper = target.document.querySelector<HTMLElement>(".paper")!;
    expect(paper.textContent).toContain("Emitido por: Atendente fictício");
    expect(paper.textContent).not.toContain("Conferência: Gerência");
    expect(paper.textContent).not.toContain("Cestinhas:");
    for (const text of sheet.items[0].details)
      expect(paper.textContent).toContain(text);
    expect(paper.textContent).toContain("□ Preparado   □ Conferido");
    expect(target.document.head.textContent).toContain(
      "width:80mm;padding:4mm",
    );
    expect(target.document.head.textContent).toContain(
      "color:#000;font-family:Arial",
    );
    expect(target.document.head.textContent).toContain(
      ".toolbar{display:none}",
    );
    expect(target.document.getElementById("production-page")?.textContent).toBe(
      "@page{size:80mm 50mm;margin:0}",
    );
    paper.getBoundingClientRect = () => ({ height: 1000 }) as DOMRect;
    target.document.querySelector<HTMLButtonElement>("button")!.click();
    expect(target.document.getElementById("production-page")?.textContent).toBe(
      "@page{size:80mm 267mm;margin:0}",
    );
    expect(target.document.querySelectorAll("#production-page")).toHaveLength(
      1,
    );
  });
  it("mantém nomes e observações literais e nunca injeta HTML da ficha", () => {
    const target = popup();
    showProductionPrintWindow(target as unknown as Window, {
      ...sheet,
      printedBy: "<script>alert(1)</script>",
      items: [
        {
          ...sheet.items[0],
          name: "<img src=x>",
          details: ["<iframe src=x>Sem queijo"],
        },
      ],
    });
    expect(target.document.querySelector("img,script,iframe")).toBeNull();
    expect(target.document.querySelector(".paper")?.textContent).toContain(
      "<iframe src=x>Sem queijo",
    );
  });
  it("janela fechada não produz impressão", () => {
    const target = popup();
    target.closed = true;
    expect(() =>
      showProductionPrintWindow(target as unknown as Window, sheet),
    ).toThrow("print_window_closed");
    expect(target.print).not.toHaveBeenCalled();
  });
});
describe("DEC344 — ficha do pedido antes de encaminhar", () => {
  it("mostra peso em kg com a formatação canônica, mantendo os documentos legados intactos", () => {
    const target = popup();
    showProductionPrintWindow(target as unknown as Window, {
      ...sheet,
      preliminary: "awaiting_forwarding",
      items: [
        {
          name: "Pão fatiado",
          quantity: 0.125,
          saleUnit: "kg",
          sector: "atendimento",
          details: ["Fatiado"],
        },
      ],
    });
    expect(target.document.querySelector(".paper")?.textContent).toContain(
      "0,125 kg Pão fatiado",
    );
    expect(target.document.querySelector(".paper")?.textContent).not.toContain(
      "0.125x",
    );
  });
  it.each(["awaiting_acceptance", "awaiting_forwarding"] as const)(
    "%s tem status factual, sem checklist ou cestinhas fictícias",
    (preliminary) => {
      const target = popup();
      showProductionPrintWindow(target as unknown as Window, {
        ...sheet,
        preliminary,
        numbers: [],
      });
      const paper = target.document.querySelector(".paper")!;
      expect(paper.textContent).toContain(
        preliminary === "awaiting_acceptance"
          ? "Aguardando aceite"
          : "Aguardando envio",
      );
      expect(paper.textContent).toContain("Sem cebola");
      expect(paper.textContent).toContain("Aguarde o aceite ou envio");
      expect(paper.textContent).not.toContain("Cestinhas");
      expect(paper.textContent).not.toContain("□ Preparado");
      expect(target.document.title).toBe("Ficha do pedido #001");
      expect(target.print).toHaveBeenCalledOnce();
    },
  );
});
