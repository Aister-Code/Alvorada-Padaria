// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { OperatorAppearanceProvider } from "@/components/providers/operatorAppearance";
import AttentionCenterPanel from "./AttentionCenterPanel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { Id } from "@/convex/_generated/dataModel";
const requestedOrder = {
  kind: "presencial" as const,
  pedidoId: "requested-341" as Id<"pedidos">,
};
const requestedChange = "cancelamento-350-exato" as Id<"orderChanges">;
vi.mock("./AttentionBlocksPanel", () => ({
  AttentionBlocksPanel: ({ onHistory }: { onHistory: () => void }) => {
    if (state.blocksUnavailable) throw new Error("Could not find public function for 'administration/central:attentionBlocks'");
    return (
      <section aria-label="Pendências por blocos">
        <button onClick={onHistory}>Mensagens e histórico</button>
      </section>
    );
  },
}));
vi.mock("@/pages/operations/OrderCorrectionQueue", () => ({
  OrderCorrectionQueue: ({
    unit,
    order,
  }: {
    unit: string;
    order?: BasketOrder;
  }) => (
    <section aria-label="Correções autorizadas">
      <p>{unit}</p>
      {order && <p>{JSON.stringify(order)}</p>}
    </section>
  ),
}));
it.each([false, true])(
  "DEC386 abre a correção do pedido com unidade preservada, noite=%s",
  (night) => {
    const view = render(
      <div className={night ? "dark" : undefined}>
        <AttentionCenterPanel
          open
          onClose={vi.fn()}
          initialKey="correction:386:issue"
          initialUnit="matriz"
          initialConferenceOrder={requestedOrder}
        />
      </div>,
    );
    expect(
      screen.getByRole("region", { name: "Correções autorizadas" }),
    ).toBeTruthy();
    expect(screen.getByText(JSON.stringify(requestedOrder))).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar às mensagens" }),
    );
    expect(
      screen.queryByRole("region", { name: "Correções autorizadas" }),
    ).toBeNull();
    view.rerender(
      <AttentionCenterPanel
        open
        onClose={vi.fn()}
        initialKey="correction:386:issue"
        initialUnit="filial-1"
        initialConferenceOrder={requestedOrder}
      />,
    );
    expect(
      screen.queryByRole("region", { name: "Correções autorizadas" }),
    ).toBeNull();
  },
);

