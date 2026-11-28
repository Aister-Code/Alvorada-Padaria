// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { receiptHtml, testReceipt } from "./receiptPrinting";
describe("DEC-322 — impressão 80 mm", () => {
  it("define conteúdo legível, total maior e formato térmico independente do tema", () => {
    const html = receiptHtml(testReceipt(null));
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(html).toContain("width:80mm");
    expect(html).toContain("padding:4mm");
    expect(html).toContain("font-size:20px");
    expect(doc.querySelector(".total")?.textContent).toContain("10,00");
    expect(html).not.toContain("document.fonts.ready.then(printReceipt)");
  });
  it("escapa dados da empresa e itens, mantém kg, troco e devoluções", () => {
    const document = testReceipt(null);
    document.company.tradeName = '<img src=x onerror="alert(1)">';
    document.items[0] = {
      ...document.items[0],
      name: "Pão <script>alert(1)</script>",
      quantity: 0.275,
      saleUnit: "kg",
      subtotalCents: 301,
    };
    document.payments[0] = {
      ...document.payments[0],
      method: "cash",
      tenderCents: 2000,
      changeCents: 1000,
    };
    document.payments.push({
      kind: "refund",
      method: "pix",
      amountCents: -100,
      at: 1,
      tenderCents: null,
      changeCents: null,
    });
    const doc = new DOMParser().parseFromString(
      receiptHtml(document),
      "text/html",
    );
    expect(doc.querySelector("img")).toBeNull();
    expect(doc.querySelectorAll("script")).toHaveLength(1);
    expect(doc.body.textContent).toContain("0,275 kg");
    expect(doc.body.textContent).toContain("Troco");
    expect(doc.body.textContent).toContain("Devolução · Pix");
    expect(doc.body.textContent).toContain("3,01");
  });
  it("distingue teste e compra, sem emissão fiscal ou impressão silenciosa", () => {
    const html = receiptHtml(testReceipt(null), false, true);
    expect(html).toContain("DADOS FICTÍCIOS · SEM VALOR COMERCIAL");
    expect(html).toContain("Teste de impressão");
    expect(html).toContain("window.print()");
    expect(receiptHtml(testReceipt(null))).toContain("Documento não fiscal");
  });
});
