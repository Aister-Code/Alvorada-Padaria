// @vitest-environment jsdom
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
import { OperatorContext } from "@/auth/sessionCredential";
import { CatalogOperationFeedbackProvider } from "@/components/providers/catalogOperationFeedback";
import VendaPage from "./page";
const bridge = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
  query: vi.fn(),
  nonce: 0,
  drafts: new Map<string, { id: string; originVersion: string; value: unknown }>(),
}));
vi.mock("@/lib/localDrafts", () => ({
  readLocalDraft: async (scope: unknown) => bridge.drafts.get(JSON.stringify(scope)),
  writeLocalDraft: async (scope: unknown, value: { id: string; originVersion: string; value: unknown }) => {
    bridge.drafts.set(JSON.stringify(scope), structuredClone(value));
  },
  removeLocalDraft: async (scope: unknown, id: string) => {
    const key = JSON.stringify(scope);
    return bridge.drafts.get(key)?.id === id && bridge.drafts.delete(key);
  },
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : bridge.read(getFunctionName(ref), args),
  useMutation: () => bridge.write,
}));
vi.mock("@/pages/clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      bridge.write(getFunctionName(ref), args),
    query: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      bridge.query(getFunctionName(ref), args),
  }),
  clientRequestId: () => (++bridge.nonce).toString(16).padStart(64, "0"),
  clientErrorMessage: () => "Erro ao conectar. Tente novamente.",
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const operator = {
  operatorId: "QA471",
  name: "Teste",
  role: "gerente",
  units: ["matriz"],
};
const initialOrder = {
  pedidoId: "same" as never,
  numero: "000025",
  canalOrigem: "balcao",
  modalidade: "consumo_local",
};
const closed = vi.fn();
let detail: {
  pedido: Record<string, unknown>;
  itens: Record<string, unknown>[];
};
const product = {
  _id: "bread",
  name: "Misto Quente",
  documentalId: "4001",
  documentKey: "misto",
  categoryId: "food",
  price: 9,
  active: true,
  sellable: true,
  featured: false,
  hasOptions: false,
  options: [],
};
function view(reviewOnOpen = false, existingOrder = true) {
  return (
    <OperatorContext.Provider
      value={{
        credential: "4".repeat(64),
        ready: true,
        operator,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <CatalogOperationFeedbackProvider>
        <VendaPage
          operator={operator}
          onBack={vi.fn()}
          initialOrder={existingOrder ? initialOrder : undefined}
          onOrderClosed={closed}
          reviewOnOpen={reviewOnOpen}
        />
      </CatalogOperationFeedbackProvider>
    </OperatorContext.Provider>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  bridge.nonce = 0;
  bridge.drafts.clear();
  detail = {
    pedido: {
      _id: "same",
      numero: "000025",
      status: "aberto",
      statusEntidade: "ativo",
      clienteNomeSnapshot: "Aister",
      canalOrigem: "balcao",
      modalidadeAtendimento: "consumo_local",
      totalLiquido: 0,
    },
    itens: [],
  };
  bridge.write.mockResolvedValue({ version: 1 });
  bridge.read.mockImplementation((name: string) =>
    name === "venda/cart:detail"
      ? detail
      : name === "clients/manage:registryState"
        ? {
            general: {
              _id: "general",
              name: "Consumidor final",
              kind: "general",
              code: 1,
              complete: true,
            },
          }
        : name === "catalog/list:listProducts"
          ? [product]
          : name === "catalog/customizations:getProductConfiguration"
            ? { complementGroups: [], upgrades: [], pizzaConfiguration: null }
            : undefined,
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  Object.defineProperty(HTMLElement.prototype, "scrollTo", {
    value: vi.fn(),
    configurable: true,
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
describe("DEC471 — rascunho no PDV original", () => {
  it("DEC472 consulta uma revisão inicial sem confirmar automaticamente e preserva o hash ao confirmar", async () => {
    const item = {
      _id: "item",
      nomeProdutoSnapshot: "Misto Quente",
      quantidade: 1,
      precoProdutoSnapshot: 9,
      subtotal: 9,
      statusEntidade: "ativo",
    };
    detail = { pedido: { ...detail.pedido, totalLiquido: 9 }, itens: [item] };
    const review = {
      pedido: detail.pedido,
      itens: [item],
      issues: [],
      hash: "review-472",
    };
    bridge.query.mockResolvedValue(review);
    const previous = bridge.read.getMockImplementation()!;
    bridge.read.mockImplementation((name, args) =>
      name === "venda/cart:review" ? review : previous(name, args),
    );
    render(view(true));
    await waitFor(() =>
      expect(
        screen.getByRole("dialog", { name: "Revisar pedido" }),
      ).toBeTruthy(),
    );
    expect(bridge.query).toHaveBeenCalledTimes(1);
    expect(bridge.write).not.toHaveBeenCalled();
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Revisar pedido" })).getByRole(
        "button",
        { name: "Confirmar pedido" },
      ),
    );
    await waitFor(() =>
      expect(bridge.write).toHaveBeenCalledWith(
        "venda/cart:confirm",
        expect.objectContaining({
          pedidoId: "same",
          expectedReviewHash: "review-472",
        }),
      ),
    );
    await waitFor(() => expect(closed).toHaveBeenCalledTimes(1));
  });
  it("preserva pedido e cliente e Voltar na confirmação não grava", () => {
    render(view());
    expect(screen.getByLabelText("Cliente do pedido").textContent).toBe(
      "Aister",
    );
    expect(screen.getByText(/Pedido #000025/)).toBeTruthy();
    expect(bridge.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Encerrar rascunho" }));
    const confirmation = screen.getByRole("dialog", {
      name: "Encerrar este rascunho?",
    });
    expect(
      within(confirmation).getByText(
        "O registro e o histórico do pedido serão preservados.",
      ),
    ).toBeTruthy();
    expect(bridge.write).not.toHaveBeenCalled();
    fireEvent.click(
      within(confirmation).getByRole("button", { name: "Voltar" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(bridge.write).not.toHaveBeenCalled();
    expect(closed).not.toHaveBeenCalled();
  });
  it("encerra uma vez após confirmação e só retorna após salvar", async () => {
    let finish!: (value: unknown) => void;
    bridge.write.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    render(view());
    fireEvent.click(screen.getByRole("button", { name: "Encerrar rascunho" }));
    const confirmation = screen.getByRole("dialog", {
      name: "Encerrar este rascunho?",
    });
    const button = within(confirmation).getByRole("button", {
      name: "Encerrar rascunho",
    });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(bridge.write).toHaveBeenCalledOnce();
    expect(closed).not.toHaveBeenCalled();
    expect(bridge.write.mock.calls[0][0]).toBe("venda/cart:cancel");
    expect(bridge.write.mock.calls[0][1]).toMatchObject({
      pedidoId: "same",
      unit: "matriz",
      expectedState: expect.any(String),
      requestId: expect.any(String),
    });
    finish({ version: 1 });
    await waitFor(() => expect(closed).toHaveBeenCalledOnce());
  });
  it("repete a mesma operação após falha de rede sem recriar o pedido", async () => {
    bridge.write
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ version: 1 });
    render(view());
    fireEvent.click(screen.getByRole("button", { name: "Encerrar rascunho" }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Encerrar rascunho",
      }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Tentar novamente" }),
    );
    await waitFor(() => expect(closed).toHaveBeenCalledOnce());
    expect(bridge.write.mock.calls[0][1]).toEqual(
      bridge.write.mock.calls[1][1],
    );
  });
  it("inclui no mesmo carrinho e permanece na edição para confirmação explícita", async () => {
    bridge.write.mockImplementation(async () => {
      detail = {
        pedido: { ...detail.pedido, totalLiquido: 9 },
        itens: [
          {
            _id: "line",
            nomeProdutoSnapshot: "Misto Quente",
            quantidade: 1,
            precoProdutoSnapshot: 9,
            subtotal: 9,
            statusEntidade: "ativo",
          },
        ],
      };
      return { version: 1 };
    });
    render(view());
    const search = screen.getByRole("textbox", { name: "Buscar produto" });
    fireEvent.change(search, { target: { value: "4001" } });
    fireEvent.keyDown(search, { key: "Enter" });
    const add = await screen.findByRole("button", { name: /^Adicionar ·/ });
    await waitFor(() => expect(add.hasAttribute("disabled")).toBe(false));
    fireEvent.click(add);
    await waitFor(() => expect(bridge.write).toHaveBeenCalledOnce());
    expect(bridge.write.mock.calls[0][0]).toBe("venda/configuredItems:add");
    expect(bridge.write.mock.calls[0][1]).toMatchObject({
      pedidoId: "same",
      expectedItems: [],
    });
    expect(closed).not.toHaveBeenCalled();
    await screen.findByRole("button", { name: "Cancelar pedido" });
    expect(
      screen.getByRole("button", { name: "Confirmar pedido" }),
    ).toBeTruthy();
  });
});

describe("DEC-ERP-707 — rascunhos do PDV e Balcão", () => {
  it("recupera a quantidade e a observação do PDV após remontar a página e limpa após salvar", async () => {
    vi.stubGlobal("indexedDB", {});
    detail = { pedido: { ...detail.pedido, totalLiquido: 9 }, itens: [{
      _id: "line", nomeProdutoSnapshot: "Misto Quente", quantidade: 1,
      precoProdutoSnapshot: 9, subtotal: 9, statusEntidade: "ativo",
    }] };
    const first = render(view());
    const edit = await screen.findByRole("button", { name: "Editar Misto Quente" });
    await waitFor(() => expect(edit.hasAttribute("disabled")).toBe(false));
    fireEvent.click(edit);
    const note = screen.getByRole("textbox", { name: "Observação" });
    fireEvent.change(note, { target: { value: "Sem cebola" } });
    const dialog = within(screen.getByRole("dialog", { name: "Misto Quente" }));
    const quantity = dialog.getByRole("textbox", { name: /Quantidade/ });
    fireEvent.change(quantity, { target: { value: "3" } });
    await waitFor(() => expect(screen.getByText("Salvo neste aparelho")).toBeTruthy());
    expect(bridge.write).not.toHaveBeenCalled();
    first.unmount();

    render(view());
    const restored = within(await screen.findByRole("dialog", { name: "Misto Quente" }));
    expect((restored.getByRole("textbox", { name: "Observação" }) as HTMLTextAreaElement).value).toBe("Sem cebola");
    expect(Number((restored.getByRole("textbox", { name: /Quantidade/ }) as HTMLInputElement).value)).toBe(3);
    fireEvent.click(restored.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(bridge.write).toHaveBeenCalledWith("venda/cart:updateLine", expect.objectContaining({
      itemId: "line", quantity: 3, note: "Sem cebola",
    })));
    await screen.findByText("Confirmado no servidor");
    expect(bridge.drafts.size).toBe(0);
  });

  it("recarrega a revisão do Balcão e repete uma confirmação com o mesmo ID depois da perda da resposta", async () => {
    vi.stubGlobal("indexedDB", {});
    const item = {
      _id: "line", nomeProdutoSnapshot: "Misto Quente", quantidade: 1,
      precoProdutoSnapshot: 9, subtotal: 9, statusEntidade: "ativo",
    };
    detail = { pedido: { ...detail.pedido, totalLiquido: 9 }, itens: [item] };
    let review = { pedido: detail.pedido, itens: [item], issues: [], hash: "original" };
    bridge.query.mockImplementation(async () => review);
    const read = bridge.read.getMockImplementation()!;
    bridge.read.mockImplementation((name, args) => name === "venda/cart:review" ? review : read(name, args));
    bridge.write.mockImplementation(async (name: string) => {
      if (name === "venda/cart:saveReviewEdits") {
        review = { ...review, hash: "atual", itens: [{ ...item, quantidade: 2, subtotal: 18 }] };
        return review;
      }
      throw new Error("resposta perdida");
    });
    const first = render(view(true));
    await screen.findByRole("dialog", { name: "Revisar pedido" });
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Observação" }), { target: { value: "Para viagem" } });
    await screen.findByText("Salvo neste aparelho");
    first.unmount();

    const reopened = render(view(true));
    const line = within(await screen.findByRole("dialog", { name: "Misto Quente" }));
    expect((line.getByRole("textbox", { name: "Observação" }) as HTMLTextAreaElement).value).toBe("Para viagem");
    fireEvent.click(line.getByRole("button", { name: "Salvar" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Revisar pedido" }));
    expect(bridge.write.mock.calls[0][1]).toMatchObject({ changes: [{ note: "Para viagem" }] });
    fireEvent.click(dialog.getByRole("button", { name: "Confirmar pedido" }));
    await screen.findByRole("button", { name: "Tentar novamente" });
    const original = bridge.write.mock.calls[1];
    expect(original[0]).toBe("venda/cart:confirm");
    reopened.unmount();

    bridge.write.mockResolvedValue({ version: 1 });
    render(view(true));
    fireEvent.click(await screen.findByRole("button", { name: "Retomar envio do rascunho" }));
    await waitFor(() => expect(closed).toHaveBeenCalledOnce());
    expect(bridge.write.mock.calls[2]).toEqual(original);
    expect(bridge.drafts.size).toBe(0);
  });
  it("retoma uma venda rápida com o mesmo pedido após perder a resposta da inclusão inicial", async () => {
    vi.stubGlobal("indexedDB", {});
    bridge.write.mockRejectedValueOnce(new Error("resposta perdida"));
    const first = render(view(false, false));
    const search = screen.getByRole("textbox", { name: "Buscar produto" });
    await waitFor(() => expect(search.hasAttribute("disabled")).toBe(false));
    fireEvent.change(search, { target: { value: "4001" } });
    fireEvent.keyDown(search, { key: "Enter" });
    const add = await screen.findByRole("button", { name: /^Adicionar ·/ });
    fireEvent.click(add);
    await screen.findByRole("button", { name: "Retomar envio do rascunho" });
    expect(bridge.write).toHaveBeenCalledOnce();
    expect(JSON.stringify([...bridge.drafts.values()])).not.toContain("credential");
    const original = bridge.write.mock.calls[0];
    first.unmount();

    bridge.write.mockResolvedValue({ pedidoId: "same", numero: "000025" });
    render(view(false, false));
    fireEvent.click(await screen.findByRole("button", { name: "Retomar envio do rascunho" }));
    await screen.findByText(/Pedido #000025/);
    await screen.findByText("Confirmado no servidor");
    expect(bridge.write.mock.calls[1]).toEqual(original);
    expect([...bridge.drafts.keys()].every((key) => key.includes("pdv:ativo"))).toBe(true);
  });
});