it.each([false, true])(
  "DEC374 abre o pedido exato direto do aviso e retorna sem repetir a atribuição, noite=%s",
  (night) => {
    const view = render(
      <div className={night ? "dark" : undefined}>
        <AttentionCenterPanel
          open
          onClose={vi.fn()}
          initialKey="fulfillment:374"
          initialUnit="matriz"
          initialConferenceOrder={requestedOrder}
        />
      </div>,
    );
    expect(
      screen.getByRole("region", { name: "Conferência autorizada" }),
    ).toBeTruthy();
    expect(screen.getByText(JSON.stringify(requestedOrder))).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar às mensagens" }),
    );
    expect(
      screen.queryByRole("region", { name: "Conferência autorizada" }),
    ).toBeNull();
    view.rerender(
      <div className={night ? "dark" : undefined}>
        <AttentionCenterPanel
          open
          onClose={vi.fn()}
          initialKey="fulfillment:374"
          initialUnit="filial-1"
          initialConferenceOrder={requestedOrder}
        />
      </div>,
    );
    expect(
      screen.queryByRole("region", { name: "Conferência autorizada" }),
    ).toBeNull();
  },
);
vi.mock("@/pages/operations/OrderCancellations", () => ({
  OrderCancellations: ({
    scope,
    initialChangeId,
    onBusyChange,
    audience,
  }: {
    scope: { credential: string; unit: string; mode: string };
    initialChangeId?: Id<"orderChanges">;
    onBusyChange: (busy: boolean) => void;
    audience?: "general" | "mine";
  }) => (
    <section aria-label="Fila de cancelamentos autorizada">
      <p>{JSON.stringify(scope)}</p>
      {audience && <p>Acompanhamento · {audience}</p>}
      {initialChangeId && <p>Solicitação exata · {initialChangeId}</p>}
      <button
        onClick={() => {
          state.previousBusyHandler = onBusyChange;
          onBusyChange(true);
        }}
      >
        Decidir teste
      </button>
      <button onClick={() => onBusyChange(false)}>
        Concluir decisão teste
      </button>
    </section>
  ),
}));
vi.mock("@/pages/operations/OrderConferenceBoard", () => ({
  OrderConferenceBoard: ({
    unit,
    initialOrder,
  }: {
    unit: string;
    initialOrder?: BasketOrder;
  }) => (
    <section aria-label="Conferência autorizada">
      <p>{unit}</p>
      {initialOrder && <p>{JSON.stringify(initialOrder)}</p>}
    </section>
  ),
}));
const state = vi.hoisted(() => ({
  blocksUnavailable: false,
  role: "gerente",
  credential: "test",
  units: ["matriz"],
  previousBusyHandler: undefined as ((busy: boolean) => void) | undefined,
}));
vi.mock("@/auth/sessionCredential", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/sessionCredential")>()),
  useOperatorAccess: () => ({
    credential: state.credential,
    operator: { role: state.role, units: state.units },
  }),
}));
vi.mock("./ManagerIssuesPanel", () => ({
  ManagerIssuesPanel: ({
    onBusyChange,
    onUnitChange,
  }: {
    onBusyChange: (busy: boolean) => void;
    onUnitChange: (unit: string) => void;
  }) => (
    <section aria-label="Pendências por área">
      <button onClick={() => onBusyChange(true)}>Salvar teste</button>
      <button onClick={() => onBusyChange(false)}>Concluir teste</button>
      <button onClick={() => onUnitChange("filial-1")}>Trocar unidade</button>
    </section>
  ),
}));
vi.mock("./AdministrativeInbox", () => ({
  AdministrativeInbox: ({
    direct,
    onBusyChange,
    onReturnToOrigin,
    onUnitChange,
    onOpenSource,
    renderHeader,
    initialKey,
    unit,
    pendingGroup,
  }: {
    direct?: boolean;
    onBusyChange: (v: boolean) => void;
    onReturnToOrigin?: () => void;
    onUnitChange: (u: string) => void;
    onOpenSource: (
      s: "catalog" | "agenda" | "fulfillment" | "cancellations",
      order?: BasketOrder,
      changeId?: Id<"orderChanges">,
    ) => void;
    renderHeader: (actions: React.ReactNode) => React.ReactNode;
    initialKey?: string;
    unit: string;
    pendingGroup?: "other" | "administrative";
  }) => (
    <>
      {renderHeader(<button>Nova mensagem</button>)}
      <main>
        <section aria-label="Mensagens administrativas" data-direct={direct}>
          {pendingGroup && <p>Grupo · {pendingGroup}</p>}
          {initialKey && (
            <p>
              Assunto solicitado · {initialKey} · {unit}
            </p>
          )}
          <button onClick={() => onBusyChange(true)}>Salvar teste</button>
          <button onClick={() => onBusyChange(false)}>Concluir teste</button>
          {onReturnToOrigin && (
            <button onClick={onReturnToOrigin}>
              Retornar após conclusão teste
            </button>
          )}
          <button onClick={() => onUnitChange("filial-1")}>
            Trocar unidade
          </button>
          <button onClick={() => onOpenSource("catalog")}>
            Pendências por área
          </button>
          <button onClick={() => onOpenSource("fulfillment", requestedOrder)}>
            Pedido exato
          </button>
          <button onClick={() => onOpenSource("cancellations")}>
            Abrir cancelamentos
          </button>
          <button
            onClick={() =>
              onOpenSource("cancellations", undefined, requestedChange)
            }
          >
            Validar solicitação exata
          </button>
        </section>
      </main>
    </>
  ),
}));
vi.mock("@/pages/catalog/page", async () => ({
  HeaderSurfaceCloseButton: (await import("@/pages/catalog/_components/HeaderSurfaceCloseButton")).HeaderSurfaceCloseButton,
  CatalogReadingSurface: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
beforeEach(() => {
  state.blocksUnavailable = false;
  state.role = "gerente";
  state.credential = "test";
  state.units = ["matriz"];
  state.previousBusyHandler = undefined;
});
afterEach(cleanup);

it("DEC-ERP-715 mantém Atenção aberta quando os blocos ainda não estão publicados", () => {
  const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    state.blocksUnavailable = true;
    render(
      <MemoryRouter>
        <OperatorAppearanceProvider>
          <AttentionCenterPanel open onClose={vi.fn()} />
        </OperatorAppearanceProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "Centro de Atenção" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Guia da Página/ })).toHaveLength(1);
    expect(screen.getByRole("status").textContent).toBe("Não foi possível consultar os novos avisos.");
    fireEvent.click(screen.getByRole("button", { name: "Mensagens e histórico" }));
    expect(screen.getByRole("heading", { name: "Mensagens e histórico" })).toBeTruthy();
  } finally {
    errorLog.mockRestore();
  }
});

