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
import { ConvexError } from "convex/values";
import type { Id } from "@/convex/_generated/dataModel";
import { OrderCancellations } from "./OrderCancellations";
import type { CancellationRecord } from "./cancellationReferences";

const transport = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
  nonce: 0,
}));
vi.mock("convex/react", () => ({
  useQuery: (
    reference: Parameters<typeof getFunctionName>[0],
    args: unknown,
  ) =>
    args === "skip"
      ? undefined
      : transport.read(getFunctionName(reference), args),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (
      reference: Parameters<typeof getFunctionName>[0],
      args: unknown,
    ) => transport.write(getFunctionName(reference), args),
  }),
  clientRequestId: () => (++transport.nonce).toString(16).padStart(64, "0"),
}));
const scope = {
  credential: "a".repeat(64),
  unit: "matriz" as const,
  mode: "atendimento" as const,
};
const requested = {
  actor: {
    operatorId: "001" as Id<"operators">,
    name: "Atendente registrado",
    role: "atendente",
  },
  at: Date.UTC(2026, 9, 14, 16, 30),
};
const decided = {
  actor: {
    operatorId: "002" as Id<"operators">,
    name: "Gerente registrado",
    role: "gerente",
  },
  at: requested.at + 60_000,
};
function fixture(
  id = "cancellation-a",
  state: "pending" | "approved" | "rejected" = "pending",
): CancellationRecord {
  const originalItem = {
    key: "burger",
    productId: "product" as Id<"products">,
    name: "Alvorada Burguer",
    quantity: 2,
    unitCents: 1200,
    note: "Sem cebola",
  };
  return {
    number: "#000123",
    customer: `Cliente ${id}`,
    origin: "delivery",
    snapshotAvailable: true,
    originalItems: [originalItem],
    change: {
      _id: id as Id<"orderChanges">,
      _creationTime: requested.at,
      unit: "matriz",
      order: {
        kind: "catalog",
        requestId: "same-order" as Id<"catalogOrderRequests">,
      },
      orderKey: "catalog:same-order",
      state,
      version: state === "pending" ? 1 : 2,
      requested,
      ...(state === "pending"
        ? {}
        : { decided, decisionNote: "Decisão registrada" }),
      reason: "Cliente desistiu da compra",
      sourceFingerprint: "original",
      before: "recorded-before",
      input: {
        lines: [
          { key: "burger", quantity: 0, unitCents: 1200, note: "Sem cebola" },
        ],
        additions: [],
        additionPrices: [],
      },
      items: [{ ...originalItem, quantity: 0 }],
      previousTotalCents: 2700,
      totalCents: 0,
      deliveryCents: 0,
      cancelAll: true,
    },
  };
}
let pages: Record<string, unknown>;
let details: Map<string, CancellationRecord | null | undefined>;
beforeEach(() => {
  vi.clearAllMocks();
  transport.nonce = 0;
  pages = {
    "pending:first": { page: [fixture()], isDone: true, continueCursor: "" },
  };
  details = new Map([["cancellation-a", fixture()]]);
  transport.read.mockImplementation(
    (
      name: string,
      args: {
        state?: string;
        paginationOpts?: { cursor: string | null };
        changeId?: string;
      },
    ) => {
      if (
        name === "operations/cancellations:list" ||
        name === "operations/cancellations:mineList"
      )
        return (
          pages[`${args.state}:${args.paginationOpts?.cursor ?? "first"}`] ?? {
            page: [],
            isDone: true,
            continueCursor: "",
          }
        );
      if (
        name === "operations/cancellations:detail" ||
        name === "operations/cancellations:mineDetail"
      )
        return details.get(args.changeId!);
      throw new Error(`Unexpected query ${name}`);
    },
  );
  transport.write.mockResolvedValue({ id: "cancellation-a", version: 2 });
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
  vi.restoreAllMocks();
});

