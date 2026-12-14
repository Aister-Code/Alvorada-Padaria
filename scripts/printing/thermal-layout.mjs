// DEC524: one text layout for the cashier agent, driver rendering and previews.
const WIDTH = 36;
export const thermalMoney = (value) => {
  if (!Number.isSafeInteger(value)) throw new Error("invalid_document");
  return `R$ ${(value / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
const clean = (value) =>
  Array.from(String(value ?? "").normalize("NFC"), (character) => {
    const code = character.charCodeAt(0);
    return code < 32 || code === 127 ? " " : character;
  })
    .join("")
    .trim();
const keepLabels = (text) => text.replace(/([12]ª)\s+(metade)/gi, "$1\u00a0$2");
export function thermalWrap(value, width = WIDTH) {
  const text = keepLabels(clean(value));
  if (!text) return [];
  const lines = [];
  let line = "";
  for (let word of text.split(/ +/)) {
    if (word.length > width) {
      if (line) {
        lines.push(line);
        line = "";
      }
      while (word.length > width) {
        lines.push(word.slice(0, width));
        word = word.slice(width);
      }
    }
    if (!word) continue;
    if (line && line.length + word.length + 1 > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}
const timestamp = (at) => {
  if (!Number.isFinite(at)) throw new Error("invalid_document");
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Manaus",
    dateStyle: "short",
    timeStyle: "short",
  }).format(at);
};
const methods = {
  cash: "Dinheiro",
  pix: "Pix",
  credit: "Crédito",
  debit: "Débito",
};
const productionStations = {
  tradicionais: "LANCHES TRADICIONAIS",
  artesanais: "LANCHES ARTESANAIS",
  pizzas: "PIZZAS",
  montador: "MONTADOR",
  separacao: "SEPARAÇÃO",
};
function productionLayout(document, { reprint = false } = {}) {
  const production = document.production;
  if (
    !production?.parts?.length ||
    !Number.isSafeInteger(production.revision) ||
    production.revision < 1
  )
    throw new Error("invalid_document");
  const lines = [];
  const add = (value, size = 11, bold = false) =>
    thermalWrap(value, Math.floor(340 / size)).forEach((text) =>
      lines.push({ text, size, bold, align: "left" }),
    );
  let lineNumber = 0;
  for (const [index, part] of production.parts.entries()) {
    if (!productionStations[part.station] || !part.items?.length)
      throw new Error("invalid_document");
    if (index) {
      add("", 9);
      add("------------------------------------", 9);
      add("CORTE ENTRE OS POSTOS", 9, true);
      add("------------------------------------", 9);
    }
    add(document.customer.toLocaleUpperCase("pt-BR"), 16, true);
    add(`Pedido ${document.orderNumber} | ${document.modality}`);
    add(productionStations[part.station], 13, true);
    add(
      part.responsible
        ? `${part.responsible.id ? part.responsible.id + " | " : ""}${part.responsible.name}`
        : "Equipe do posto",
    );
    add(
      `${timestamp(document.issuedAt)} | Parte ${index + 1}/${production.parts.length}`,
    );
    add(
      `Revisão ${production.revision}${production.complement ? " | COMPLEMENTO" : ""}`,
      11,
      production.complement,
    );
    if (reprint) add("REIMPRESSÃO — VERIFICAR ANTES DE PRODUZIR", 13, true);
    for (const item of part.items) {
      if (!Number.isFinite(item.quantity) || item.quantity <= 0)
        throw new Error("invalid_document");
      if (item.action === "replace")
        add("ALTERAÇÃO — SUBSTITUI A FICHA ANTERIOR DESTE ITEM", 14, true);
      if (item.action === "cancel")
        add("CANCELADO — NÃO PRODUZIR ESTE ITEM", 18, true);
      const quantity =
        item.saleUnit === "kg"
          ? `${item.quantity.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} KG`
          : `${String(item.quantity).padStart(2, "0")} UN.`;
      add(quantity, 18, true);
      add(item.name.toLocaleUpperCase("pt-BR"), 18, true);
      for (const detail of item.details ?? []) {
        const half = detail.label.match(/^([12]ª metade)\s*[·:]\s*(.+)$/iu);
        if (half) {
          add(half[1].toLocaleUpperCase("pt-BR"), 13, true);
          add(half[2].toLocaleUpperCase("pt-BR"), 16, true);
        } else if (
          ["Retiradas", "Adicionais", "Observação"].includes(detail.label)
        ) {
          add(detail.label.toLocaleUpperCase("pt-BR"), 14, true);
          add(detail.text, 14);
        } else {
          add(
            `${detail.label}${detail.text ? ": " + detail.text : ""}`,
            11,
            true,
          );
        }
      }
      add(`Item ${String(++lineNumber).padStart(2, "0")}`, 11);
    }
    add(`Reunir na expedição ${document.orderNumber}`);
  }
  if (lines.length > 2000) throw new Error("document_too_long");
  return { paperWidthMm: 80, printableWidthMm: 72, lines };
}
export function thermalLayout(document, { reprint = false } = {}) {
  if (
    !document ||
    !["conference", "payment", "test", "production"].includes(document.kind) ||
    document.paperWidthMm !== 80 ||
    document.printableWidthMm !== 72
  )
    throw new Error("invalid_document");
  if (document.kind === "production")
    return productionLayout(document, { reprint });
  if (document.receivables) return receivablesLayout(document, { reprint });
  for (const field of [
    "totalCents",
    "receivedCents",
    "refundedCents",
    "balanceCents",
    "subtotalCents",
    "discountCents",
    "deliveryCents",
  ]) {
    if (!Number.isSafeInteger(document[field]))
      throw new Error("invalid_document");
  }
  if (
    document.totalCents < 0 ||
    document.receivedCents < 0 ||
    document.balanceCents !== document.totalCents - document.receivedCents
  )
    throw new Error("invalid_document");
  const lines = [];
  const add = (value, options = {}) => {
    for (const text of thermalWrap(
      value,
      options.size === 13 ? 26 : options.size === 11 ? 30 : WIDTH,
    ))
      lines.push({
        text,
        align: options.align ?? "left",
        bold: options.bold ?? false,
        size: options.size ?? 9,
      });
  };
  const rule = () =>
    lines.push({
      text: "------------------------------------",
      align: "left",
      bold: false,
      size: 9,
    });
  const pair = (left, right, bold = false) => {
    left = clean(left);
    right = clean(right);
    if (left.length + right.length + 1 <= WIDTH)
      add(left + " ".repeat(WIDTH - left.length - right.length) + right, {
        bold,
      });
    else {
      add(left, { bold });
      add(right, { align: "right", bold });
    }
  };
  const company = document.company;
  add(company?.tradeName || company?.legalName || "TESTE ELGIN I9", {
    align: "center",
    bold: true,
    size: 11,
  });
  if (company) {
    add(company.legalName, { align: "center" });
    add(`CNPJ ${company.cnpj}`, { align: "center" });
    if (company.stateRegistration)
      add(`IE ${company.stateRegistration}`, { align: "center" });
    const address = company.address;
    add(
      `${address.street}, ${address.number}${address.complement ? ` · ${address.complement}` : ""}`,
      { align: "center" },
    );
    add(`${address.neighborhood} · ${address.city}/${address.state}`, {
      align: "center",
    });
  }
  rule();
  add(
    document.kind === "payment"
      ? "RECIBO DE PAGAMENTO"
      : document.kind === "test"
        ? "TESTE DE IMPRESSÃO"
        : "PEDIDO PARA CONFERÊNCIA",
    { align: "center", bold: true, size: 11 },
  );
  add("DOCUMENTO NÃO FISCAL", { align: "center" });
  if (reprint) add("REIMPRESSÃO", { align: "center", bold: true });
  if (document.kind === "test")
    add("DADOS FICTÍCIOS · SEM VALOR COMERCIAL", {
      align: "center",
      bold: true,
    });
  rule();
  if (document.kind === "conference") {
    add(document.customer, { bold: true, size: 16 });
    const person = document.conferenceReviewer;
    add(
      `Pedido ${document.orderNumber}${person ? ` | ${person.id ? `${person.id} · ` : ""}${person.name}` : ""}`,
      { bold: true },
    );
    add(document.modality);
  } else {
    pair(`Pedido ${document.orderNumber}`, document.modality, true);
    add(document.customer);
  }
  if (document.attendant)
    add(
      `Atendente: ${document.attendant.id ? `${document.attendant.id} · ` : ""}${document.attendant.name}`,
    );
  add(`Emissão: ${timestamp(document.issuedAt)}`);
  add(`Documento: ${document.number}`);
  rule();
  if (document.kind !== "payment") {
    if (!Array.isArray(document.items) || !document.items.length)
      throw new Error("invalid_document");
    for (const item of document.items) {
      if (
        !Number.isFinite(item.quantity) ||
        item.quantity <= 0 ||
        !Number.isSafeInteger(item.subtotalCents) ||
        item.subtotalCents < 0
      )
        throw new Error("invalid_document");
      const quantity =
        item.saleUnit === "kg"
          ? `${item.quantity.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}\u00a0kg`
          : `${String(item.quantity).padStart(2, "0")}\u00a0un.`;
      add(`${quantity} · ${item.name}`, { bold: true });
      add(thermalMoney(item.subtotalCents), { align: "right", bold: true });
      for (const detail of item.details ?? [])
        add(`${detail.label}${detail.text ? `: ${detail.text}` : ""}`);
      rule();
    }
    if (document.discountCents || document.deliveryCents)
      pair("Subtotal", thermalMoney(document.subtotalCents));
    if (document.discountCents)
      pair("Desconto", thermalMoney(document.discountCents));
    if (document.deliveryCents)
      pair("Entrega", thermalMoney(document.deliveryCents));
    if (document.interestCents)
      pair("Juros do prazo", thermalMoney(document.interestCents));
  } else {
    if (document.paymentIssue) throw new Error("invalid_document");
    const selected = document.payments.filter((payment) =>
      document.selectedPaymentKeys.includes(payment.key),
    );
    if (
      !selected.length ||
      selected.length !== document.selectedPaymentKeys.length
    )
      throw new Error("invalid_document");
    if (document.paidItems?.length) {
      add("ITENS CONFERIDOS NESTE PAGAMENTO", { bold: true });
      for (const item of document.paidItems) {
        if (
          !Number.isFinite(item.quantity) ||
          (item.valueOnly ? item.quantity !== 0 : item.quantity <= 0) ||
          !Number.isSafeInteger(item.amountCents) ||
          item.amountCents < 0
        )
          throw new Error("invalid_document");
        pair(
          item.valueOnly
            ? `Abatimento · ${item.name}`
            : `${item.quantity.toLocaleString("pt-BR")} × ${item.name}`,
          thermalMoney(item.amountCents),
          true,
        );
      }
      rule();
    }
    if (document.appliedCreditCents)
      pair(
        "Crédito anterior aplicado",
        thermalMoney(document.appliedCreditCents),
      );
    if (document.balanceCreditCents)
      pair(
        "Abatido no saldo da conta",
        thermalMoney(document.balanceCreditCents),
      );
    add("RECEBIDO NESTE PAGAMENTO", { align: "center", bold: true });
    add(
      thermalMoney(
        selected.reduce((sum, payment) => sum + payment.amountCents, 0),
      ),
      { align: "center", bold: true, size: 13 },
    );
    for (const payment of selected) {
      if (
        !Number.isSafeInteger(payment.amountCents) ||
        payment.amountCents <= 0
      )
        throw new Error("invalid_document");
      pair(
        methods[payment.method] ?? payment.method,
        thermalMoney(payment.amountCents),
        true,
      );
      add(timestamp(payment.at));
      add(
        `Recebido por: ${payment.actor.id ? `${payment.actor.id} · ` : ""}${payment.actor.name}`,
      );
      if (payment.method === "cash" && payment.tenderCents !== null)
        pair("Entregue em dinheiro", thermalMoney(payment.tenderCents));
      if (payment.changeCents > 0)
        pair("Troco", thermalMoney(payment.changeCents));
      if (payment.tipCents) {
        if (!Number.isSafeInteger(payment.tipCents) || payment.tipCents < 0)
          throw new Error("invalid_document");
        pair("Gorjeta (fora do consumo)", thermalMoney(payment.tipCents));
      }
    }
    rule();
    add("Posição do pedido na emissão:");
  }
  pair("TOTAL DO PEDIDO", thermalMoney(document.totalCents), true);
  if (document.receivedCents > 0 || document.kind === "payment")
    pair(
      document.balanceCents > 0 ? "Recebido parcial" : "Total recebido",
      thermalMoney(document.receivedCents),
      true,
    );
  if (document.refundedCents > 0)
    pair("Devolvido", thermalMoney(document.refundedCents));
  rule();
  if (document.paymentIssue) {
    add("PAGAMENTO EM CONFERÊNCIA", { align: "center", bold: true });
  } else if (document.balanceCents === 0) {
    add("PAGO", { align: "center", bold: true, size: 13 });
  } else {
    add(document.balanceCents < 0 ? "VALOR A DEVOLVER" : "SALDO A PAGAR", {
      align: "center",
      bold: true,
    });
    add(thermalMoney(Math.abs(document.balanceCents)), {
      align: "center",
      bold: true,
      size: 13,
    });
  }
  if (document.balanceCents > 0 && document.receivedCents > 0)
    add("PAGAMENTO PARCIAL", { align: "center", bold: true });
  if (document.kind === "conference" && document.deliveryPayment) {
    const payment = document.deliveryPayment;
    rule();
    add("PAGAMENTO NA ENTREGA", { bold: true });
    for (const part of payment.parts)
      pair(
        methods[part.method] ?? part.method,
        thermalMoney(part.amountCents),
        true,
      );
    if (payment.invalid) add("CONFIRMAR DINHEIRO E TROCO", { bold: true });
    else if (payment.cashCents > 0) {
      if (payment.tenderCents !== null)
        pair("Cliente pagará com", thermalMoney(payment.tenderCents), true);
      if (payment.changeCents > 0 || payment.fundCents > 0) {
        add(`TROCO ${thermalMoney(payment.changeCents)}`, {
          bold: true,
          size: 14,
        });
        add(
          payment.acknowledged
            ? "RECEBIDO PELO ENTREGADOR"
            : payment.fundCents >= payment.changeCents
              ? "ENTREGUE · AGUARDANDO RECEBIMENTO"
              : "AGUARDANDO ENTREGA PELO CAIXA",
          { bold: true },
        );
      } else add("SEM TROCO", { bold: true });
    }
  }
  if (document.kind === "test")
    add("Confira acentos, margens e corte.", { align: "center" });
  add(
    `Emitido por: ${document.issuedBy.id ? `${document.issuedBy.id} · ` : ""}${document.issuedBy.name}`,
  );
  add("Valores registrados na emissão.", { align: "center" });
  if (lines.length > 2000) throw new Error("document_too_long");
  return { paperWidthMm: 80, printableWidthMm: 72, lines };
}

// DEC545: the same lines power the preview and the cashier's physical printer.
function receivablesLayout(document, { reprint = false } = {}) {
  const statement = document.receivables;
  if (
    !statement?.accounts?.length ||
    !["summary", "detailed"].includes(statement.format)
  )
    throw new Error("invalid_document");
  const accounts = statement.accounts;
  for (const a of accounts) {
    if (
      ![a.amountCents, a.appliedCents, a.balanceCents].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ) ||
      a.amountCents - a.appliedCents !== a.balanceCents
    )
      throw new Error("invalid_document");
  }
  if (
    new Set(accounts.map((a) => a.key)).size !== accounts.length ||
    accounts.reduce((s, a) => s + a.amountCents, 0) !== document.totalCents ||
    accounts.reduce((s, a) => s + a.appliedCents, 0) !==
      document.receivedCents ||
    accounts.reduce((s, a) => s + a.balanceCents, 0) !==
      document.balanceCents ||
    !Number.isSafeInteger(statement.overdueCents) ||
    statement.overdueCents < 0 ||
    statement.overdueCents > document.balanceCents
  )
    throw new Error("invalid_document");
  const lines = [];
  const add = (value, size = 10, bold = false, align = "left") =>
    thermalWrap(value, Math.floor(330 / size)).forEach((text) =>
      lines.push({ text, size, bold, align }),
    );
  const rule = () => add("------------------------------------", 9);
  const day = (value) =>
    value === null
      ? "Não informado"
      : new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Manaus" }).format(
          value,
        );
  add(
    document.company?.tradeName ||
      document.company?.legalName ||
      "Extrato do cliente",
    12,
    true,
    "center",
  );
  if (document.company)
    add(`CNPJ ${document.company.cnpj}`, 9, false, "center");
  rule();
  add("CONFERÊNCIA DE DÉBITOS", 12, true, "center");
  add(
    statement.format === "detailed" ? "EXTRATO DETALHADO" : "EXTRATO RESUMIDO",
    10,
    true,
    "center",
  );
  if (reprint) add("REIMPRESSÃO", 11, true, "center");
  add(document.customer, 14, true);
  add(`Cliente ${statement.clientCode}`);
  add(`Emissão: ${timestamp(document.issuedAt)}`, 9);
  add(
    `Por: ${document.issuedBy.id ? document.issuedBy.id + " | " : ""}${document.issuedBy.name}`,
    9,
  );
  for (const a of accounts) {
    rule();
    add(
      `Pedido ${a.number}${a.installment ? ` | Parcela ${a.installment}` : ""}`,
      12,
      true,
    );
    add(`Compra: ${day(a.purchasedAt)}`);
    add(
      a.dueAt === null
        ? "Vencimento não iniciado"
        : `Vencimento: ${day(a.dueAt)}`,
      10,
      true,
    );
    if (statement.format === "detailed") {
      add(a.modality);
      add(
        a.seller
          ? `Vendeu: ${a.seller.id ? a.seller.id + " | " : ""}${a.seller.name}`
          : "Vendedor não registrado",
      );
      add("Itens da venda (não só da parcela)", 9);
      for (const item of a.items) {
        add(
          `${item.quantity} ${item.saleUnit === "kg" ? "kg" : "un."} ${item.name}`,
          12,
          true,
        );
        add(thermalMoney(item.subtotalCents), 10, true, "right");
        for (const detail of item.details)
          add(
            `${detail.label}${detail.text ? ": " + detail.text : ""}`,
            10,
            ["Retiradas", "Adicionais", "Observação"].includes(detail.label),
          );
      }
    }
    add(
      `${a.installment ? "Valor da parcela" : "Valor da venda"}: ${thermalMoney(a.amountCents)}`,
    );
    if (a.appliedCents > 0) add(`Recebido: ${thermalMoney(a.appliedCents)}`);
    add(`Saldo: ${thermalMoney(a.balanceCents)}`, 12, true);
  }
  rule();
  add(`Vencido: ${thermalMoney(statement.overdueCents)}`, 11, true);
  add("TOTAL A RECEBER", 12, true);
  add(thermalMoney(document.balanceCents), 16, true, "right");
  rule();
  add("Apenas as contas selecionadas.", 9);
  add("Não é recibo de pagamento.", 10, true);
  lines.push({ text: "", size: 16, bold: false, align: "left" });
  add("Nome: ____________________________", 9);
  lines.push({ text: "", size: 16, bold: false, align: "left" });
  add("Assinatura: ______________________", 9);
  add("Data: ____/____/________", 9);
  add(`Documento ${document.number}`, 8);
  return lines;
}
