// @vitest-environment jsdom
// Conversation transport has its own contract suite; queue fixtures remain scoped.
vi.mock("../catalog/_components/OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
}));
vi.mock("../catalog/_components/OperationalStageConversations", () => ({
  OperationalStageConversations: () => null,
}));
vi.mock("../catalog/_components/useManualOrderContacts", () => ({
  useManualOrderContacts: () => ({ orders: [] }),
}));
vi.mock("../operations/ProductionPrintControl", () => ({
  ProductionPrintControl: () => <button>Imprimir ficha da cozinha</button>,
}));
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { PresencialWorkPanel } from "./PresencialWorkPanel";
const transport = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/pages/dashboard/_lib/useOperationalQueueNotices", () => ({
  useQueueRowsViewed: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip"
      ? undefined
      : getFunctionName(ref) === "operations/changes:detail"
        ? { changes: [], cancelled: false }
        : getFunctionName(ref) === "operations/returns:availability"
          ? {
              canApply: false,
              targets: [],
              fingerprint: "fixture",
              stage: "Em preparo",
            }
          : transport.read(getFunctionName(ref), args),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => "e".repeat(64),
}));
const scope = {
  credential: "a".repeat(64),
  unit: "matriz",
  sector: "cozinha" as const,
};
beforeEach(() => {
  vi.clearAllMocks();
  transport.write.mockResolvedValue({ version: 2 });
  transport.read.mockImplementation((name: string) =>
    name === "operations/orderPrints:history"
      ? []
      : name.endsWith(":queue")
        ? {
            page: [
              {
                id: "item",
                pedidoId: "order",
                numero: "000003",
                name: "Suco",
                quantity: 1,
                modalidade: "mesa",
                mesaArea: "calcada",
                mesaNumero: 1,
              },
            ],
            isDone: true,
            continueCursor: "",
          }
        : {
            numero: "000003",
            modalidade: "mesa",
            mesaArea: "calcada",
            mesaNumero: 1,
            items: [
              {
                id: "item",
                name: "Suco",
                quantity: 1,
                version: 1,
                state: "em_producao",
                note: "Sem gelo",
                description: "Suco de polpa",
                option: "500 ml",
                optionType: "volume",
                additions: [],
              },
            ],
          },
  );
});
afterEach(() => cleanup());
describe("DEC-CATALOGO-254 — fila presencial de preparo", () => {
  it("DEC-340: mantém receita e comando fora do histórico e revela só a próxima etapa ao expandir", () => {
    render(<PresencialWorkPanel scope={scope} />);
    expect(screen.queryByLabelText("Resumo das etapas do pedido")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: /^Pedido(?: #[^\s]+)?$/ }),
    );
    expect(screen.getByText("Sem gelo")).toBeTruthy();
    const complete = screen.getByRole("button", { name: "Concluir preparo" });
    expect(screen.queryByRole("list", { name: "Etapas do pedido" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
    expect(
      screen.getByRole("listitem", { name: "Preparo: Em andamento" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("listitem", { name: "Preparo concluído: A seguir" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Concluir preparo" })).toBe(
      complete,
    );
    expect(transport.read).toHaveBeenCalledWith(
      "venda/presencialPreparation:detail",
      { ...scope, pedidoId: "order" },
    );
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("integra com a tela do Cardápio sem enviar mode às operações presenciais", async () => {
    const integratedScope = { ...scope, mode: "producao" as const };
    render(<PresencialWorkPanel scope={integratedScope} />);
    expect(transport.read).toHaveBeenCalledWith(
      "venda/presencialPreparation:queue",
      { ...scope, paginationOpts: { numItems: 20, cursor: null } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: /^Pedido(?: #[^\s]+)?$/ }),
    );
    expect(transport.read).toHaveBeenCalledWith(
      "venda/presencialPreparation:detail",
      { ...scope, pedidoId: "order" },
    );
    fireEvent.click(screen.getByRole("button", { name: "Concluir preparo" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0][1]).toEqual({
      ...scope,
      itemId: "item",
      expectedVersion: 1,
      requestId: "e".repeat(64),
    });
  });
  it("uma falha da fila presencial preserva os outros pedidos na mesma tela", () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    transport.read.mockImplementation(() => {
      throw new Error("presencial_unavailable");
    });
    render(
      <>
        <button>Pedido do Cardápio</button>
        <PresencialWorkPanel scope={scope} />
      </>,
    );
    expect(
      screen.getByRole("button", { name: "Pedido do Cardápio" }),
    ).toBeTruthy();
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
    errorLog.mockRestore();
  });
  it("não exige aceite, conserva descrição/opção e mostra conclusão por item sem valores", async () => {
    render(<PresencialWorkPanel scope={scope} />);
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: /^Pedido(?: #[^\s]+)?$/ }),
    );
    expect(screen.getByText(/Calçada 01/)).toBeTruthy();
    expect(screen.getByText("500 ml")).toBeTruthy();
    expect(screen.getByText("Sem gelo")).toBeTruthy();
    expect(screen.queryByText(/R\$/)).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Aceitar|Iniciar/ }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Concluir preparo" }));
    await waitFor(() =>
      expect(transport.write).toHaveBeenCalledWith(
        "venda/presencialPreparation:complete",
        expect.objectContaining({
          ...scope,
          itemId: "item",
          expectedVersion: 1,
        }),
      ),
    );
    expect(await screen.findByText("Seus itens foram concluídos")).toBeTruthy();
  });
  it("falha preserva item e chave da operação para repetir", async () => {
    transport.write.mockRejectedValueOnce(new Error("offline"));
    render(<PresencialWorkPanel scope={scope} />);
    fireEvent.click(
      screen.getByRole("button", { name: /^Pedido(?: #[^\s]+)?$/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Concluir preparo" }));
    expect(
      await screen.findByText("Não foi possível salvar. Tente novamente."),
    ).toBeTruthy();
    const args = transport.write.mock.calls[0][1];
    fireEvent.click(screen.getByRole("button", { name: "Concluir preparo" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[1][1]).toEqual(args);
  });
  it("Separação usa o mesmo componente com ação própria e volta sem gravar", () => {
    render(<PresencialWorkPanel scope={{ ...scope, sector: "atendimento" }} />);
    fireEvent.click(
      screen.getByRole("button", { name: /^Pedido(?: #[^\s]+)?$/ }),
    );
    expect(
      screen.getByRole("button", { name: "Concluir separação" }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /^Pedido(?: #[^\s]+)?$/ }),
    );
    expect(
      screen.getByRole("button", { name: /^Pedido(?: #[^\s]+)?$/ }),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC-CATALOGO-333: detalhe sem itens não inventa conclusão e conserva card aberto até recolher", () => {
    const defaultRead = transport.read.getMockImplementation()!;
    let cleared = false;
    transport.read.mockImplementation((name: string, args: unknown) => {
      if (cleared && name === "venda/presencialPreparation:queue")
        return { page: [], isDone: true, continueCursor: "" };
      if (cleared && name === "venda/presencialPreparation:detail")
        return { numero: "000003", modalidade: "mesa", items: [] };
      return defaultRead(name, args);
    });
    const { rerender } = render(<PresencialWorkPanel scope={scope} />);
    const title = "Pedido #000003";
    fireEvent.click(screen.getByRole("button", { name: title }));
    expect(screen.getByText("Sem gelo")).toBeTruthy();
    cleared = true;
    rerender(<PresencialWorkPanel scope={scope} />);
    expect(
      screen.getByRole("button", { name: title }).getAttribute("aria-expanded"),
    ).toBe("true");
    expect(screen.getAllByText("Sem itens neste setor").length).toBeGreaterThan(
      0,
    );
    for (const label of ["Preparo", "Preparo concluído"]) {
      expect(
        screen.queryByRole("listitem", { name: `${label}: A seguir` }),
      ).toBeNull();
      expect(
        screen.queryByRole("listitem", { name: `${label}: Concluído` }),
      ).toBeNull();
    }
    expect(
      screen.queryByRole("button", { name: "Concluir preparo" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: title }));
    expect(screen.queryByRole("button", { name: title })).toBeNull();
    expect(screen.getByText("Nenhum item presencial em preparo.")).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it.each([false, true])(
    "DEC-342: telefone/pagamento permanecem visíveis e os detalhes presenciais são lazy, noite=%s",
    (night) => {
      const defaultRead = transport.read.getMockImplementation()!;
      const defaultQueue = defaultRead("venda/presencialPreparation:queue");
      const scopedQueue = {
        ...defaultQueue,
        page: [
          {
            ...defaultQueue.page[0],
            sentAt: 1,
            cardSummary: {
              customerName: "Ana",
              submittedAt: 1791222000000,
              itemSummary: "Suco",
              itemCount: 1,
              basketNumbers: [],
              phone: "69999991000",
              payment: {
                method: "dinheiro",
                cashChange: null,
                cashTenderCents: null,
                changeCents: 750,
              },
            },
          },
        ],
      };
      transport.read.mockImplementation((name: string, args: unknown) =>
        name === "venda/presencialPreparation:queue"
          ? scopedQueue
          : defaultRead(name, args),
      );
      render(
        <div className={night ? "dark" : undefined}>
          <PresencialWorkPanel scope={scope} />
        </div>,
      );
      expect(screen.getByText("Ana")).toBeTruthy();
      expect(
        screen
          .getByText("69999991000")
          .closest("[data-order-card-header-phone]"),
      ).toBeTruthy();
      expect(screen.getByText("Dinheiro")).toBeTruthy();
      expect(screen.getByText(/Troco · R\$\s*7,50/)).toBeTruthy();
      expect(screen.queryByText("Sem troco")).toBeNull();
      expect(screen.queryByText(/na mesa|Pago/)).toBeNull();
      expect(
        screen.getByRole("button", { name: "Imprimir ficha da cozinha" }),
      ).toBeTruthy();
      expect(
        screen.queryByRole("button", { name: "Pedido #000003 · Suco" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", {
          name: /^Entrega|^Expandir pedido|^Recolher pedido/,
        }),
      ).toBeNull();
      expect(screen.queryByRole("button", { name: /^Pedido \d/ })).toBeNull();
      expect(screen.queryByText("Sem gelo")).toBeNull();
      expect(
        transport.read.mock.calls.some(
          ([name]) => name === "venda/presencialPreparation:detail",
        ),
      ).toBe(false);
      const history = screen.getByRole("button", { name: "Histórico" });
      fireEvent.click(history);
      expect(
        screen.getByRole("list", { name: "Histórico do pedido" }),
      ).toBeTruthy();
      expect(screen.queryByText("Sem gelo")).toBeNull();
      expect(transport.read).toHaveBeenCalledWith(
        "venda/presencialPreparation:detail",
        { ...scope, pedidoId: "order" },
      );
      fireEvent.click(
        screen.getByRole("button", { name: /^Pedido(?: #[^\s]+)?$/ }),
      );
      expect(screen.getByText("Sem gelo")).toBeTruthy();
      fireEvent.click(history);
      expect(screen.getByText("Sem gelo")).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", { name: /^Pedido(?: #[^\s]+)?$/ }),
      );
      expect(screen.queryByText("Sem gelo")).toBeNull();
      expect(screen.getByText("Dinheiro")).toBeTruthy();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it("DEC-342: status em produção sem envio factual não habilita impressão", () => {
    render(<PresencialWorkPanel scope={scope} />);
    expect(
      screen.queryByRole("button", { name: "Imprimir ficha da cozinha" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
});

it("DEC480 preparo presencial acompanha resumo atual fora da página sem remontar a consulta", () => {
  const previous = transport.read.getMockImplementation()!;
  const baseDetail = previous("venda/presencialPreparation:detail", {
    ...scope,
    pedidoId: "order",
  });
  const baseRow = previous("venda/presencialPreparation:queue", {}).page[0];
  let moved = false;
  transport.read.mockImplementation((name: string, args: unknown) =>
    name === "venda/presencialPreparation:queue"
      ? { page: moved ? [] : [baseRow], isDone: true, continueCursor: "" }
      : name === "venda/presencialPreparation:detail"
        ? {
            ...baseDetail,
            summary: {
              ...baseRow,
              quantity: 2,
              cardSummary: {
                basketNumbers: [],
                itemSummary: "Suco",
                itemCount: 2,
                totalCents: moved ? 6900 : 6000,
              },
            },
          }
        : previous(name, args),
  );
  const ui = render(<PresencialWorkPanel scope={scope} />);
  fireEvent.click(
    screen.getByRole("button", { name: /^Pedido(?: #[^\s]+)?$/ }),
  );
  const note = screen.getByText("Sem gelo");
  moved = true;
  ui.rerender(<PresencialWorkPanel scope={scope} />);
  expect(screen.getByText("Sem gelo")).toBe(note);
  expect(screen.getAllByText(/69,00/).length).toBeGreaterThan(0);
  expect(
    screen
      .getByRole("button", { name: /^Pedido(?: #[^\s]+)?$/ })
      .getAttribute("aria-expanded"),
  ).toBe("true");
  expect(transport.write).not.toHaveBeenCalled();
});
