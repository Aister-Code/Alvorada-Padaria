// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { AdministrativeInbox } from "./AdministrativeInbox";
import type { CentralEntry } from "@/convex/administration/contracts";
import type { Id } from "@/convex/_generated/dataModel";
import { useState } from "react";
import { OperationalPortalScope } from "./OperationalViewport";
const state = vi.hoisted(() => ({
  queries: vi.fn(),
  mutate: vi.fn(),
  entries: [] as CentralEntry[],
  detail: undefined as CentralEntry | null | undefined,
  cancellationCount: undefined as number | undefined,
}));
const originalScrollIntoView = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  "scrollIntoView",
);
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    const name = getFunctionName(ref);
    state.queries(name, args);
    if (args === "skip") return undefined;
    if (name === "operations/cancellations:snapshot")
      return state.cancellationCount === undefined
        ? undefined
        : { count: state.cancellationCount };
    if (name.endsWith(":detail")) return state.detail;
    if (name.endsWith(":list"))
      return { page: state.entries, total: state.entries.length, unread: 1 };
    if (name.endsWith(":events")) return [];
    if (name.endsWith(":recipients")) return [];
  },
  useMutation: () => state.mutate,
}));
vi.mock("@/pages/catalog/page", () => ({
  CatalogReadingSurface: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button onClick={onClose}>Fechar</button>
  ),
}));
const props = {
  credential: "test",
  unit: "matriz",
  units: ["matriz"],
  manager: false,
  onUnitChange: vi.fn(),
  onBusyChange: vi.fn(),
  onOpenSource: vi.fn(),
};
it("DEC518 opens a direct message without painting or querying the Central list underneath", () => {
  const origin = vi.fn(),
    header = vi.fn();
  state.detail = message({ key: "message:outside", title: "Aviso direto" });
  render(
    <AdministrativeInbox
      {...props}
      direct
      initialKey="message:outside"
      onReturnToOrigin={origin}
      renderHeader={header}
    />,
  );
  expect(screen.getByRole("dialog", { name: "Aviso direto" })).toBeTruthy();
  expect(
    screen.queryByRole("region", { name: "Central Administrativa" }),
  ).toBeNull();
  expect(screen.queryByRole("button", { name: "Recebidos" })).toBeNull();
  expect(header).not.toHaveBeenCalled();
  expect(
    state.queries.mock.calls.some(
      ([name, args]) =>
        name === "administration/central:list" && args !== "skip",
    ),
  ).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
  expect(origin).toHaveBeenCalledOnce();
  expect(state.mutate).not.toHaveBeenCalled();
});
it.each([undefined, null])(
  "DEC518 loading/unavailable direct subjects never flash the list: %s",
  (detail) => {
    state.detail = detail;
    const origin = vi.fn();
    render(
      <AdministrativeInbox
        {...props}
        direct
        initialKey="message:private"
        onReturnToOrigin={origin}
      />,
    );
    expect(
      screen.queryByRole("region", { name: "Central Administrativa" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Recebidos" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(origin).toHaveBeenCalledOnce();
    expect(state.mutate).not.toHaveBeenCalled();
  },
);
it("DEC517 closes a requested urgent message to its origin without acknowledging it", () => {
  state.detail = message({ key: "message:outside", title: "Aviso direto" });
  const origin = vi.fn();
  render(
    <AdministrativeInbox
      {...props}
      initialKey="message:outside"
      onReturnToOrigin={origin}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
  expect(origin).toHaveBeenCalledOnce();
  expect(state.mutate).not.toHaveBeenCalled();
});
it("DEC517 returns an unavailable urgent message to its origin without opening another subject", () => {
  state.detail = null;
  const origin = vi.fn();
  render(
    <AdministrativeInbox
      {...props}
      initialKey="message:private"
      onReturnToOrigin={origin}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Voltar para a tela anterior" }),
  );
  expect(origin).toHaveBeenCalledOnce();
  expect(state.mutate).not.toHaveBeenCalled();
});
it.each(["other", "administrative"] as const)(
  "DEC423: filtro %s preserva enviadas e histórico",
  (pendingGroup) => {
    render(<AdministrativeInbox {...props} pendingGroup={pendingGroup} />);
    expect(state.queries).toHaveBeenCalledWith(
      "administration/central:list",
      expect.objectContaining({ view: "received", pendingGroup }),
    );
    for (const name of ["Enviados", "Histórico"]) {
      state.queries.mockClear();
      fireEvent.click(screen.getByRole("button", { name }));
      const calls = state.queries.mock.calls.filter(
        ([n, a]) => n === "administration/central:list" && a !== "skip",
      );
      expect(calls.length).toBeGreaterThan(0);
      expect(calls.at(-1)?.[1]).not.toHaveProperty("pendingGroup");
    }
  },
);
function message(overrides: Partial<CentralEntry> = {}): CentralEntry {
  return {
    key: "message:one",
    fingerprint: "1:pending",
    source: "message",
    kind: "notice",
    area: "pedidos",
    title: "Orientação",
    note: "Conferir balcão",
    date: "2026-10-08T10:00:00Z",
    sender: "Gerência",
    senderId: "mgr",
    recipient: true,
    sent: false,
    closed: false,
    priority: 1,
    version: 1,
    messageId: "one",
    status: "pending",
    acknowledged: false,
    assumed: false,
    response: "",
    archived: false,
    recipients: [],
    ...overrides,
  };
}

it("DEC351 resultado próprio abre acompanhamento sem conceder decisão", () => {
  const id = "my-351" as Id<"orderChanges">;
  state.entries = [
    message({
      key: `cancellation:${id}`,
      source: "cancellation",
      kind: "result",
      changeId: id,
      sent: true,
      recipient: true,
      cancellationReply: true,
      status: "approved",
      pendingDecision: false,
    }),
  ];
  render(<AdministrativeInbox {...props} />);
  fireEvent.click(screen.getByRole("button", { name: /Orientação/ }));
  expect(props.onOpenSource).toHaveBeenCalledWith(
    "cancellation-mine",
    undefined,
    id,
  );
  expect(state.mutate).not.toHaveBeenCalled();
});
beforeEach(() => {
  if (!originalScrollIntoView)
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: vi.fn(),
    });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  state.entries = [message()];
  state.detail = undefined;
  state.cancellationCount = undefined;
  state.mutate.mockReset().mockResolvedValue(undefined);
  state.queries.mockClear();
  vi.clearAllMocks();
});

describe("DEC350: cancelamentos na Central usam o registro original", () => {
  const cancellation = (overrides: Partial<CentralEntry> = {}): CentralEntry =>
    message({
      key: "cancellation:cancel-exato-350",
      source: "cancellation",
      changeId: "cancel-exato-350",
      pendingDecision: true,
      kind: "request",
      title: "Cancelamento · #000001",
      note: "Cliente solicitou cancelamento",
      ...overrides,
    });

  it.each([false, true])(
    "contagem dedicada e abertura da fila não dão ciência (noite=%s)",
    (night) => {
      state.cancellationCount = 1234;
      render(
        <div className={night ? "dark" : undefined}>
          <AdministrativeInbox {...props} manager />
        </div>,
      );
      expect(screen.getByText("1234")).toBeTruthy();
      expect(state.queries).toHaveBeenCalledWith(
        "operations/cancellations:snapshot",
        { credential: "test", unit: "matriz" },
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Abrir cancelamentos" }),
      );
      expect(props.onOpenSource).toHaveBeenCalledExactlyOnceWith(
        "cancellations",
      );
      expect(state.mutate).not.toHaveBeenCalled();
    },
  );

  it.each([
    [false, "matriz"],
    [true, "filial-1"],
  ])(
    "não consulta nem oferece fila fora do papel/unidade (gerência=%s, unidade=%s)",
    (manager, unit) => {
      render(
        <AdministrativeInbox
          {...props}
          manager={manager as boolean}
          unit={unit as string}
        />,
      );
      expect(
        screen.queryByRole("button", { name: "Abrir cancelamentos" }),
      ).toBeNull();
      expect(state.queries).toHaveBeenCalledWith(
        "operations/cancellations:snapshot",
        "skip",
      );
    },
  );

  it("uma entrada abre o ID factual sem detalhe administrativo ou resposta genérica", () => {
    state.entries = [cancellation()];
    render(<AdministrativeInbox {...props} manager />);
    fireEvent.click(
      screen.getByRole("button", { name: /Cancelamento · #000001/ }),
    );
    expect(props.onOpenSource).toHaveBeenCalledExactlyOnceWith(
      "cancellations",
      undefined,
      "cancel-exato-350",
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(state.mutate).not.toHaveBeenCalled();
  });

  it("chave fora da página valida detail e abre apenas o ID retornado uma vez", async () => {
    state.entries = [];
    state.detail = cancellation();
    const view = render(
      <AdministrativeInbox
        {...props}
        manager
        initialKey="cancellation:cancel-exato-350"
      />,
    );
    await waitFor(() =>
      expect(props.onOpenSource).toHaveBeenCalledExactlyOnceWith(
        "cancellations",
        undefined,
        "cancel-exato-350",
      ),
    );
    expect(state.queries).toHaveBeenCalledWith(
      "administration/central:detail",
      {
        credential: "test",
        unit: "matriz",
        key: "cancellation:cancel-exato-350",
      },
    );
    view.rerender(
      <AdministrativeInbox
        {...props}
        manager
        initialKey="cancellation:cancel-exato-350"
      />,
    );
    expect(props.onOpenSource).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(state.mutate).not.toHaveBeenCalled();
  });

  it("ID divergente não transforma número de pedido em alvo de cancelamento", () => {
    state.detail = cancellation({ changeId: "outro-cancelamento" });
    render(
      <AdministrativeInbox
        {...props}
        manager
        initialKey="cancellation:cancel-exato-350"
      />,
    );
    const action = screen.getByRole("button", {
      name: "Analisar cancelamento",
    });
    expect(action.hasAttribute("disabled")).toBe(true);
    fireEvent.click(action);
    expect(props.onOpenSource).not.toHaveBeenCalled();
    expect(state.mutate).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Aprovar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Ciente" })).toBeNull();
  });

  it("registro indisponível mantém a leitura e não abre fila genérica como pedido", () => {
    state.detail = null;
    render(
      <AdministrativeInbox
        {...props}
        manager
        initialKey="cancellation:privado"
      />,
    );
    expect(
      screen.getByText(
        "Este assunto não está disponível para sua sessão nesta unidade.",
      ),
    ).toBeTruthy();
    expect(props.onOpenSource).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(state.mutate).not.toHaveBeenCalled();
  });

  it("abrangência e filtros portados permanecem dentro da Central e preservam callbacks", async () => {
    function Parent() {
      const [container, setContainer] = useState<HTMLElement | null>(null);
      return (
        <div
          ref={setContainer}
          data-testid="central-scope"
          style={{ position: "fixed", zIndex: 130 }}
        >
          <OperationalPortalScope value={container}>
            <AdministrativeInbox {...props} manager />
          </OperationalPortalScope>
        </div>
      );
    }
    render(<Parent />);
    const parent = screen.getByTestId("central-scope");
    fireEvent.click(
      screen.getByRole("button", { name: "Abrangência: Minhas" }),
    );
    const scope = screen.getByRole("dialog", { name: "Abrangência" });
    expect(parent.contains(scope)).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Da unidade" }));
    expect(state.queries).toHaveBeenLastCalledWith(
      "administration/central:list",
      expect.objectContaining({ unitScope: true }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Filtros" }));
    const filters = screen.getByRole("dialog", { name: "Filtros" });
    expect(parent.contains(filters)).toBe(true);
    expect(filters.className).not.toContain("translate");
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Área" }), {
      key: "ArrowDown",
    });
    const list = screen.getByRole("listbox");
    expect(filters.contains(list)).toBe(true);
    expect(parent.contains(list)).toBe(true);
    expect(state.mutate).not.toHaveBeenCalled();
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  if (!originalScrollIntoView)
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
});
describe("Central Administrativa mobile", () => {
  it("DEC-341 lista tarefa de conferência pelo contexto e abre pedido factual sem nova ação", () => {
    const order = {
      kind: "presencial" as const,
      pedidoId: "pedido341" as Id<"pedidos">,
    };
    state.entries = [
      message({
        source: "fulfillment",
        kind: "task",
        status: "open",
        title: "Conferência · #000002",
        note: "Separação e conferência a assumir",
        order,
        conferenceLabel: "Entrega",
      }),
    ];
    render(<AdministrativeInbox {...props} />);
    expect(screen.getByText("A conferir")).toBeTruthy();
    expect(screen.queryByText(/Tarefa · A responder/)).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: /Pedido #000002 para conferir/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Abrir pedido" }));
    expect(props.onOpenSource).toHaveBeenCalledWith("fulfillment", order);
    expect(state.mutate).not.toHaveBeenCalled();
  });
  it("DEC-334: Ver assunto consulta diretamente registro fora da primeira página sem registrar ciência", () => {
    state.entries = [];
    state.detail = message({
      key: "message:outside",
      title: "Assunto fora da página",
    });
    render(<AdministrativeInbox {...props} initialKey="message:outside" />);
    expect(
      screen.getByRole("dialog", { name: "Assunto fora da página" }),
    ).toBeTruthy();
    expect(state.queries).toHaveBeenCalledWith(
      "administration/central:detail",
      { credential: "test", unit: "matriz", key: "message:outside" },
    );
    expect(state.mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(state.mutate).not.toHaveBeenCalled();
  });
  it("DEC-334: registro indisponível não abre detalhe nem confirma ciência", () => {
    state.detail = null;
    render(<AdministrativeInbox {...props} initialKey="message:private" />);
    expect(
      screen.getByText(
        "Este assunto não está disponível para sua sessão nesta unidade.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar às mensagens" }),
    );
    expect(
      screen.queryByText(
        "Este assunto não está disponível para sua sessão nesta unidade.",
      ),
    ).toBeNull();
    expect(state.mutate).not.toHaveBeenCalled();
  });
  it("não oferece decisões gerenciais a um colaborador", () => {
    state.entries = [message({ kind: "request" })];
    render(<AdministrativeInbox {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /Orientação/ }));
    expect(screen.queryByRole("button", { name: "Aprovar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Recusar" })).toBeNull();
  });
  it("oferece Recebidos/Enviados/Histórico e filtra sem expor visão gerencial ao colaborador", () => {
    render(<AdministrativeInbox {...props} />);
    expect(screen.queryByRole("button", { name: "Da unidade" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Abrangência:/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Enviados" }));
    expect(state.queries).toHaveBeenLastCalledWith(
      "administration/central:list",
      expect.objectContaining({ view: "sent", unitScope: false }),
    );
    fireEvent.change(
      screen.getByRole("textbox", { name: "Buscar mensagens" }),
      { target: { value: "forno" } },
    );
    expect(state.queries).toHaveBeenLastCalledWith(
      "administration/central:list",
      expect.objectContaining({ search: "forno", offset: 0 }),
    );
  });
  it("reúne abrangência no cabeçalho e acesso gerencial por área no funil", () => {
    render(<AdministrativeInbox {...props} manager />);
    expect(
      screen.queryByRole("button", { name: "Pendências por área" }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Abrangência: Minhas" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Da unidade" }));
    expect(state.queries).toHaveBeenLastCalledWith(
      "administration/central:list",
      expect.objectContaining({ unitScope: true, offset: 0 }),
    );
    expect(
      screen.getByRole("button", { name: "Abrangência: Da unidade" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Filtros" }));
    expect(screen.getByRole("dialog", { name: "Filtros" })).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Pendências por área" }),
    );
    expect(props.onOpenSource).toHaveBeenCalledWith("catalog");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(state.mutate).not.toHaveBeenCalled();
  });
  it("abre filtros para colaborador sem expor Pendências por área", () => {
    render(<AdministrativeInbox {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Filtros" }));
    expect(screen.getByRole("dialog", { name: "Filtros" })).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Pendências por área" }),
    ).toBeNull();
  });
  it("Ciente confirma recebimento sem invocar uma aprovação", async () => {
    render(<AdministrativeInbox {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /Orientação/ }));
    fireEvent.click(screen.getByRole("button", { name: "Ciente" }));
    await waitFor(() =>
      expect(state.mutate).toHaveBeenCalledWith(
        expect.objectContaining({ key: "message:one", action: "acknowledge" }),
      ),
    );
    expect(screen.queryByRole("button", { name: "Aprovar" })).toBeNull();
  });
  it("recusa exige motivo e erro conserva detalhe e mensagem", async () => {
    state.entries = [message({ kind: "request" })];
    state.mutate.mockRejectedValue(new Error("Falha de envio"));
    render(<AdministrativeInbox {...props} manager />);
    fireEvent.click(screen.getByRole("button", { name: /Orientação/ }));
    const reject = screen.getByRole("button", { name: "Recusar" });
    expect(reject.hasAttribute("disabled")).toBe(true);
    fireEvent.change(
      screen.getByRole("textbox", { name: "Motivo ou esclarecimento" }),
      { target: { value: "Rever horário" } },
    );
    fireEvent.click(reject);
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("Falha de envio"),
    );
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
  it("abre tarefa original sem concluir por ciência e oferece reencaminhamento", () => {
    state.entries = [
      message({ source: "agenda", kind: "task", taskId: "task" }),
    ];
    render(<AdministrativeInbox {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /Orientação/ }));
    expect(screen.getByRole("button", { name: "Assumir" })).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Solicitar reencaminhamento" })
        .hasAttribute("disabled"),
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Abrir Agenda" }));
    expect(props.onOpenSource).toHaveBeenCalledWith("agenda");
    expect(state.mutate).not.toHaveBeenCalled();
  });
});
