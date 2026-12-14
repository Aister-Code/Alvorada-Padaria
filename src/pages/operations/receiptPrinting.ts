import { formatSaleQuantity } from "@/convex/catalog/saleQuantity";
import type { PurchaseReceiptDocument } from "@/convex/operations/receiptContracts";
import { formatCnpj } from "@/convex/business/contracts";

export const elginDriverPage =
  "https://github.com/ElginDeveloperCommunity/Impressoras/tree/master/Impressoras%20N%C3%A3o%20Fiscais/Utilit%C3%A1rios%20Elgin/i9/Drivers";
const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const money = (value: number) =>
  (value / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const date = (value: number) => new Date(value).toLocaleString("pt-BR");
const methods: Record<string, string> = {
  cash: "Dinheiro",
  credit: "Crédito",
  debit: "Débito",
  pix: "Pix",
};
export function receiptHtml(
  document: PurchaseReceiptDocument,
  autoPrint = false,
  test = false,
) {
  const company = document.company,
    address = company.address;
  const line = (label: string, value: number, big = false) =>
    `<div class="sum ${big ? "total" : ""}"><span>${escapeHtml(label)}</span><strong>${money(value)}</strong></div>`;
  const rows = document.items
    .map(
      (item) =>
        `<article class="item"><strong>${escapeHtml(item.name)}</strong>${item.details.map((detail) => `<div class="choice">${escapeHtml(detail)}</div>`).join("")}<div class="sum"><span>${formatSaleQuantity(item.quantity, item.saleUnit === "kg" ? "kg" : "unidade")} × ${money(item.unitCents)}</span><strong>${money(item.subtotalCents)}</strong></div></article>`,
    )
    .join("");
  const payments = document.payments
    .map(
      (p) =>
        `<div class="sum"><span>${p.kind === "refund" ? "Devolução · " : ""}${escapeHtml(methods[p.method] ?? p.method)}</span><strong>${money(p.amountCents)}</strong></div>${p.tenderCents !== null ? line("Valor entregue", p.tenderCents) : ""}${p.changeCents !== null && p.changeCents > 0 ? line("Troco", p.changeCents) : ""}`,
    )
    .join("");
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${test ? "Teste de impressão" : "Comprovante " + escapeHtml(document.number)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#efeeea;color:#000;font-family:Arial,sans-serif;font-size:14px;line-height:1.35}.toolbar{display:flex;justify-content:center;gap:12px;padding:16px}.toolbar button{font:700 16px Arial;padding:12px 24px;min-height:44px;cursor:pointer;border:1px solid #555;border-radius:8px;background:white;color:black}.paper{width:80mm;padding:4mm;margin:0 auto;background:#fff;overflow-wrap:anywhere}header{text-align:center}.brand{font-size:20px;font-weight:800;margin:0 0 4px}.identity{font-size:12px}h1{font-size:16px;margin:12px 0 2px}p{margin:4px 0}.rule{border-top:1px dashed #000;margin:12px 0}.sum{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:4px 0}.sum strong{flex-shrink:0;white-space:nowrap;font-variant-numeric:tabular-nums}.item{padding:8px 0;break-inside:avoid}.item>strong{font-size:15px}.choice{font-size:12px;margin:3px 0}.total{font-size:20px;font-weight:800;padding:8px 0}.center{text-align:center}.small{font-size:12px}footer{margin-top:12px}.paper .sum span{min-width:0}
@page{margin:0}@media print{html,body{background:white;width:80mm}.toolbar{display:none}.paper{margin:0;max-width:none}a{color:black;text-decoration:none}}
</style></head><body><div class="toolbar"><button type="button" onclick="printReceipt()">Imprimir</button></div><main class="paper" aria-label="Comprovante de compra"><header><p class="brand">${escapeHtml(company.tradeName)}</p><div class="identity"><p>${escapeHtml(company.legalName)}</p>${company.cnpj ? `<p>CNPJ ${escapeHtml(formatCnpj(company.cnpj))}</p>` : ""}${company.stateRegistration ? `<p>IE ${escapeHtml(company.stateRegistration)}</p>` : ""}<p>${escapeHtml(address.street)}, ${escapeHtml(address.number)}${address.complement ? " · " + escapeHtml(address.complement) : ""}</p><p>${escapeHtml(address.neighborhood)} · ${escapeHtml(address.city)}/${escapeHtml(address.state)}</p>${address.postalCode ? `<p>CEP ${escapeHtml(address.postalCode.replace(/^(\d{5})(\d{3})$/, "$1-$2"))}</p>` : ""}</div><h1>${test ? "Teste de impressão" : "Comprovante de compra"}</h1><p class="small">${test ? "DADOS FICTÍCIOS · SEM VALOR COMERCIAL" : "Documento não fiscal"}</p></header><div class="rule"></div><p><strong>Pedido ${escapeHtml(document.orderNumber)}</strong></p><p class="small">Comprovante ${escapeHtml(document.number)}</p><p class="small">Emitido em ${escapeHtml(date(document.issuedAt))}</p><div class="rule"></div>${rows}<div class="rule"></div>${line("Subtotal", document.subtotalCents)}${document.discountCents > 0 ? line("Desconto", -document.discountCents) : ""}${document.deliveryCents > 0 ? line("Entrega", document.deliveryCents) : ""}${line("TOTAL", document.totalCents, true)}<div class="rule"></div><p><strong>Pagamentos registrados</strong></p>${payments}<footer class="center small"><div class="rule"></div>Obrigado pela preferência.</footer></main><script>
function printReceipt(){const paper=document.querySelector('.paper');let pageStyle=document.getElementById('receipt-page');if(!pageStyle){pageStyle=document.createElement('style');pageStyle.id='receipt-page';document.head.appendChild(pageStyle)}const height=Math.max(50,Math.ceil(paper.getBoundingClientRect().height*25.4/96)+2);pageStyle.textContent='@page{size:80mm '+height+'mm;margin:0}';window.print()}
${autoPrint ? "document.fonts.ready.then(printReceipt);" : ""}
</script></body></html>`;
}
export function openReceiptWindow(): Window | null {
  const popup = window.open("", "_blank", "width=460,height=760");
  if (popup) {
    popup.opener = null;
    popup.document.title = "Preparando comprovante";
    popup.document.body.textContent = "Preparando comprovante…";
  }
  return popup;
}
export function showReceipt(popup: Window, document: PurchaseReceiptDocument) {
  if (popup.closed) throw new Error("print_window_closed");
  popup.document.open();
  popup.document.write(receiptHtml(document, true));
  popup.document.close();
}

export function testReceipt(
  company: PurchaseReceiptDocument["company"] | null,
): PurchaseReceiptDocument {
  return {
    number: "TESTE",
    orderNumber: "TESTE",
    issuedAt: Date.now(),
    company: company ?? {
      legalName: "EMPRESA FICTÍCIA PARA TESTE",
      tradeName: "TESTE DE IMPRESSÃO",
      cnpj: "",
      stateRegistration: "",
      address: {
        street: "Rua fictícia",
        number: "S/N",
        complement: "",
        neighborhood: "Centro",
        city: "Cidade",
        state: "RO",
        postalCode: "",
      },
    },
    items: [
      {
        name: "Item fictício para conferir legibilidade",
        quantity: 1,
        saleUnit: "unidade",
        unitCents: 1000,
        subtotalCents: 1000,
        details: ["Teste da largura, acentos e alinhamento"],
      },
    ],
    subtotalCents: 1000,
    discountCents: 0,
    deliveryCents: 0,
    totalCents: 1000,
    payments: [
      {
        kind: "received",
        method: "credit",
        amountCents: 1000,
        at: Date.now(),
        tenderCents: null,
        changeCents: null,
      },
    ],
    paperWidthMm: 80,
  };
}
