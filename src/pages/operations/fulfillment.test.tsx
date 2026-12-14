// @vitest-environment jsdom
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
// Conversation transport has its own contract suite; queue fixtures remain scoped.
vi.mock("../catalog/_components/OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
}));
vi.mock("../catalog/_components/useManualOrderContacts", () => ({
  useManualOrderContacts: () => ({ orders: [] }),
}));
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { OrderConferenceBoard } from "./OrderConferenceBoard";

const transport = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
}));
vi.mock("./OrderActionsMenu", () => ({
  OrderActionsMenu: () => <button>Ações do pedido</button>,
}));
vi.mock("./BasketControl", () => ({
  BasketControl: () => <p>Controle de cestinhas</p>,
}));
vi.mock("@/pages/clientes/clientRequests", () => ({
  useClientRequests: () => ({
    query: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      Promise.resolve(transport.read(getFunctionName(ref), args)),
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => "b".repeat(64),
}));

const actor = {
  operatorId: "operator",
  name: "Colaborador fictício",
  role: "gerente",
};
const base = {
  id: "conference",
  reviewFingerprint: "e".repeat(64),
  number: "Pedido #000001",
  label: "Ana · Entrega",
  version: 3,
  order: { kind: "catalog", requestId: "request" },
  state: "claimed",
  destination: "delivery",
  canAct: true,
  canServe: false,
  checkedKeys: [] as string[],
  changed: false,
  cancelled: false,
  sender: { actor, at: 100 },
  owner: { actor, at: 150 },
  confirmed: { actor, at: 175 },
  released: null as null | { actor: typeof actor; at: number },
  service: null,
  impediment: "",
  numbers: [] as string[],
  basketState: null,
  basketIssue: "",
  items: [
    {
      key: "pizza",
      name: "Pizza M · Dois sabores",
      quantity: 1,
      sector: "cozinha",
      prepared: false,
      details: ["Calabresa / Frango", "Sem cebola"],
    },
  ],
};
let row: typeof base, queue: (typeof base)[];
beforeEach(() => {
  vi.clearAllMocks();
  row = structuredClone(base);
  queue = [row];
  transport.read.mockImplementation((name: string) =>
    name === "operations/fulfillment:queue"
      ? queue
      : name === "operations/cashHandoff:detail"
        ? null
        : name === "operations/orderPrints:history"
        ? []
        : name === "operations/fulfillment:detail"
          ? { ...row, events: [] }
          : name === "operations/fulfillment:productionPrintContext"
            ? row.cancelled
              ? null
              : { version: row.version, printFingerprint: "current" }
            : undefined,
  );
  transport.write.mockImplementation((_, args) =>
    Promise.resolve(
      args.action === "print"
        ? {
            version: row.version + 1,
            printDocument: {
              number: row.number,
              label: row.label,
              version: row.version,
              printedAt: 1000,
              printedBy: "Emissor fictício",
              numbers: row.numbers,
              items: row.items,
            },
          }
        : { version: 4 },
    ),
  );
});
afterEach(cleanup);
const view = () => (
  <OrderConferenceBoard credential={"a".repeat(64)} unit="matriz" />
);
const open = () => fireEvent.click(pedido(`${row.number} · ${row.label}`));

describe("DEC-CATALOGO-349: fila factual da conferência", () => {
  it.each(
    (
      [
        ["delivery", "Liberar para entrega", "Encaminhado à entrega."],
        ["counter", "Liberar para retirada", "Pronto para retirada."],
        ["table", "Liberar para servir", "Pronto para servir."],
      ] as const
    ).flatMap(([destination, label, success]) =>
      [false, true].map((night) => [destination, label, success, night] as const),
    ),
  )(
    "DEC375 %s libera pela ação %s e confirma %s sem antecipar recebimento ou saída, noite=%s",
    async (destination, label, success, night) => {
      document.documentElement.classList.toggle("dark", night);
      row = { ...row, destination };
      row.items[0].prepared = true;
      queue = [row];
      render(view());
      open();
      fireEvent.click(screen.getByRole("button", { name: label }));
      await screen.findByText(success);
      expect(transport.write).toHaveBeenCalledTimes(1);
      expect(transport.write.mock.calls[0][1]).toMatchObject({
        action: "release",
        order: row.order,
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
      });
      expect(transport.write.mock.calls[0][1]).not.toHaveProperty("actor");
    },
  );
  it.each([false, true])(
    "DEC371 confirma e libera uma única vez com mensagem verde, noite=%s",
    async (night) => {
      row.items[0].prepared = true;
      render(<div className={night ? "dark" : undefined}>{view()}</div>);
      expect(screen.queryByText(/cestinhas/i)).toBeNull();
      const button = screen.getByRole("button", {
        name: "Liberar para entrega",
      });
      fireEvent.click(button);
      fireEvent.click(button);
      const status = await screen.findByText("Encaminhado à entrega.");
      expect(status.closest('[role="status"]')?.className).toContain(
        "bg-emerald-50",
      );
      expect(transport.write).toHaveBeenCalledOnce();
      expect(transport.write.mock.calls[0][1]).toMatchObject({
        action: "release",
        expectedVersion: 3,
        expectedFingerprint: row.reviewFingerprint,
      });
      expect(transport.write.mock.calls[0][1]).not.toHaveProperty("actor");
    },
  );
  it("DEC371 erro não anuncia liberação nem perde as escolhas", async () => {
    row.items[0].prepared = true;
    transport.write.mockRejectedValueOnce(new Error("offline"));
    render(view());
    open();
    fireEvent.click(
      screen.getByRole("button", { name: "Liberar para entrega" }),
    );
    await screen.findByRole("alert");
    expect(screen.queryByText("Pedido conferido.")).toBeNull();
    expect(screen.getByText("Sem cebola")).toBeTruthy();
  });
  it("destaca Fila/Histórico na faixa atual e preserva seleção e consulta", () => {
    const { container } = render(view());
    const badge = () =>
      container.querySelector("[data-operational-queue-badge]");
    expect(badge()?.textContent).toBe("Fila");
    const history = screen.getByRole("button", { name: "Ver histórico" });
    expect(history.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(history);
    expect(badge()?.textContent).toBe("Histórico");
    expect(transport.read).toHaveBeenCalledWith(
      "operations/fulfillment:queue",
      expect.objectContaining({
        credential: "a".repeat(64),
        unit: "matriz",
        history: true,
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Ver fila" }));
    expect(badge()?.textContent).toBe("Fila");
    expect(transport.read).toHaveBeenCalledWith(
      "operations/fulfillment:queue",
      expect.objectContaining({ history: false }),
    );
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("a fila carregando não recebe total inferido nem muda seu leitor", () => {
    transport.read.mockReturnValue(undefined);
    const { container } = render(view());
    expect(
      container.querySelector("[data-operational-queue-badge]")?.textContent,
    ).toBe("Fila");
    expect(screen.getByRole("status").textContent).toBe("Carregando...");
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC371 alternar Grade/Lista conserva busca e pedido expandido sem gravação", () => {
    localStorage.removeItem("alvorada_order_queue_view");
    const { container } = render(view());
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Nome, celular ou pedido" }),
      { target: { value: "Ana" } },
    );
    open();
    fireEvent.click(
      screen.getByRole("button", { name: "Grade de duas colunas" }),
    );
    expect(
      container.querySelector('[data-order-queue-layout="grid"]'),
    ).toBeTruthy();
    expect(container.querySelector("[data-order-card-expanded]")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Lista de uma coluna" }),
    );
    expect(
      (
        screen.getByRole("searchbox", {
          name: "Nome, celular ou pedido",
        }) as HTMLInputElement
      ).value,
    ).toBe("Ana");
    expect(
      pedido(`${row.number} · ${row.label}`).getAttribute("aria-expanded"),
    ).toBe("true");
    expect(transport.write).not.toHaveBeenCalled();
    localStorage.removeItem("alvorada_order_queue_view");
  });
});

describe("DEC-CATALOGO-333 — conferência dentro do card", () => {
  it.each([false, true])(
    "DEC-343 identifica o pedido e mostra a impressão uma única vez no histórico, noite=%s",
    (night) => {
      const print = {
        _id: "print-event",
        action: "print",
        note: "Registro bruto de impressão",
        fact: { actor, at: Date.parse("2026-10-13T17:55:00Z") },
      };
      transport.read.mockImplementation((name: string) =>
        name === "operations/fulfillment:queue"
          ? queue
          : name === "operations/orderPrints:history"
            ? [print]
            : name === "operations/fulfillment:detail"
              ? { ...row, events: [print] }
              : undefined,
      );
      render(<div className={night ? "dark" : undefined}>{view()}</div>);
      expect(
        screen.getByRole("button", { name: "Pedido #000001" }),
      ).toBeTruthy();
      expect(
        transport.read.mock.calls.some(
          ([name]) => name === "operations/fulfillment:detail",
        ),
      ).toBe(false);
      fireEvent.click(
        screen.getByRole("button", { name: "Histórico do pedido" }),
      );
      expect(screen.getAllByText("Ficha de produção emitida")).toHaveLength(1);
      expect(screen.queryByText("Registro bruto de impressão")).toBeNull();
      const printed = screen.getByText("Ficha de produção emitida").closest("li");
      expect(printed).toBeTruthy();
      expect(printed?.textContent?.replace(/\s+/g, " ")).toMatch(
        /Colaborador fictício · 13\/10\/2026,? 13:55/,
      );
      expect(
        printed?.querySelector("time")?.getAttribute("datetime"),
      ).toBe("2026-10-13T17:55:00.000Z");
      expect(
        transport.read.mock.calls.filter(
          ([name]) => name === "operations/fulfillment:detail",
        ),
      ).toHaveLength(1);
      expect(transport.read).toHaveBeenCalledWith(
        "operations/orderPrints:history",
        { credential: "a".repeat(64), unit: "matriz", order: row.order },
      );
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it("DEC-341: abre e foca o pedido exato fora da fila corrente, preservando unidade e atualização", () => {
    const other = {
      ...row,
      id: "other",
      number: "Pedido #000002",
      label: "Bruno · Entrega",
      order: { kind: "catalog", requestId: "other-request" },
    };
    queue = [other];
    const element = () => (
      <OrderConferenceBoard
        credential={"a".repeat(64)}
        unit="matriz"
        initialOrder={base.order as never}
      />
    );
    const current = render(element());
    const title = `${base.number} · ${base.label}`;
    expect(pedido(title).getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(pedido(title));
    for (const [name, args] of transport.read.mock.calls.filter(([name]) =>
      name.startsWith("operations/fulfillment:"),
    )) {
      expect(args.unit).toBe("matriz");
      if (name.endsWith(":detail")) expect(args.order).toEqual(base.order);
    }
    queue = [];
    row = { ...row, version: 4 };
    current.rerender(element());
    expect(pedido(title).getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(pedido(title));
    current.rerender(element());
    expect(screen.queryByRole("article", { name: title })).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC371 histórico factual não exige assumir, checklist ou cestinhas", () => {
    render(view());
    open();
    const release = screen.getByRole("button", {
      name: "Liberar para entrega",
    });
    expect(release.hasAttribute("disabled")).toBe(true);
    fireEvent.click(
      screen.getByRole("button", { name: "Histórico do pedido" }),
    );
    expect(
      screen.getByRole("listitem", { name: "Encaminhado: Concluído" }),
    ).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Assumir pedido" })).toBeNull();
    expect(screen.queryByText("Cestinhas numeradas")).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC371 carrega escolhas ao expandir e não antecipa preparo", () => {
    render(view());
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "operations/fulfillment:detail",
      ),
    ).toBe(false);
    open();
    expect(screen.getByText("Sem cebola")).toBeTruthy();
    expect(screen.queryByText("Pronto para conferir")).toBeNull();
    expect(
      screen
        .getByRole("button", { name: "Liberar para entrega" })
        .hasAttribute("disabled"),
    ).toBe(true);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(document.querySelector("button button")).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC371 mantém pedido expandido e fatos atuais ao mudar de fila", () => {
    const mounted = render(view());
    open();
    queue = [];
    row = {
      ...row,
      state: "released",
      version: 4,
      released: { actor, at: 200 },
    };
    mounted.rerender(view());
    expect(screen.getByText(/Conferido por Colaborador fictício/)).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Liberar para entrega" }),
    ).toBeNull();
    expect(
      pedido("Pedido #000001 · Ana · Entrega").getAttribute("aria-expanded"),
    ).toBe("true");
    expect(transport.write).not.toHaveBeenCalled();
    open();
    expect(screen.getByText("Nenhum pedido nesta fila.")).toBeTruthy();
  });
  it.each([
    ["table", "Confirmar que foi servido"],
    ["counter", "Confirmar retirada"],
  ])(
    "DEC385 mantém serviço de %s no pedido aberto após encaminhar",
    (destination, label) => {
      row = { ...row, destination, canServe: true };
      queue = [row];
      const mounted = render(view());
      open();
      queue = [];
      row = {
        ...row,
        state: "released",
        version: 4,
        released: { actor, at: 200 },
      };
      mounted.rerender(view());
      expect(screen.getByRole("button", { name: label })).toBeTruthy();
      expect(
        screen.queryByRole("button", { name: "Pedido conferido" }),
      ).toBeNull();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it("mostra impedimentos sem expansão e mantém histórico recolhido", () => {
    row = {
      ...row,
      impediment: "Embalagem em falta",
      basketIssue: "Cestinha precisa de revisão",
    };
    queue = [row];
    render(view());
    expect(screen.getByText("Impedimento: Embalagem em falta")).toBeTruthy();
    expect(screen.queryByText("Cestinha precisa de revisão")).toBeNull();
    open();
    expect(
      screen
        .getByRole("button", { name: "Histórico do pedido" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("DEC-CATALOGO-335 — consulta da conferência", () => {
  it("envia busca ao servidor e descarta o resumo retido sem alterar a conferência", () => {
    transport.read.mockImplementation(
      (name: string, args: { search?: string }) =>
        name === "operations/fulfillment:queue"
          ? args.search
            ? []
            : queue
          : undefined,
    );
    render(view());
    open();
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Nome, celular ou pedido" }),
      { target: { value: "69999991111" } },
    );
    expect(transport.read).toHaveBeenCalledWith(
      "operations/fulfillment:queue",
      expect.objectContaining({
        search: "69999991111",
        history: false,
        unit: "matriz",
      }),
    );
    expect(
      screen.queryByRole("button", { name: "Pedido #000001 · Ana · Entrega" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("DEC-ERP-336 — ficha da cozinha em 80 mm", () => {
  afterEach(() => vi.restoreAllMocks());

  function printWindow() {
    const popup = {
      document: document.implementation.createHTMLDocument(""),
      opener: window,
      closed: false,
      print: vi.fn(),
      focus: vi.fn(),
      close: vi.fn(),
    };
    vi.spyOn(window, "open").mockReturnValue(popup as unknown as Window);
    return popup;
  }

  it("preserva os dados e imprime apenas após autorização, com papel térmico e altura atualizada", async () => {
    const popup = printWindow();
    row.numbers = ["17", "18"];
    row.items[0].name = "Pizza média · Calabresa e frango com catupiry";
    row.items[0].details.push("Observação longa: " + "x".repeat(200));
    render(view());
    open();
    fireEvent.click(
      screen.getByRole("button", { name: "Imprimir ficha da cozinha" }),
    );
    await waitFor(() => expect(popup.print).toHaveBeenCalledOnce());
    expect(transport.write).toHaveBeenCalledOnce();
    expect(transport.write).toHaveBeenCalledWith(
      "operations/fulfillment:change",
      expect.objectContaining({
        action: "print",
        order: base.order,
        expectedVersion: 3,
        operationId: "b".repeat(64),
      }),
    );
    const paper = popup.document.querySelector<HTMLElement>(".paper")!;
    expect(paper.getAttribute("aria-label")).toBe("Ficha de produção");
    for (const value of [
      "ALVORADA · Pedido #000001",
      "Ana · Entrega · revisão 3",
      "Emitido por: Emissor fictício",

      "01 un. " + row.items[0].name + " · Cozinha",
      ...row.items[0].details,
      "□ Preparado   □ Conferido",
      "Confirme o preparo físico e a conferência no ERP antes de liberar o pedido.",
    ])
      expect(paper.textContent).toContain(value);
    expect(paper.querySelector("button")).toBeNull();
    const styles = popup.document.head.textContent;
    expect(styles).toContain("width:80mm;padding:4mm");
    expect(styles).toContain("color:#000;font-family:Arial");
    expect(styles).toContain("background:#fff;overflow-wrap:anywhere");
    expect(styles).toContain(".toolbar{display:none}");
    expect(styles).not.toContain("dark:");
    expect(popup.document.getElementById("production-page")?.textContent).toBe(
      "@page{size:80mm 50mm;margin:0}",
    );
    paper.getBoundingClientRect = () => ({ height: 1000 }) as DOMRect;
    popup.document.querySelector<HTMLButtonElement>("button")!.click();
    expect(popup.document.getElementById("production-page")?.textContent).toBe(
      "@page{size:80mm 267mm;margin:0}",
    );
    expect(popup.print).toHaveBeenCalledTimes(2);
    expect(popup.document.querySelectorAll("#production-page")).toHaveLength(1);
    expect(transport.write).toHaveBeenCalledOnce();
    expect(row.items[0].prepared).toBe(false);
  });

  it("mantém nomes e escolhas como texto literal, sem injetar HTML", async () => {
    const popup = printWindow();
    row.label = '<img src=x onerror="alert(1)">';
    row.items[0].name = "Pizza <script>alert(1)</script>";
    row.items[0].details = ["Sem cebola <iframe src=x>"];
    render(view());
    open();
    fireEvent.click(
      screen.getByRole("button", { name: "Imprimir ficha da cozinha" }),
    );
    await waitFor(() => expect(popup.print).toHaveBeenCalledOnce());
    expect(popup.document.querySelector("img,script,iframe")).toBeNull();
    expect(popup.document.querySelector(".paper")?.textContent).toContain(
      row.label,
    );
    expect(popup.document.querySelector(".paper")?.textContent).toContain(
      row.items[0].name,
    );
    expect(popup.document.querySelector(".paper")?.textContent).toContain(
      row.items[0].details[0],
    );
  });

  it("não registra impressão se o navegador bloquear a janela", () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    render(view());
    open();
    fireEvent.click(
      screen.getByRole("button", { name: "Imprimir ficha da cozinha" }),
    );
    expect(transport.write).not.toHaveBeenCalled();
  });

  it("fecha a janela e não imprime quando o registro autorizado é rejeitado", async () => {
    const popup = printWindow();
    transport.write.mockRejectedValueOnce(new Error("conference_conflict"));
    render(view());
    open();
    fireEvent.click(
      screen.getByRole("button", { name: "Imprimir ficha da cozinha" }),
    );
    await waitFor(() => expect(popup.close).toHaveBeenCalledOnce());
    expect(popup.print).not.toHaveBeenCalled();
    expect(popup.document.querySelector(".paper")).toBeNull();
  });

  it.each([{ state: "pending" }, { canAct: false }, { changed: true }])(
    "DEC-341: impressão validada independe de claim ou estado de revisão %j",
    async (restriction) => {
      row = { ...row, ...restriction };
      queue = [row];
      const popup = printWindow();
      render(view());
      const button = screen.getByRole("button", {
        name: "Imprimir ficha da cozinha",
      });
      expect(button.hasAttribute("disabled")).toBe(false);
      fireEvent.click(button);
      await waitFor(() => expect(popup.print).toHaveBeenCalledOnce());
      expect(
        pedido(`${row.number} · ${row.label}`).getAttribute("aria-expanded"),
      ).toBe("false");
      expect(transport.write).toHaveBeenCalledOnce();
      expect(transport.write.mock.calls[0][1].action).toBe("print");
      expect(row.items[0].prepared).toBe(false);
    },
  );
  it("DEC-341: cancelado não mostra a ação nem emite ficha", () => {
    row = { ...row, cancelled: true };
    queue = [row];
    const popup = printWindow();
    render(view());
    open();
    expect(
      screen.queryByRole("button", { name: "Imprimir ficha da cozinha" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
    expect(popup.print).not.toHaveBeenCalled();
  });
});

function pedido(name: string | RegExp) {
  return within(screen.getByRole("article", { name })).getByRole("button", {
    name: /^Pedido(?: #[^\s]+)?(?: · \d+ itens?)?$/,
  });
}

it("DEC480 conferência renova o resumo selecionado mesmo depois de sair da fila", () => {
  const previous = transport.read.getMockImplementation()!;
  let moved = false;
  const original = {
    ...row,
    cardSummary: {
      basketNumbers: [],
      itemSummary: "Pizza",
      itemCount: 1,
      totalCents: 6000,
    },
  };
  const current = {
    ...original,
    version: 4,
    cardSummary: { ...original.cardSummary, totalCents: 6900, itemCount: 2 },
  };
  transport.read.mockImplementation((name: string, args: unknown) =>
    name === "operations/fulfillment:queue"
      ? moved
        ? []
        : [original]
      : name === "operations/fulfillment:detail"
        ? { ...(moved ? current : original), events: [] }
        : previous(name, args),
  );
  const ui = render(view());
  fireEvent.click(screen.getByRole("button", { name: /^Pedido(?:\s|$)/ }));
  const card = screen.getByRole("article", {
    name: row.number + " · " + row.label,
  });
  moved = true;
  ui.rerender(view());
  expect(
    screen.getByRole("article", { name: row.number + " · " + row.label }),
  ).toBe(card);
  expect(card.textContent).toMatch(/69,00/);
  expect(
    within(card)
      .getByRole("button", { name: /^Pedido(?:\s|$)/ })
      .getAttribute("aria-expanded"),
  ).toBe("true");
  expect(transport.write).not.toHaveBeenCalled();
});
