import type { ProductionPrintDocument } from "@/convex/operations/fulfillmentContracts";
import { formatSaleQuantity } from "@/convex/catalog/saleQuantity";

/** Open synchronously from the user's gesture; no physical print happens here. */
export function openProductionPrintWindow(): Window | null {
  const popup = window.open("", "_blank", "width=640,height=800");
  if (popup) popup.opener = null;
  return popup;
}

/** DEC-ERP-336's existing 80 mm sheet, populated only with the server-acknowledged revision. */
export function showProductionPrintWindow(
  popup: Window,
  sheet: ProductionPrintDocument,
) {
  if (popup.closed) throw new Error("print_window_closed");
  const doc = popup.document;
  doc.title = `${sheet.preliminary ? "Ficha do pedido" : "Ficha de produção"} ${sheet.number}`;
  doc.body.replaceChildren();
  const style = doc.createElement("style");
  style.textContent =
    "*{box-sizing:border-box}body{margin:0;background:#efeeea;color:#000;font-family:Arial,sans-serif;font-size:14px;line-height:1.35}.paper{width:80mm;padding:4mm;margin:0 auto;background:#fff;overflow-wrap:anywhere}h1{font-size:20px;margin:0 0 8px}h2{font-size:15px;margin:0 0 6px}article{border-bottom:1px dashed #000;padding:8px 0;break-inside:avoid}p{margin:4px 0}.toolbar{display:flex;justify-content:center;padding:16px}.toolbar button{font:700 16px Arial;padding:12px 24px;min-height:44px;cursor:pointer;border:1px solid #555;border-radius:8px;background:white;color:black}@page{margin:0}@media print{html,body{background:white;width:80mm}.toolbar{display:none}.paper{margin:0;max-width:none}}";
  doc.head.append(style);
  const paper = doc.createElement("main");
  paper.className = "paper";
  paper.setAttribute(
    "aria-label",
    sheet.preliminary ? "Ficha do pedido" : "Ficha de produção",
  );
  doc.body.append(paper);
  const text = (tag: string, value: string, parent: HTMLElement = paper) => {
    const el = doc.createElement(tag);
    el.textContent = value;
    parent.append(el);
  };
  text("h1", `ALVORADA · ${sheet.number}`);
  text("p", `${sheet.label} · revisão ${sheet.version}`);
  if (sheet.preliminary)
    text(
      "h2",
      sheet.preliminary === "awaiting_acceptance"
        ? "Aguardando aceite"
        : "Aguardando envio",
    );
  text(
    "p",
    `Emitido por: ${sheet.printedBy} · ${new Date(sheet.printedAt).toLocaleString("pt-BR")}`,
  );
  for (const item of sheet.items) {
    const article = doc.createElement("article");
    paper.append(article);
    text(
      "h2",
      `${formatSaleQuantity(item.quantity, item.saleUnit)} ${item.name} · ${item.sector === "cozinha" ? "Cozinha" : "Separação"}`,
      article,
    );
    item.details.forEach((d) => text("p", d, article));
    if (!sheet.preliminary) text("p", "□ Preparado   □ Conferido", article);
  }
  text(
    "p",
    sheet.preliminary
      ? "Aguarde o aceite ou envio do pedido no ERP antes de produzir."
      : "Confirme o preparo físico e a conferência no ERP antes de liberar o pedido.",
  );
  const button = doc.createElement("button");
  button.textContent = "Imprimir ficha";
  function printSheet() {
    if (popup.closed) return;
    let pageStyle = doc.getElementById("production-page");
    if (!pageStyle) {
      pageStyle = doc.createElement("style");
      pageStyle.id = "production-page";
      doc.head.append(pageStyle);
    }
    const height = Math.max(
      50,
      Math.ceil((paper.getBoundingClientRect().height * 25.4) / 96) + 2,
    );
    pageStyle.textContent = `@page{size:80mm ${height}mm;margin:0}`;
    popup.print();
  }
  button.onclick = printSheet;
  const toolbar = doc.createElement("div");
  toolbar.className = "toolbar";
  toolbar.append(button);
  doc.body.append(toolbar);
  popup.focus();
  if (doc.fonts) void doc.fonts.ready.then(printSheet);
  else printSheet();
}