describe("DEC-350: análise e histórico reais dos cancelamentos", () => {
  it("DEC351 confirmação por snapshot limpa erro de leitura após resposta de rede perdida", async () => {
    const answered = {
      ...fixture("cancellation-a", "approved"),
      responseUnread: true,
    };
    details.set("cancellation-a", answered);
    transport.write.mockRejectedValueOnce(new Error("network"));
    const rendered = render(
      <OrderCancellations
        scope={scope}
        audience="mine"
        initialChangeId={answered.change._id}
      />,
    );
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "marcar esta resposta",
      ),
    );
    details.set("cancellation-a", { ...answered, responseUnread: false });
    rendered.rerender(
      <OrderCancellations
        scope={scope}
        audience="mine"
        initialChangeId={answered.change._id}
      />,
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(transport.write).toHaveBeenCalledOnce();
  });
  it.each([false, true])(
    "DEC351 Minhas solicitações abre resultado e marca somente a leitura, noite=%s",
    async (dark) => {
      const answered = {
        ...fixture("cancellation-a", "approved"),
        responseUnread: true,
      };
      details.set("cancellation-a", answered);
      transport.write.mockResolvedValue({ read: true });
      render(
        <div className={dark ? "dark" : ""}>
          <OrderCancellations
            scope={scope}
            audience="mine"
            initialChangeId={answered.change._id}
          />
        </div>,
      );
      await waitFor(() =>
        expect(transport.write).toHaveBeenCalledWith(
          "operations/cancellations:readResponse",
          {
            credential: scope.credential,
            unit: "matriz",
            changeId: answered.change._id,
            expectedVersion: 2,
          },
        ),
      );
      expect(
        screen.queryByRole("button", { name: "Aprovar cancelamento" }),
      ).toBeNull();
      expect(screen.queryByRole("button", { name: "Configuração" })).toBeNull();
      expect(
        screen
          .getByRole("button", { name: "Aprovadas" })
          .getAttribute("aria-pressed"),
      ).toBe("true");
      expect(
        transport.write.mock.calls.every(
          ([name]) => name === "operations/cancellations:readResponse",
        ),
      ).toBe(true);
    },
  );
  it("DEC351 abrir solicitação pendente não a marca lida nem permite decidir", () => {
    render(
      <OrderCancellations
        scope={scope}
        audience="mine"
        initialChangeId={"cancellation-a" as Id<"orderChanges">}
      />,
    );
    expect(transport.write).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Aguardando" })).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Aprovar cancelamento" }),
    ).toBeNull();
  });
  it("DEC351 falha da leitura mantém detalhe e oferece retry sem outra decisão", async () => {
    details.set("cancellation-a", {
      ...fixture("cancellation-a", "rejected"),
      responseUnread: true,
    });
    transport.write.mockRejectedValueOnce(new Error("network"));
    render(
      <OrderCancellations
        scope={scope}
        audience="mine"
        initialChangeId={"cancellation-a" as Id<"orderChanges">}
      />,
    );
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Não foi possível marcar",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(
      transport.write.mock.calls.every(
        ([name]) => name === "operations/cancellations:readResponse",
      ),
    ).toBe(true);
    expect(screen.getByText("Cancelamento recusado")).toBeTruthy();
  });
  it.each([false, true])(
    "seleciona ID específico do mesmo pedido e mostra produtos originais recolhidos: noite=%s",
    (dark) => {
      document.documentElement.classList.toggle("dark", dark);
      const other = fixture("cancellation-b");
      pages["pending:first"] = {
        page: [fixture(), other],
        isDone: true,
        continueCursor: "",
      };
      details.set(other.change._id, other);
      render(<OrderCancellations scope={scope} />);
      const cards = screen.getAllByRole("article", { name: "Pedido #000123" });
      expect(cards).toHaveLength(2);
      expect(
        transport.read.mock.calls.some(([name]) => name.endsWith(":detail")),
      ).toBe(false);
      fireEvent.click(
        within(cards[1]).getByRole("button", { name: "Analisar" }),
      );
      expect(transport.read).toHaveBeenCalledWith(
        "operations/cancellations:detail",
        {
          credential: scope.credential,
          unit: "matriz",
          changeId: other.change._id,
        },
      );
      expect(screen.getByText(other.customer!)).toBeTruthy();
      expect(screen.queryByText(fixture().customer!)).toBeNull();
      expect(screen.getByText("R$ 27,00")).toBeTruthy();
      expect(screen.queryByText("R$ 0,00")).toBeNull();
      expect(screen.getByText("Origem: Entrega")).toBeTruthy();
      expect(
        screen.getByText(requested.actor.name, { exact: false }),
      ).toBeTruthy();
      expect(
        screen.getByText(other.change.reason, { exact: false }),
      ).toBeTruthy();
      const card = screen.getByRole("article", { name: "Pedido #000123" });
      expect(card.querySelector("time")?.dateTime).toBe(
        new Date(requested.at).toISOString(),
      );
      expect(
        screen.queryByRole("heading", { name: "Alvorada Burguer" }),
      ).toBeNull();
      const products = screen.getByRole("button", { name: "Produtos 01 item" });
      expect(products.getAttribute("aria-expanded")).toBe("false");
      expect(
        screen.getByRole("button", { name: "Aprovar cancelamento" }),
      ).toBeTruthy();
      fireEvent.click(products);
      expect(
        screen.getByRole("heading", { name: "Alvorada Burguer" }),
      ).toBeTruthy();
      expect(screen.getByText("02 un.")).toBeTruthy();
      expect(screen.getByLabelText("Subtotal do item").textContent).toMatch(
        /24,00/,
      );
      expect(screen.queryByText("02 un. · R$ 12,00")).toBeNull();
      expect(screen.getByText("Sem cebola", { exact: false })).toBeTruthy();
      expect(products.closest("section")!.className).toContain("bg-[#fff1e8]");
      expect(products.closest("section")!.className).toContain(
        "dark:bg-[var(--surface-expanded)]",
      );
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it("abre o registro solicitado fora da página sem procurar pelo número ou ler o histórico agregado", () => {
    const record = { ...fixture("outside-last-100"), origin: "table" as const };
    details.set(record.change._id, record);
    render(
      <OrderCancellations scope={scope} initialChangeId={record.change._id} />,
    );
    expect(screen.getByText(record.customer!)).toBeTruthy();
    expect(screen.getByText("Origem: Mesas")).toBeTruthy();
    expect(
      transport.read.mock.calls.every(
        ([name]) => name === "operations/cancellations:detail",
      ),
    ).toBe(true);
    expect(transport.read).toHaveBeenCalledWith(
      "operations/cancellations:detail",
      {
        credential: scope.credential,
        unit: "matriz",
        changeId: record.change._id,
      },
    );
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("pagina mesmo com página curta vazia e consulta cada estado real sem conservar páginas anteriores", () => {
    const next = fixture("next-cancellation");
    pages["pending:first"] = {
      page: [],
      isDone: false,
      continueCursor: "next",
    };
    pages["pending:next"] = { page: [next], isDone: true, continueCursor: "" };
    pages["approved:first"] = {
      page: [fixture("approved", "approved")],
      isDone: true,
      continueCursor: "",
    };
    pages["rejected:first"] = {
      page: [fixture("rejected", "rejected")],
      isDone: true,
      continueCursor: "",
    };
    render(<OrderCancellations scope={scope} />);
    expect(screen.queryByText("Nenhum cancelamento nesta etapa.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(screen.getByText(next.customer!)).toBeTruthy();
    expect(transport.read).toHaveBeenCalledWith(
      "operations/cancellations:list",
      {
        credential: scope.credential,
        unit: "matriz",
        state: "pending",
        paginationOpts: { numItems: 20, cursor: "next" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Aprovados" }));
    expect(screen.getByText("Cancelamento aprovado")).toBeTruthy();
    expect(screen.getByText(decided.actor.name, { exact: false })).toBeTruthy();
    expect(screen.queryByText(next.customer!)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Recusados" }));
    expect(screen.getByText("Cancelamento recusado")).toBeTruthy();
    expect(screen.queryByText("Cancelamento aprovado")).toBeNull();
    expect(
      screen
        .getByRole("button", { name: "Recusados" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("falha conserva motivo e pendência, retentativa usa mesma decisão e só o estado reativo confirma aprovação", async () => {
    const busy = vi.fn();
    let reject!: (error: Error) => void;
    transport.write.mockImplementationOnce(
      () =>
        new Promise((_, fail) => {
          reject = fail;
        }),
    );
    const view = render(
      <OrderCancellations
        scope={scope}
        initialChangeId={fixture().change._id}
        onBusyChange={busy}
      />,
    );
    fireEvent.change(screen.getByLabelText("Motivo / observação"), {
      target: { value: "Motivo preservado para decisão" },
    });
    const approve = screen.getByRole("button", {
      name: "Aprovar cancelamento",
    });
    fireEvent.click(approve);
    fireEvent.click(approve);
    expect(transport.write).toHaveBeenCalledOnce();
    expect(busy).toHaveBeenCalledWith(true);
    expect(
      (
        screen.getByRole("button", {
          name: "Voltar para cancelamentos",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Recusados" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    reject(new Error("offline"));
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(screen.getByText("Aguardando decisão")).toBeTruthy();
    expect(
      (screen.getByLabelText("Motivo / observação") as HTMLInputElement).value,
    ).toBe("Motivo preservado para decisão");
    expect(busy.mock.calls.map(([value]) => value)).toEqual([true, false]);
    fireEvent.click(approve);
    await waitFor(() =>
      expect(busy.mock.calls.map(([value]) => value)).toEqual([
        true,
        false,
        true,
        false,
      ]),
    );
    expect(transport.write).toHaveBeenCalledTimes(2);
    expect(transport.write.mock.calls[1]).toEqual(
      transport.write.mock.calls[0],
    );
    expect(transport.write.mock.calls[0]).toEqual([
      "operations/changes:decide",
      expect.objectContaining({
        ...scope,
        id: fixture().change._id,
        expectedVersion: 1,
        approve: true,
        note: "Motivo preservado para decisão",
        operationId: expect.stringMatching(/^[a-f0-9]{64}$/),
      }),
    ]);
    expect(screen.getByText("Aguardando decisão")).toBeTruthy();
    expect(screen.queryByText("Cancelamento aprovado")).toBeNull();
    details.set("cancellation-a", fixture("cancellation-a", "approved"));
    view.rerender(
      <OrderCancellations
        scope={scope}
        initialChangeId={fixture().change._id}
        onBusyChange={busy}
      />,
    );
    expect(screen.getByText("Cancelamento aprovado")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Aprovar cancelamento" }),
    ).toBeNull();
    expect(screen.getByText(decided.actor.name, { exact: false })).toBeTruthy();
    expect(
      screen.getByText("Decisão registrada", { exact: false }),
    ).toBeTruthy();
  });
  it("falha de leitura não desmonta o ledger do HTTP em voo nem libera retry antes do finally", async () => {
    const busy = vi.fn();
    let reject!: (error: Error) => void;
    transport.write.mockImplementationOnce(
      () =>
        new Promise((_, fail) => {
          reject = fail;
        }),
    );
    const normal = transport.read.getMockImplementation()!;
    let failed = false;
    transport.read.mockImplementation((name, args) => {
      if (failed) throw new Error("query timed out");
      return normal(name, args);
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const view = render(
      <OrderCancellations
        scope={scope}
        initialChangeId={fixture().change._id}
        onBusyChange={busy}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Aprovar cancelamento" }),
    );
    expect(busy.mock.calls.map(([value]) => value)).toEqual([true]);
    failed = true;
    view.rerender(
      <OrderCancellations
        scope={scope}
        initialChangeId={fixture().change._id}
        onBusyChange={busy}
      />,
    );
    const retry = screen.getByRole("button", { name: "Tentar novamente" });
    expect(retry.closest("[inert]")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Aprovar cancelamento" }),
    ).toBeNull();
    expect(transport.write).toHaveBeenCalledOnce();
    expect(busy.mock.calls.map(([value]) => value)).toEqual([true]);
    reject(new Error("offline"));
    await waitFor(() => expect(retry.closest("[inert]")).toBeNull());
    expect(busy.mock.calls.map(([value]) => value)).toEqual([true, false]);
    failed = false;
    fireEvent.click(retry);
    const approve = screen.getByRole("button", {
      name: "Aprovar cancelamento",
    });
    expect((approve as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByText("Aguardando decisão")).toBeTruthy();
    expect(transport.write).toHaveBeenCalledOnce();
    fireEvent.click(approve);
    await waitFor(() =>
      expect(busy.mock.calls.map(([value]) => value)).toEqual([
        true,
        false,
        true,
        false,
      ]),
    );
    expect(transport.write).toHaveBeenCalledTimes(2);
  });
  it("resposta do contexto anterior não limpa busy da nova sessão nem desbloqueia sua decisão", async () => {
    const busy = vi.fn();
    let resolveOld!: (value: unknown) => void;
    let resolveCurrent!: (value: unknown) => void;
    transport.write
      .mockImplementationOnce(
        () =>
          new Promise((done) => {
            resolveOld = done;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((done) => {
            resolveCurrent = done;
          }),
      );
    const view = render(
      <OrderCancellations
        scope={scope}
        initialChangeId={fixture().change._id}
        onBusyChange={busy}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Aprovar cancelamento" }),
    );
    const nextScope = { ...scope, credential: "b".repeat(64) };
    view.rerender(
      <OrderCancellations
        scope={nextScope}
        initialChangeId={fixture().change._id}
        onBusyChange={busy}
      />,
    );
    const approveCurrent = screen.getByRole("button", {
      name: "Aprovar cancelamento",
    });
    expect((approveCurrent as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(approveCurrent);
    expect(busy.mock.calls.map(([value]) => value)).toEqual([true, true]);
    resolveOld({ id: "cancellation-a", version: 2 });
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect((approveCurrent as HTMLButtonElement).disabled).toBe(true);
    expect(approveCurrent.closest("[inert]")).toBeTruthy();
    expect(busy.mock.calls.map(([value]) => value)).toEqual([true, true]);
    resolveCurrent({ id: "cancellation-a", version: 2 });
    await waitFor(() =>
      expect(busy.mock.calls.map(([value]) => value)).toEqual([
        true,
        true,
        false,
      ]),
    );
    expect(approveCurrent.closest("[inert]")).toBeNull();
    expect(transport.write.mock.calls[0][1].credential).toBe(scope.credential);
    expect(transport.write.mock.calls[1][1].credential).toBe(
      nextScope.credential,
    );
  });
  it("recusa mantém regra de motivo existente e não fabrica cancelamento aprovado", async () => {
    render(
      <OrderCancellations
        scope={scope}
        initialChangeId={fixture().change._id}
      />,
    );
    fireEvent.change(screen.getByLabelText("Motivo / observação"), {
      target: { value: "ab" },
    });
    const refuse = screen.getByRole("button", { name: "Recusar" });
    expect((refuse as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(refuse);
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Motivo / observação"), {
      target: { value: "Pedido mantido pelo gerente" },
    });
    fireEvent.click(refuse);
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      id: fixture().change._id,
      expectedVersion: 1,
      approve: false,
      note: "Pedido mantido pelo gerente",
    });
    expect(screen.getByText("Aguardando decisão")).toBeTruthy();
    expect(screen.queryByText("Cancelamento aprovado")).toBeNull();
  });
  it("legado sem snapshot informa indisponibilidade sem usar itens zerados ou consultar catálogo atual", () => {
    const legacy = {
      ...fixture("legacy"),
      number: null,
      customer: null,
      origin: null,
      originalItems: [],
      snapshotAvailable: false,
    };
    details.set(legacy.change._id, legacy);
    render(
      <OrderCancellations scope={scope} initialChangeId={legacy.change._id} />,
    );
    expect(screen.getByText("Dados originais indisponíveis.")).toBeTruthy();
    expect(screen.getByText("Cliente indisponível.")).toBeTruthy();
    expect(screen.getByText("Origem: indisponível")).toBeTruthy();
    const products = screen.getByRole("button", { name: "Produtos" });
    fireEvent.click(products);
    expect(
      screen.getByText("Dados originais dos produtos indisponíveis."),
    ).toBeTruthy();
    expect(
      screen.queryByRole("heading", { name: "Alvorada Burguer" }),
    ).toBeNull();
    expect(screen.getByText("R$ 27,00")).toBeTruthy();
    expect(
      transport.read.mock.calls.every(
        ([name]) => name === "operations/cancellations:detail",
      ),
    ).toBe(true);
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("distingue carregamento de registro inexistente e falha de consulta permite retry seguro", () => {
    details.set("cancellation-a", undefined);
    const view = render(
      <OrderCancellations
        scope={scope}
        initialChangeId={fixture().change._id}
      />,
    );
    expect(screen.getByRole("status").textContent).toBe(
      "Carregando cancelamento...",
    );
    expect(
      screen.queryByRole("button", { name: "Aprovar cancelamento" }),
    ).toBeNull();
    details.set("cancellation-a", null);
    view.rerender(
      <OrderCancellations
        scope={scope}
        initialChangeId={fixture().change._id}
      />,
    );
    expect(screen.getByRole("alert").textContent).toBe(
      "Solicitação de cancelamento indisponível.",
    );
    view.unmount();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const normal = transport.read.getMockImplementation()!;
    let failed = true;
    transport.read.mockImplementation((name, args) => {
      if (failed) throw new Error("offline");
      return normal(name, args);
    });
    details.set("cancellation-a", fixture());
    render(
      <OrderCancellations
        scope={scope}
        initialChangeId={fixture().change._id}
      />,
    );
    expect(screen.getByRole("alert").textContent).toBe(
      "Erro ao conectar. Tente novamente.",
    );
    failed = false;
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(screen.getByText(fixture().customer!)).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("respeita bloqueio gerencial do servidor, não lê outra unidade e limpa seleção na troca de sessão", () => {
    const view = render(
      <OrderCancellations scope={{ ...scope, unit: "filial" }} />,
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "Acesso não autorizado",
    );
    expect(transport.read).not.toHaveBeenCalled();
    view.rerender(<OrderCancellations scope={scope} />);
    fireEvent.click(screen.getByRole("button", { name: "Analisar" }));
    expect(screen.getByText(fixture().customer!)).toBeTruthy();
    const normal = transport.read.getMockImplementation()!;
    const nextCredential = "b".repeat(64);
    transport.read.mockImplementation((name, args) => {
      if (args.credential === nextCredential)
        throw new ConvexError("client_forbidden");
      return normal(name, args);
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    view.rerender(
      <OrderCancellations scope={{ ...scope, credential: nextCredential }} />,
    );
    expect(screen.queryByText(fixture().customer!)).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Aprovar cancelamento" }),
    ).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain(
      "Acesso não autorizado",
    );
    expect(
      transport.read.mock.calls.some(
        ([name, args]) =>
          name === "operations/cancellations:detail" &&
          args.credential === nextCredential,
      ),
    ).toBe(false);
    expect(transport.write).not.toHaveBeenCalled();
  });
});
