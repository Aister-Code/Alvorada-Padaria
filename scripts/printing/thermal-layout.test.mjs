import { test } from "node:test";
import assert from "node:assert/strict";
import { thermalLayout, thermalWrap } from "./thermal-layout.mjs";
const payment = {
  key: "receipt",
  method: "cash",
  amountCents: 5000,
  at: 1793465700000,
  actor: { name: "Ruth fictícia", id: "002" },
  tenderCents: 5000,
  changeCents: 0,
};
test("DEC528 conferência identifica cliente e conferente, discriminando parcial e troco", () => {
  const doc = {
    ...sample(),
    conferenceReviewer: { id: "002", name: "Ruth" },
    deliveryPayment: {
      parts: [{ method: "cash", amountCents: 7000 }],
      tenderCents: 10000,
      changeCents: 3000,
      cashCents: 7000,
      invalid: false,
      fundCents: 3000,
      acknowledged: true,
    },
  };
  const output = thermalLayout(doc),
    text = output.lines.map((l) => l.text).join("\n");
  assert.ok(
    output.lines.some(
      (l) => l.text === doc.customer && l.size === 16 && l.bold,
    ),
  );
  assert.match(text, /002 · Ruth/);
  assert.match(text, /PAGAMENTO NA ENTREGA/);
  assert.match(text, /R\$ 70,00/);
  assert.match(text, /TROCO R\$ 30,00/);
  assert.match(text, /RECEBIDO PELO ENTREGADOR/);
  assert.doesNotMatch(text, /^PAGO$/m);
  const receipt = thermalLayout({
    ...doc,
    kind: "payment",
    selectedPaymentKeys: ["receipt"],
  });
  assert.doesNotMatch(
    receipt.lines.map((l) => l.text).join("\n"),
    /PAGAMENTO NA ENTREGA|RECEBIDO PELO ENTREGADOR/,
  );
});
test("DEC527 produção grande prioriza cliente, preserva opções e não imprime lote ou valores", () => {
  const doc = {
    ...sample(),
    kind: "production",
    production: {
      revision: 1,
      complement: false,
      parts: [
        {
          station: "pizzas",
          responsible: null,
          items: [
            {
              key: "internal-key",
              name: "Pizza G",
              quantity: 2,
              saleUnit: "unidade",
              action: "prepare",
              details: [
                { label: "1ª metade · Tradicional", text: "" },
                { label: "Retiradas", text: "Sem cebola" },
                { label: "Adicionais", text: "Opção registrada" },
                { label: "Observação", text: "Bem assada" },
              ],
            },
          ],
        },
        {
          station: "separacao",
          responsible: null,
          items: [
            {
              key: "water",
              name: "Água Mineral",
              quantity: 1,
              saleUnit: "unidade",
              action: "prepare",
              details: [],
            },
          ],
        },
      ],
    },
  };
  const result = thermalLayout(doc);
  const text = result.lines.map((row) => row.text).join("\n");
  assert.equal(result.lines[0].text, "CONSUMIDOR FINAL");
  assert.equal(result.lines[0].size, 16);
  assert.ok(
    result.lines.some(
      (row) => row.text === "PIZZA G" && row.size === 18 && row.bold,
    ),
  );
  assert.ok(
    result.lines.some(
      (row) => row.text === "RETIRADAS" && row.size === 14 && row.bold,
    ),
  );
  assert.ok(
    result.lines.some(
      (row) => row.text === "ADICIONAIS" && row.size === 14 && row.bold,
    ),
  );
  assert.match(text, /CORTE ENTRE OS POSTOS/);
  assert.doesNotMatch(text, /R\$|LOTE|PRD-|internal-key|PAGO/);
  assert.ok(
    result.lines.every((row) => row.text.length <= Math.floor(340 / row.size)),
  );
  const reprint = thermalLayout(doc, { reprint: true });
  assert.match(reprint.lines.map((row) => row.text).join(" "), /REIMPRESSÃO/);
});
test("DEC525 recibo discrimina itens, crédito anterior e gorjeta sem inflar o consumo", () => {
  const doc = sample();
  doc.kind = "payment";
  doc.selectedPaymentKeys = ["receipt"];
  doc.payments = [{ ...payment, tenderCents: 5500, tipCents: 500 }];
  doc.paidItems = [{ name: "Café", quantity: 1, amountCents: 6000 }];
  doc.appliedCreditCents = 1000;
  const text = thermalLayout(doc)
    .lines.map((line) => line.text)
    .join("\n");
  assert.match(text, /1 × Café\s+R\$ 60,00/);
  assert.match(text, /Crédito anterior aplicado\s+R\$ 10,00/);
  assert.match(text, /RECEBIDO NESTE PAGAMENTO\nR\$ 50,00/);
  assert.match(text, /Gorjeta.*R\$ 5,00/s);
  assert.match(text, /TOTAL DO PEDIDO\s+R\$ 120,00/);
});
function sample() {
  return {
    kind: "conference",
    number: "CONF-EXEMPLO",
    issuedAt: 1793465760000,
    company: null,
    orderNumber: "#000022",
    customer: "Consumidor final",
    modality: "Balcão",
    attendant: { name: "Ruth fictícia", id: "002" },
    issuedBy: { name: "Ruth fictícia", id: "002" },
    items: [
      {
        key: "pizza",
        name: "Pizza G — Tradicional / Moda Alvorada",
        quantity: 2,
        saleUnit: "unidade",
        subtotalCents: 12000,
        details: [
          { label: "1ª metade · Tradicional", text: "" },
          { label: "Retiradas", text: "Sem cebola, Sem orégano" },
          { label: "2ª metade · Moda Alvorada", text: "" },
          { label: "Retiradas", text: "Sem cebola" },
          { label: "Observação", text: "Assada ao ponto" },
        ],
      },
    ],
    subtotalCents: 12000,
    discountCents: 0,
    deliveryCents: 0,
    totalCents: 12000,
    receivedCents: 5000,
    refundedCents: 0,
    balanceCents: 7000,
    paymentIssue: false,
    payments: [payment],
    selectedPaymentKeys: [],
    paperWidthMm: 80,
    printableWidthMm: 72,
  };
}
test("conferência comunica 120 total, 50 parcial e 70 saldo com quantidades destacadas", () => {
  const output = thermalLayout(sample());
  const text = output.lines.map((line) => line.text).join("\n");
  assert.match(text, /TOTAL DO PEDIDO\s+R\$ 120,00/);
  assert.match(text, /Recebido parcial\s+R\$ 50,00/);
  assert.match(text, /SALDO A PAGAR\nR\$ 70,00/);
  assert.ok(
    output.lines.some(
      (line) => line.bold && line.text.startsWith("02\u00a0un."),
    ),
  );
  assert.ok(!output.lines.some((line) => line.text === "PAGO"));
});
test("recibo comprova apenas a parcela selecionada e conserva a posição da emissão", () => {
  const doc = sample();
  doc.kind = "payment";
  doc.selectedPaymentKeys = ["receipt"];
  const text = thermalLayout(doc)
    .lines.map((line) => line.text)
    .join("\n");
  assert.match(text, /RECEBIDO NESTE PAGAMENTO\nR\$ 50,00/);
  assert.match(text, /Dinheiro\s+R\$ 50,00/);
  assert.match(text, /Posição do pedido na emissão/);
  assert.ok(!text.includes("Pizza G"));
});
test("quitação usa PAGO sem confundir com pagamento parcial", () => {
  const doc = sample();
  doc.receivedCents = 12000;
  doc.balanceCents = 0;
  doc.payments = [{ ...payment, amountCents: 12000 }];
  const lines = thermalLayout(doc).lines;
  assert.ok(lines.some((line) => line.text === "PAGO"));
  assert.ok(!lines.some((line) => line.text === "PAGAMENTO PARCIAL"));
});
test("meias pizzas e rótulos permanecem em ordem, sem numeral isolado ou rótulo duplicado", () => {
  const output = thermalLayout(sample()).lines.map((line) => line.text);
  assert.ok(
    output.findIndex((line) => line.startsWith("1ª\u00a0metade")) <
      output.findIndex((line) => line.startsWith("2ª\u00a0metade")),
  );
  assert.equal(
    output.filter((line) => line.startsWith("Retiradas:")).length,
    2,
  );
  assert.ok(!output.some((line) => line === "1ª" || line === "2ª"));
});
test("nomes longos, peso e acentos cabem na largura sem quebrar os valores", () => {
  const doc = sample();
  doc.items[0].name =
    "Pão de queijo e café com açúcar — descrição bastante longa para a bobina";
  doc.items[0].quantity = 0.25;
  doc.items[0].saleUnit = "kg";
  const lines = thermalLayout(doc).lines;
  assert.ok(lines.some((line) => line.text.startsWith("0,250\u00a0kg")));
  assert.ok(
    lines.every(
      (line) =>
        line.text.length <=
        (line.size === 13 ? 26 : line.size === 11 ? 30 : 36),
    ),
  );
  assert.ok(!lines.some((line) => line.text === "R$"));
});
test("reimpressão é explícita e conteúdo de controle não chega à impressora", () => {
  const doc = sample();
  doc.customer = "Nome\x1b@\x00";
  const lines = thermalLayout(doc, { reprint: true }).lines;
  assert.ok(lines.some((line) => line.text === "REIMPRESSÃO"));
  assert.ok(
    lines.every((line) =>
      Array.from(line.text).every(
        (character) =>
          character.charCodeAt(0) >= 32 && character.charCodeAt(0) !== 127,
      ),
    ),
  );
});
test("recibo de vários meios soma somente os recebimentos selecionados", () => {
  const doc = sample();
  doc.kind = "payment";
  doc.payments.push({
    ...payment,
    key: "supplement:0",
    method: "pix",
    amountCents: 2000,
  });
  doc.receivedCents = 7000;
  doc.balanceCents = 5000;
  doc.selectedPaymentKeys = ["receipt", "supplement:0"];
  const text = thermalLayout(doc)
    .lines.map((line) => line.text)
    .join("\n");
  assert.match(text, /RECEBIDO NESTE PAGAMENTO\nR\$ 70,00/);
  assert.match(text, /SALDO A PAGAR\nR\$ 50,00/);
});
test("saldo negativo comunica valor a devolver, sem marcar pago", () => {
  const doc = sample();
  doc.receivedCents = 13000;
  doc.balanceCents = -1000;
  doc.payments = [{ ...payment, amountCents: 13000 }];
  const text = thermalLayout(doc)
    .lines.map((line) => line.text)
    .join("\n");
  assert.match(text, /VALOR A DEVOLVER\nR\$ 10,00/);
  assert.ok(!text.split("\n").includes("PAGO"));
});
test("falha fechada em dinheiro inválido e recibo sem recebimento", () => {
  assert.throws(
    () => thermalLayout({ ...sample(), balanceCents: 1 }),
    /invalid_document/,
  );
  assert.throws(
    () => thermalLayout({ ...sample(), kind: "payment" }),
    /invalid_document/,
  );
  assert.throws(
    () =>
      thermalLayout({
        ...sample(),
        kind: "payment",
        selectedPaymentKeys: ["inexistente"],
      }),
    /invalid_document/,
  );
  assert.throws(
    () => thermalLayout({ ...sample(), totalCents: NaN }),
    /invalid_document/,
  );
});
test("quebra de texto mantém 1ª metade e 2ª metade como unidades", () => {
  assert.deepEqual(thermalWrap("Observação 1ª metade", 15), [
    "Observação",
    "1ª\u00a0metade",
  ]);
  assert.deepEqual(thermalWrap("texto 2ª metade", 12), [
    "texto",
    "2ª\u00a0metade",
  ]);
});
test("DEC544 separa juros e identifica abatimento por valor sem inventar quantidade", () => {
  const doc = sample();
  doc.interestCents = 300;
  doc.totalCents += 300;
  doc.balanceCents += 300;
  const text = thermalLayout(doc)
    .lines.map((l) => l.text)
    .join("\n");
  assert.match(text, /Juros do prazo/);
  assert.match(text, /R\$ 3,00/);
  const receipt = {
    ...doc,
    kind: "payment",
    selectedPaymentKeys: ["receipt"],
    paidItems: [
      {
        name: "Misto",
        quantity: 0,
        valueOnly: true,
        amountCents: 1000,
        saleUnit: "unidade",
      },
    ],
  };
  const output = thermalLayout(receipt)
    .lines.map((l) => l.text)
    .join("\n");
  assert.match(output, /Abatimento/);
  assert.doesNotMatch(output, /0 x Misto/);
  assert.throws(
    () =>
      thermalLayout({
        ...receipt,
        paidItems: [{ ...receipt.paidItems[0], valueOnly: false }],
      }),
    /invalid_document/,
  );
});