it("DEC-ERP-715 pode consultar os blocos após o Convex voltar a responder", () => {
  const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    state.blocksUnavailable = true;
    render(<AttentionCenterPanel open onClose={vi.fn()} />);
    state.blocksUnavailable = false;
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(screen.getByRole("region", { name: "Pendências por blocos" })).toBeTruthy();
  } finally {
    errorLog.mockRestore();
  }
});
it("DEC518 gives the contextual inbox transparent surroundings and direct presentation", () => {
  render(
    <AttentionCenterPanel
      open
      returnToOrigin
      initialKey="message:direct"
      onClose={vi.fn()}
    />,
  );
  expect(
    document.querySelector('[data-administrative-direct="true"]')?.className,
  ).toContain("bg-transparent");
  expect(
    screen
      .getByRole("region", { name: "Mensagens administrativas" })
      .getAttribute("data-direct"),
  ).toBe("true");
});
it.each([false, true])(
  "DEC517 returns a direct urgent visit to its origin, night=%s",
  (night) => {
    const close = vi.fn();
    render(
      <div className={night ? "dark" : undefined}>
        <AttentionCenterPanel
          open
          returnToOrigin
          onClose={close}
          initialKey="fulfillment:374"
          initialUnit="matriz"
          initialConferenceOrder={requestedOrder}
        />
      </div>,
    );
    const back = screen.getByRole("button", {
      name: "Voltar para a tela anterior",
    });
    fireEvent.click(back);
    expect(close).toHaveBeenCalledOnce();
    expect(
      screen.queryByRole("heading", { name: "Central Administrativa" }),
    ).toBeNull();
  },
);
it("DEC517 lets a completed response return to the origin only after busy clears", () => {
  const close = vi.fn();
  render(
    <AttentionCenterPanel
      open
      returnToOrigin
      initialKey="message:direct"
      onClose={close}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Salvar teste" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Retornar após conclusão teste" }),
  );
  expect(close).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Concluir teste" }));
  expect(close).toHaveBeenCalledOnce();
});
it("DEC517 blocks returning a direct visit until its write finishes", () => {
  const close = vi.fn();
  render(
    <AttentionCenterPanel
      open
      returnToOrigin
      initialKey="message:direct"
      onClose={close}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Pendências por área" }));
  fireEvent.click(screen.getByRole("button", { name: "Salvar teste" }));
  const back = screen.getByRole("button", {
    name: "Voltar para a tela anterior",
  });
  fireEvent.click(back);
  expect(close).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Concluir teste" }));
  fireEvent.click(back);
  expect(close).toHaveBeenCalledOnce();
});
describe("DEC-CATALOGO-309/308/307/299: tela operacional", () => {
  it("DEC365: abre outras pendências sem confundir o grupo com a chave de um registro e limpa filtro na troca de unidade", () => {
    state.units = ["matriz", "filial-1"];
    render(
      <AttentionCenterPanel
        open
        onClose={vi.fn()}
        initialKey="pending-other"
        initialUnit="matriz"
      />,
    );
    expect(screen.getByText("Grupo · administrative")).toBeTruthy();
    expect(screen.queryByText(/Assunto solicitado/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Trocar unidade" }));
    expect(screen.queryByText("Grupo · administrative")).toBeNull();
  });
  it("DEC-341 abre conferência exata na unidade corrente e limpa alvo no retorno", () => {
    render(<AttentionCenterPanel open onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Mensagens e histórico" }));
    fireEvent.click(screen.getByRole("button", { name: "Pedido exato" }));
    expect(screen.getByText(JSON.stringify(requestedOrder))).toBeTruthy();
    expect(
      screen.getByRole("region", { name: "Conferência autorizada" })
        .textContent,
    ).toContain("matriz");
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar às mensagens" }),
    );
    expect(screen.queryByText(JSON.stringify(requestedOrder))).toBeNull();
    expect(
      screen.getByRole("heading", { name: "Mensagens e histórico" }),
    ).toBeTruthy();
  });
  it("DEC-334: abre assunto na unidade autorizada e não leva a chave para outra unidade", () => {
    state.units = ["matriz", "filial-1"];
    render(
      <AttentionCenterPanel
        open
        onClose={vi.fn()}
        initialKey="message:fora-da-pagina"
        initialUnit="matriz"
      />,
    );
    expect(
      screen.getByText("Assunto solicitado · message:fora-da-pagina · matriz"),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Trocar unidade" }));
    expect(screen.queryByText(/Assunto solicitado/)).toBeNull();
  });
  it("DEC-334: unidade solicitada fora do acesso não recebe o assunto", () => {
    render(
      <AttentionCenterPanel
        open
        onClose={vi.fn()}
        initialKey="message:privado"
        initialUnit="filial-1"
      />,
    );
    expect(screen.queryByText(/Assunto solicitado/)).toBeNull();
    expect(screen.getByText("Unidade: Matriz")).toBeTruthy();
  });
  it("mantém cabeçalho único, unidade, Voltar canônico e conteúdo por área", () => {
    const close = vi.fn();
    render(<AttentionCenterPanel open onClose={close} pendingResets={[]} />);
    expect(
      screen.getByRole("heading", { name: "Centro de Atenção", level: 1 }),
    ).toBeTruthy();
    expect(screen.getByText("Unidade: Matriz").closest("header")).toBe(
      screen.getByRole("banner"),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen
        .getByRole("main")
        .querySelector('[aria-label="Pendências por blocos"]'),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar ao Centro de Operações" }),
    );
    expect(close).toHaveBeenCalledOnce();
  });
  it("bloqueia o retorno enquanto salva e reflete a unidade no cabeçalho", () => {
    state.units = ["matriz", "filial-1"];
    const close = vi.fn();
    render(<AttentionCenterPanel open onClose={close} pendingResets={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Mensagens e histórico" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar teste" }));
    const back = screen.getByRole("button", {
      name: "Voltar ao Centro de Operações",
    });
    expect(back.closest("[inert]")).toBeTruthy();
    fireEvent.click(back);
    expect(close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Concluir teste" }));
    expect(back.closest("[inert]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Trocar unidade" }));
    expect(screen.getByText(/Unidade:/).textContent).not.toBe(
      "Unidade: Matriz",
    );
  });
  it("abre as pendências por área e retorna às mensagens sem fechar a Central", () => {
    const close = vi.fn();
    render(<AttentionCenterPanel open onClose={close} />);
    fireEvent.click(screen.getByRole("button", { name: "Mensagens e histórico" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Pendências por área" }),
    );
    expect(
      screen.getByRole("heading", { name: "Pendências por área" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Salvar teste" }));
    const back = screen.getByRole("button", { name: "Voltar às mensagens" });
    fireEvent.click(back);
    expect(
      screen.getByRole("heading", { name: "Pendências por área" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Concluir teste" }));
    fireEvent.click(back);
    expect(
      screen.getByRole("heading", { name: "Mensagens e histórico" }),
    ).toBeTruthy();
    expect(close).not.toHaveBeenCalled();
  });
  it("permite todos os perfis operacionais e bloqueia falta de sessão ou perfil inválido", () => {
    const { rerender } = render(
      <AttentionCenterPanel
        open={false}
        onClose={vi.fn()}
        pendingResets={[]}
      />,
    );
    expect(screen.queryByRole("main")).toBeNull();
    state.role = "atendente";
    rerender(
      <AttentionCenterPanel open onClose={vi.fn()} pendingResets={[]} />,
    );
    expect(screen.queryByRole("main")).toBeTruthy();
    state.role = "visitante";
    rerender(<AttentionCenterPanel open onClose={vi.fn()} />);
    expect(screen.queryByRole("main")).toBeNull();
    state.role = "gerente";
    state.credential = "";
    rerender(
      <AttentionCenterPanel open onClose={vi.fn()} pendingResets={[]} />,
    );
    expect(screen.queryByRole("main")).toBeNull();
  });
});

describe("DEC350: origem de cancelamentos na Central", () => {
  it("DEC351 abre acompanhamento próprio por ID sem habilitar a fila geral para atendente", () => {
    state.role = "atendente";
    render(
      <AttentionCenterPanel
        open
        onClose={vi.fn()}
        initialKey="cancellation-mine:mine-351"
        initialUnit="matriz"
      />,
    );
    expect(screen.getByText("Acompanhamento · mine")).toBeTruthy();
    expect(screen.getByText("Solicitação exata · mine-351")).toBeTruthy();
    expect(screen.queryByText("Acompanhamento · general")).toBeNull();
  });
  it.each(["gerente", "proprietaria", "proprietario"])(
    "entrada direta respeita papel gerencial %s e preserva o retorno",
    (role) => {
      state.role = role;
      const close = vi.fn();
      render(
        <AttentionCenterPanel
          open
          onClose={close}
          initialKey="cancellations"
          initialUnit="matriz"
        />,
      );
      expect(
        screen.getByRole("heading", { name: "Cancelamentos" }),
      ).toBeTruthy();
      const queue = screen.getByRole("region", {
        name: "Fila de cancelamentos autorizada",
      });
      expect(queue.textContent).toContain(
        JSON.stringify({
          credential: "test",
          unit: "matriz",
          mode: "atendimento",
        }),
      );
      expect(screen.queryByText(/Solicitação exata ·/)).toBeNull();
      expect(
        queue.closest('[class*="operational-notice-height"]'),
      ).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", { name: "Voltar às mensagens" }),
      );
      expect(
        screen.queryByRole("region", {
          name: "Fila de cancelamentos autorizada",
        }),
      ).toBeNull();
      expect(
        screen.getByRole("heading", { name: "Central Administrativa" }),
      ).toBeTruthy();
      expect(close).not.toHaveBeenCalled();
    },
  );

  it("abre cancelamento por ID validado na unidade e não reabre ao voltar", () => {
    render(
      <AttentionCenterPanel
        open
        onClose={vi.fn()}
        initialKey={`cancellation:${requestedChange}`}
        initialUnit="matriz"
      />,
    );
    expect(
      screen.getByText(
        `Assunto solicitado · cancellation:${requestedChange} · matriz`,
      ),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Validar solicitação exata" }),
    );
    expect(
      screen.getByText(`Solicitação exata · ${requestedChange}`),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar às mensagens" }),
    );
    expect(screen.queryByText(/Assunto solicitado/)).toBeNull();
    expect(screen.queryByText(/Solicitação exata ·/)).toBeNull();
  });

  it("Analisar atualiza a origem quando a Central já está aberta em outra tela", () => {
    const view = render(<AttentionCenterPanel open onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Mensagens e histórico" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Pendências por área" }),
    );
    expect(
      screen.getByRole("heading", { name: "Pendências por área" }),
    ).toBeTruthy();
    view.rerender(
      <AttentionCenterPanel
        open
        onClose={vi.fn()}
        initialKey="cancellations"
        initialUnit="matriz"
      />,
    );
    expect(
      screen.queryByRole("heading", { name: "Pendências por área" }),
    ).toBeNull();
    expect(screen.getByRole("heading", { name: "Cancelamentos" })).toBeTruthy();
  });

  it("novo ID exige nova validação e não reutiliza o alvo anterior", () => {
    const view = render(<AttentionCenterPanel open onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Mensagens e histórico" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Validar solicitação exata" }),
    );
    expect(
      screen.getByText(`Solicitação exata · ${requestedChange}`),
    ).toBeTruthy();
    view.rerender(
      <AttentionCenterPanel
        open
        onClose={vi.fn()}
        initialKey="cancellation:outro-id-350"
        initialUnit="matriz"
      />,
    );
    expect(
      screen.queryByText(`Solicitação exata · ${requestedChange}`),
    ).toBeNull();
    expect(
      screen.getByText(
        "Assunto solicitado · cancellation:outro-id-350 · matriz",
      ),
    ).toBeTruthy();
    expect(
      screen.queryByRole("region", {
        name: "Fila de cancelamentos autorizada",
      }),
    ).toBeNull();
  });

  it("Analisar muda da filial para a Matriz autorizada com a Central já aberta", () => {
    state.units = ["matriz", "filial-1"];
    const view = render(
      <AttentionCenterPanel open onClose={vi.fn()} initialUnit="filial-1" />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mensagens e histórico" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Pendências por área" }),
    );
    expect(screen.getByText("Unidade: Filial")).toBeTruthy();
    view.rerender(
      <AttentionCenterPanel
        open
        onClose={vi.fn()}
        initialKey="cancellations"
        initialUnit="matriz"
      />,
    );
    expect(screen.getByRole("heading", { name: "Cancelamentos" })).toBeTruthy();
    expect(screen.getByText("Unidade: Matriz")).toBeTruthy();
    expect(
      screen.getByRole("region", { name: "Fila de cancelamentos autorizada" })
        .textContent,
    ).toContain(
      JSON.stringify({
        credential: "test",
        unit: "matriz",
        mode: "atendimento",
      }),
    );
  });

  it("acesso wildcard mantém a unidade atual e permite o alvo Matriz já autorizado", () => {
    state.units = ["*", "filial"];
    const view = render(
      <AttentionCenterPanel open onClose={vi.fn()} initialUnit="filial" />,
    );
    expect(screen.getByText("Unidade: Filial")).toBeTruthy();
    expect(
      screen.queryByRole("region", {
        name: "Fila de cancelamentos autorizada",
      }),
    ).toBeNull();
    view.rerender(
      <AttentionCenterPanel
        open
        onClose={vi.fn()}
        initialKey="cancellations"
        initialUnit="matriz"
      />,
    );
    expect(screen.getByRole("heading", { name: "Cancelamentos" })).toBeTruthy();
    expect(screen.getByText("Unidade: Matriz")).toBeTruthy();
    expect(
      screen.getByRole("region", { name: "Fila de cancelamentos autorizada" })
        .textContent,
    ).toContain(
      JSON.stringify({
        credential: "test",
        unit: "matriz",
        mode: "atendimento",
      }),
    );
  });

  it("troca de unidade pelo controle existente mantém Pendências por área", () => {
    state.units = ["matriz", "filial-1"];
    render(<AttentionCenterPanel open onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Mensagens e histórico" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Pendências por área" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Trocar unidade" }));
    expect(
      screen.getByRole("heading", { name: "Pendências por área" }),
    ).toBeTruthy();
    expect(screen.getByText("Unidade: Filial")).toBeTruthy();
    expect(
      screen.queryByRole("heading", { name: "Central Administrativa" }),
    ).toBeNull();
  });

  it("bloqueia retorno durante a decisão e conserva a fila enquanto salva", () => {
    const close = vi.fn();
    render(
      <AttentionCenterPanel open onClose={close} initialKey="cancellations" />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Decidir teste" }));
    const back = screen.getByRole("button", { name: "Voltar às mensagens" });
    expect(back.closest("[inert]")).toBeTruthy();
    fireEvent.click(back);
    expect(screen.getByRole("heading", { name: "Cancelamentos" })).toBeTruthy();
    expect(close).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Concluir decisão teste" }),
    );
    expect(back.closest("[inert]")).toBeNull();
    fireEvent.click(back);
    expect(
      screen.getByRole("heading", { name: "Central Administrativa" }),
    ).toBeTruthy();
  });

  it("comunica início e término ao pai uma vez sem emitir durante render ou retorno", () => {
    const report = vi.fn();
    const view = render(
      <AttentionCenterPanel
        open
        onClose={vi.fn()}
        initialKey="cancellations"
        onBusyChange={report}
      />,
    );
    expect(report).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Decidir teste" }));
    expect(report).toHaveBeenCalledExactlyOnceWith(true);
    view.rerender(
      <AttentionCenterPanel
        open
        onClose={vi.fn()}
        initialKey="cancellations"
        onBusyChange={report}
      />,
    );
    expect(report).toHaveBeenCalledOnce();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar às mensagens" }),
    );
    expect(report).toHaveBeenCalledOnce();
    fireEvent.click(
      screen.getByRole("button", { name: "Concluir decisão teste" }),
    );
    expect(report.mock.calls).toEqual([[true], [false]]);
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar às mensagens" }),
    );
    expect(report).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["atendente", ["matriz"], "matriz"],
    ["gerente", ["filial-1"], "filial-1"],
    ["gerente", ["matriz"], "filial-1"],
  ])(
    "não amplia acesso de papel/unidade ao abrir origem (perfil=%s)",
    (role, units, initialUnit) => {
      state.role = role as string;
      state.units = units as string[];
      render(
        <AttentionCenterPanel
          open
          onClose={vi.fn()}
          initialKey="cancellations"
          initialUnit={initialUnit as string}
        />,
      );
      expect(
        screen.queryByRole("region", {
          name: "Fila de cancelamentos autorizada",
        }),
      ).toBeNull();
      expect(screen.queryByText(/Assunto solicitado/)).toBeNull();
      expect(
        screen.getByRole("heading", { name: "Central Administrativa" }),
      ).toBeTruthy();
    },
  );

  it("troca de sessão descarta alvo anterior mesmo na mesma unidade", () => {
    const view = render(<AttentionCenterPanel open onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Mensagens e histórico" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Validar solicitação exata" }),
    );
    expect(
      screen.getByText(`Solicitação exata · ${requestedChange}`),
    ).toBeTruthy();
    state.credential = "outra-sessao";
    view.rerender(<AttentionCenterPanel open onClose={vi.fn()} />);
    expect(
      screen.queryByText(`Solicitação exata · ${requestedChange}`),
    ).toBeNull();
    expect(
      screen.getByRole("heading", { name: "Mensagens e histórico" }),
    ).toBeTruthy();
  });

  it("troca programática de contexto limpa apenas a projeção antiga e ignora seu retorno tardio", () => {
    const report = vi.fn();
    const view = render(
      <AttentionCenterPanel
        open
        onClose={vi.fn()}
        initialKey="cancellations"
        onBusyChange={report}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Decidir teste" }));
    const oldBusy = state.previousBusyHandler!;
    expect(report.mock.calls).toEqual([[true]]);
    state.credential = "nova-sessao-350";
    view.rerender(
      <AttentionCenterPanel
        open
        onClose={vi.fn()}
        initialKey="cancellations"
        onBusyChange={report}
      />,
    );
    expect(
      screen
        .getByRole("button", { name: "Voltar às mensagens" })
        .closest("[inert]"),
    ).toBeNull();
    expect(report.mock.calls).toEqual([[true]]);
    fireEvent.click(screen.getByRole("button", { name: "Decidir teste" }));
    expect(report.mock.calls).toEqual([[true], [true]]);
    act(() => oldBusy(false));
    expect(report.mock.calls).toEqual([[true], [true]]);
    expect(
      screen
        .getByRole("button", { name: "Voltar às mensagens" })
        .closest("[inert]"),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Concluir decisão teste" }),
    );
    expect(report.mock.calls).toEqual([[true], [true], [false]]);
  });
});