test("DEC545 extrato consolidado imprime parcelas sem duplicar venda, separa vendedor e deixa assinatura", () => {
  const doc = {
    ...sample(),
    kind: "conference",
    customer: "Aister",
    totalCents: 10000,
    receivedCents: 1000,
    balanceCents: 9000,
    receivables: {
      clientCode: "0012",
      format: "detailed",
      overdueCents: 4000,
      accounts: [1, 2].map((n) => ({
        key: `order/${n}`,
        number: "000022",
        installment: n,
        purchasedAt: 1793465700000,
        dueAt: n === 1 ? 1793465700000 : null,
        amountCents: 5000,
        appliedCents: n === 1 ? 1000 : 0,
        balanceCents: n === 1 ? 4000 : 5000,
        seller: { id: "001", name: "Ruth" },
        modality: "Balcão",
        items: [
          {
            key: "pizza",
            name: "Pizza G",
            quantity: 2,
            saleUnit: "unidade",
            subtotalCents: 10000,
            details: [{ label: "Retiradas", text: "Sem cebola" }],
          },
        ],
      })),
    },
  };
  const text = thermalLayout(doc)
    .map((l) => l.text)
    .join("\n");
  assert.match(text, /CONFERÊNCIA DE DÉBITOS/);
  assert.match(text, /Vendeu: 001 \| Ruth/);
  assert.match(text, /Retiradas: Sem cebola/);
  assert.match(text, /Vencimento não iniciado/);
  assert.match(text, /R\$ 90,00/);
  assert.match(text, /Assinatura:/);
  assert.match(text, /Não é recibo de pagamento/);
  assert.doesNotMatch(text, /Recebido: R\$ 0,00/);
  const summary = thermalLayout({
    ...doc,
    receivables: {
      ...doc.receivables,
      format: "summary",
      accounts: doc.receivables.accounts.map((a) => ({ ...a, items: [] })),
    },
  })
    .map((l) => l.text)
    .join("\n");
  assert.doesNotMatch(summary, /Pizza G/);
  assert.match(summary, /TOTAL A RECEBER/);
  assert.throws(
    () => thermalLayout({ ...doc, balanceCents: 10000 }),
    /invalid_document/,
  );
});
