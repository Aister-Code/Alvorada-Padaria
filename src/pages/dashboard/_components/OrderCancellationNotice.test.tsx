// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useEffect, useRef, type ReactNode } from "react";
import { getFunctionName } from "convex/server";
import { Dialog } from "radix-ui";
import type { Id } from "@/convex/_generated/dataModel";
import type { CancellationMineSnapshot } from "@/pages/operations/cancellationReferences";
import type {
  RefundSnapshot,
  RefundMineSnapshot,
} from "@/pages/operations/refundReferences";
import { OrderCancellationNotice } from "./OrderCancellationNotice";
import { OperationalAttentionProvider } from "./OperationalAttention";
import { OperationalAppearanceMenu } from "./OperationalAppearanceMenu";
import {
  OperationalNoticeSlot,
  OperationalViewport,
} from "./OperationalViewport";

const state = vi.hoisted(() => ({
  ready: true,
  credential: "manager-session" as string | null,
  operator: { role: "gerente", units: ["matriz"] } as {
    role: string;
    units: string[];
  } | null,
  pathname: "/",
  snapshot: undefined as { count: number } | undefined,
  replies: undefined as CancellationMineSnapshot | undefined,
  refunds: undefined as RefundSnapshot | undefined,
  refundReplies: undefined as RefundMineSnapshot | undefined,
  failRefund: false,
  activeReferences: new Map<symbol, string>(),
  fail: false,
  read: vi.fn(),
  readers: new Set<symbol>(),
  maximumReaders: 0,
}));
vi.mock("@/auth/sessionCredential", () => ({
  useOperatorAccess: () => state,
}));
vi.mock("react-router-dom", () => ({
  useLocation: () => ({ pathname: state.pathname }),
}));
vi.mock("convex/react", () => ({
  useQuery: (
    reference: Parameters<typeof getFunctionName>[0],
    args: unknown,
  ) => {
    const reader = useRef(Symbol("cancellation-snapshot"));
    const referenceName = getFunctionName(reference);
    useEffect(() => {
      const readerId = reader.current;
      state.readers.add(readerId);
      state.activeReferences.set(readerId, referenceName);
      state.maximumReaders = Math.max(state.maximumReaders, state.readers.size);
      return () => {
        state.readers.delete(readerId);
        state.activeReferences.delete(readerId);
      };
    }, [referenceName]);
    state.read(getFunctionName(reference), args);
    if (state.fail) throw new Error("private-cancellation-query-timeout");
    if (getFunctionName(reference) === "operations/refunds:snapshot") {
      if (state.failRefund) throw new Error("refund-query-timeout");
      return state.refunds;
    }
    if (getFunctionName(reference) === "operations/refunds:mineSnapshot")
      return state.refundReplies;
    return getFunctionName(reference) ===
      "operations/cancellations:mineSnapshot"
      ? state.replies
      : state.snapshot;
  },
}));
vi.mock("./OperationalReadingSurface", () => ({
  OperationalReadingSurface: ({ children }: { children: ReactNode }) =>
    children,
}));
beforeEach(() => {
  vi.clearAllMocks();
  state.ready = true;
  state.credential = "manager-session";
  state.operator = { role: "gerente", units: ["matriz"] };
  state.pathname = "/";
  state.snapshot = undefined;
  state.replies = undefined;
  state.refunds = undefined;
  state.refundReplies = undefined;
  state.failRefund = false;
  state.activeReferences.clear();
  state.fail = false;
  state.readers.clear();
  state.maximumReaders = 0;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const view = (onOpen = vi.fn()) => (
  <OrderCancellationNotice onOpen={onOpen}>
    <aside>Aviso geral existente</aside>
  </OrderCancellationNotice>
);

function ActiveNoticeViews({ central = false }: { central?: boolean }) {
  return (
    <OperationalViewport notice={view()}>
      <Dialog.Root open>
        <Dialog.Portal>
          <Dialog.Overlay />
          <Dialog.Content aria-describedby={undefined}>
            <Dialog.Title>Editar produto</Dialog.Title>
            <OperationalNoticeSlot />
            <textarea
              aria-label="Observação preservada"
              defaultValue="Sem cebola"
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {central && (
        <Dialog.Root open>
          <Dialog.Portal>
            <Dialog.Overlay />
            <Dialog.Content aria-describedby={undefined}>
              <Dialog.Title>Central Administrativa</Dialog.Title>
              <OperationalNoticeSlot />
              <p>Detalhe de cancelamento aberto</p>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </OperationalViewport>
  );
}

describe("DEC-350 — aviso permanente de decisão", () => {
  it("DEC451 recolher conserva cancelamento e acesso gerencial pelo sinal do menu", () => {
    state.snapshot = { count: 2 };
    const open = vi.fn();
    render(
      <OperationalAttentionProvider>
        <OperationalViewport notice={<OrderCancellationNotice onOpen={open} />}>
          <OperationalAppearanceMenu title="Menu do teste" />
        </OperationalViewport>
      </OperationalAttentionProvider>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Recolher avisos para o menu" }),
    );
    expect(open).not.toHaveBeenCalled();
    expect(state.snapshot).toEqual({ count: 2 });
    expect(screen.getByLabelText("Urgente: há assuntos no menu")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Menu do teste" }));
    fireEvent.click(screen.getByRole("button", { name: "Urgente" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: /Urgente · Cancelamentos aguardam decisão/,
      }),
    );
    expect(open).toHaveBeenCalledExactlyOnceWith("matriz");
  });
  it.each(["approved", "rejected"] as const)(
    "DEC351 avisa solicitante de %s até leitura confirmada, sem ciência encerrar",
    (stateValue) => {
      state.operator!.role = "atendente";
      const id = "response-351" as Id<"orderChanges">;
      state.replies = {
        pending: 0,
        unread: 1,
        first: { id, number: "#000004", state: stateValue, at: 1 },
      };
      const open = vi.fn();
      const viewReply = () => (
        <OperationalViewport
          notice={
            <OrderCancellationNotice onOpen={vi.fn()} onOpenMine={open} />
          }
        >
          <p>Operação atual</p>
        </OperationalViewport>
      );
      const rendered = render(<div className="dark">{viewReply()}</div>);
      expect(screen.getByRole("status").textContent).toContain(
        stateValue === "approved" ? "aprovado" : "recusado",
      );
      expect(screen.getByRole("status").textContent).toContain("#000004");
      fireEvent.click(screen.getByRole("button", { name: "Ver resposta" }));
      expect(open).toHaveBeenCalledWith(id, "matriz");
      expect(screen.getByRole("button", { name: "Ver resposta" })).toBeTruthy();
      state.replies = undefined;
      rendered.rerender(<div className="dark">{viewReply()}</div>);
      expect(screen.getByRole("button", { name: "Ver resposta" })).toBeTruthy();
      state.replies = { pending: 0, unread: 0, first: null };
      rendered.rerender(<div className="dark">{viewReply()}</div>);
      expect(screen.queryByRole("button", { name: "Ver resposta" })).toBeNull();
      expect(
        state.read.mock.calls.every(
          ([name]) => name === "operations/cancellations:mineSnapshot",
        ),
      ).toBe(true);
    },
  );
  it("DEC351 mantém pendência gerencial e resposta em um publisher, sem notificação a si", () => {
    state.snapshot = { count: 2 };
    state.replies = { pending: 1, unread: 0, first: null };
    const rendered = render(
      <OperationalViewport
        notice={
          <OrderCancellationNotice onOpen={vi.fn()} onOpenMine={vi.fn()} />
        }
      >
        Conteúdo
      </OperationalViewport>,
    );
    expect(screen.getByRole("button", { name: "Analisar" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ver resposta" })).toBeNull();
    expect(
      rendered.container.querySelectorAll(
        "[data-operational-notice-presentation]",
      ),
    ).toHaveLength(1);
    expect(new Set(state.read.mock.calls.map(([name]) => name))).toEqual(
      new Set([
        "operations/cancellations:snapshot",
        "operations/cancellations:mineSnapshot",
      ]),
    );
  });
  it.each([false, true])(
    "recupera a consulta no slot ativo com Central aberta=%s sem duplicar o reader ou descartar a contagem",
    (central) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      state.snapshot = { count: 2 };
      const rendered = render(<ActiveNoticeViews />);
      const note = screen.getByRole("textbox", {
        name: "Observação preservada",
      }) as HTMLTextAreaElement;
      fireEvent.change(note, { target: { value: "Sem cebola, bem passado" } });
      rendered.rerender(<ActiveNoticeViews central={central} />);
      state.fail = true;
      rendered.rerender(<ActiveNoticeViews central={central} />);
      const activeDialog = screen.getByRole("dialog", {
        name: central ? "Central Administrativa" : "Editar produto",
      });
      const active = within(activeDialog);
      const retry = active.getByRole("button", { name: "Tentar novamente" });
      expect(retry.closest("[data-operational-notice-slot]")).toBeTruthy();
      expect(
        screen.getAllByRole("button", { name: "Tentar novamente" }),
      ).toHaveLength(1);
      expect(active.getByRole("button", { name: "Analisar" })).toBeTruthy();
      expect(active.getByRole("alert").textContent).toContain("· 2");
      expect(
        screen.queryByText("private-cancellation-query-timeout"),
      ).toBeNull();
      expect(state.maximumReaders).toBe(1);
      expect(
        state.read.mock.calls.every(
          ([name]) => name === "operations/cancellations:snapshot",
        ),
      ).toBe(true);
      state.fail = false;
      state.snapshot = undefined;
      fireEvent.click(retry);
      expect(
        active.queryByRole("button", { name: "Tentar novamente" }),
      ).toBeNull();
      expect(active.getByRole("alert").textContent).toContain("· 2");
      expect(state.readers.size).toBe(1);
      expect(state.maximumReaders).toBe(1);
      expect(note.isConnected).toBe(true);
      expect(note.value).toBe("Sem cebola, bem passado");
      state.snapshot = { count: 0 };
      rendered.rerender(<ActiveNoticeViews central={central} />);
      expect(active.queryByRole("button", { name: "Analisar" })).toBeNull();
      expect(
        activeDialog.querySelector("[data-operational-notice-slot]"),
      ).toBeNull();
      expect(state.maximumReaders).toBe(1);
    },
  );
  it("mantém o aviso e impede Analisar enquanto uma decisão está em gravação", () => {
    state.snapshot = { count: 1 };
    const open = vi.fn();
    const rendered = render(<OrderCancellationNotice onOpen={open} disabled />);
    const button = screen.getByRole("button", {
      name: "Analisar",
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(open).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("· 1");
    rendered.rerender(<OrderCancellationNotice onOpen={open} />);
    fireEvent.click(screen.getByRole("button", { name: "Analisar" }));
    expect(open).toHaveBeenCalledWith("matriz");
  });
  it.each(["gerente", "proprietaria", "proprietario"])(
    "apresenta pendências já existentes para %s no primeiro snapshot",
    (role) => {
      state.operator!.role = role;
      state.snapshot = { count: 2 };
      const open = vi.fn();
      render(view(open));
      expect(
        screen.getByRole("complementary", {
          name: "Cancelamentos aguardando decisão",
        }),
      ).toBeTruthy();
      expect(screen.getByRole("alert").textContent).toContain("· 2");
      expect(screen.queryByText("Aviso geral existente")).toBeNull();
      const notice = screen.getByRole("complementary", {
        name: "Cancelamentos aguardando decisão",
      });
      expect(within(notice).getByRole("alert").textContent).toContain(
        "Urgente",
      );
      expect(notice.querySelector(".lucide-ban")).toBeNull();
      expect(
        screen.queryByRole("button", { name: /Ciente|Fechar|Dispensar/ }),
      ).toBeNull();
      expect(state.read).toHaveBeenCalledWith(
        "operations/cancellations:snapshot",
        {
          credential: "manager-session",
          unit: "matriz",
        },
      );
      fireEvent.click(screen.getByRole("button", { name: "Analisar" }));
      expect(open).toHaveBeenCalledWith("matriz");
      expect(screen.getByRole("alert").textContent).toContain("· 2");
    },
  );
  it("loading não vira zero nem remove a última pendência confirmada", () => {
    const rendered = render(view());
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Aviso geral existente")).toBeTruthy();
    state.snapshot = { count: 1 };
    rendered.rerender(view());
    expect(screen.getByRole("alert").textContent).toContain(
      "Cancelamento aguarda decisão",
    );
    state.snapshot = undefined;
    rendered.rerender(view());
    expect(screen.getByRole("alert").textContent).toContain("· 1");
    state.snapshot = { count: 0 };
    rendered.rerender(view());
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Aviso geral existente")).toBeTruthy();
  });
  it("recarregar volta a mostrar o pendente, sem depender de chegada ou ciência", () => {
    state.snapshot = { count: 3 };
    const rendered = render(view());
    fireEvent.click(screen.getByRole("button", { name: "Analisar" }));
    rendered.unmount();
    render(view());
    expect(screen.getByRole("alert").textContent).toContain("· 3");
    expect(
      state.read.mock.calls.every(
        ([name]) => name === "operations/cancellations:snapshot",
      ),
    ).toBe(true);
  });
  it("uma falha mantém a pendência e disponibiliza retentativa sem expor erro privado", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    state.snapshot = { count: 2 };
    const rendered = render(view());
    state.fail = true;
    rendered.rerender(view());
    expect(screen.getByRole("button", { name: "Analisar" })).toBeTruthy();
    expect(
      screen.getByText("Não foi possível consultar os novos avisos."),
    ).toBeTruthy();
    expect(screen.queryByText("private-cancellation-query-timeout")).toBeNull();
    state.fail = false;
    state.snapshot = { count: 0 };
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(screen.queryByRole("button", { name: "Analisar" })).toBeNull();
    expect(screen.getByText("Aviso geral existente")).toBeTruthy();
  });
  it("falha inicial não impede o conteúdo anterior da página", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    state.fail = true;
    render(view());
    expect(screen.getByText("Aviso geral existente")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Tentar novamente" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Analisar" })).toBeNull();
  });
  it("troca de credencial não reutiliza contagem privada da sessão anterior", () => {
    state.snapshot = { count: 4 };
    const rendered = render(view());
    state.credential = "other-manager-session";
    state.snapshot = undefined;
    rendered.rerender(view());
    expect(screen.queryByRole("button", { name: "Analisar" })).toBeNull();
    expect(screen.getByText("Aviso geral existente")).toBeTruthy();
    expect(state.read).toHaveBeenLastCalledWith(
      "operations/cancellations:snapshot",
      {
        credential: "other-manager-session",
        unit: "matriz",
      },
    );
  });
  it.each([
    "atendente",
    "caixa",
    "delivery",
    "producao",
    "separacao",
    "financeiro",
    "superadmin",
  ])("não consulta nem revela pendência gerencial para %s", (role) => {
    state.operator!.role = role;
    state.snapshot = { count: 2 };
    render(view());
    expect(state.read).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Analisar" })).toBeNull();
  });
  it.each(["/cardapio", "/catalogo", "/admin", "/auth/callback"])(
    "não interfere na superfície %s",
    (pathname) => {
      state.pathname = pathname;
      render(view());
      expect(state.read).not.toHaveBeenCalled();
    },
  );
  it.each(["loading", "signed-out", "unit"])(
    "não consulta com acesso %s",
    (access) => {
      if (access === "loading") state.ready = false;
      if (access === "signed-out") state.credential = null;
      if (access === "unit") state.operator!.units = ["filial"];
      render(view());
      expect(state.read).not.toHaveBeenCalled();
    },
  );
  it.each([false, true])(
    "usa destaque canônico com contador integral no tema noite=%s",
    (night) => {
      state.operator!.units = ["*"];
      state.snapshot = { count: 1234 };
      const rendered = render(
        <div className={night ? "dark" : ""}>{view()}</div>,
      );
      const badge = within(rendered.container).getByRole("alert");
      expect(badge.textContent).toContain("1234");
      expect(badge.className).not.toMatch(/truncate|line-clamp/);
    },
  );
});

describe("DEC354 aviso de devolução na mesma apresentação", () => {
  const snapshot = {
    count: 1,
    refundCount: 1,
    checkCount: 0,
    dueCents: 5300,
    first: {
      recordId: "financial-354" as Id<"orderFinancialRecords">,
      number: "#000001",
      stage: "refund" as const,
    },
  };
  const notice = (open = vi.fn(), done = vi.fn()) => (
    <OrderCancellationNotice
      onOpen={vi.fn()}
      onOpenRefunds={open}
      onOpenRefundResult={done}
    >
      <aside>Aviso geral existente</aside>
    </OrderCancellationNotice>
  );
  it("Caixa vê pendência, abre pedido exato e mantém alerta durante loading", () => {
    state.operator = { role: "caixa", units: ["matriz"] };
    state.refunds = snapshot;
    const open = vi.fn();
    const { rerender } = render(notice(open));
    expect(screen.getByLabelText("Devoluções aguardando o Caixa")).toBeTruthy();
    expect(screen.getByText("Devolver · R$ 53,00")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Abrir" }));
    expect(open).toHaveBeenCalledWith("matriz", "financial-354");
    state.refunds = undefined;
    rerender(notice(open));
    expect(screen.getByText("Devolver · R$ 53,00")).toBeTruthy();
    state.refunds = {
      ...snapshot,
      refundCount: 0,
      checkCount: 1,
      dueCents: 0,
      first: { ...snapshot.first, stage: "check" },
    };
    rerender(notice(open));
    expect(screen.getByText(/Devoluções · a conferir/)).toBeTruthy();
    expect(screen.queryByText("Devolver · R$ 53,00")).toBeNull();
    state.refunds = {
      ...snapshot,
      count: 0,
      refundCount: 0,
      dueCents: 0,
      first: null,
    };
    rerender(notice(open));
    expect(screen.queryByLabelText("Devoluções aguardando o Caixa")).toBeNull();
  });
  it("atendente somente recebe seu resultado e não consulta pendentes financeiros", () => {
    state.operator = { role: "atendente", units: ["matriz"] };
    state.refundReplies = {
      unread: 1,
      first: {
        changeId: "change-354" as Id<"orderChanges">,
        number: "#000001",
        eventId: "event-354" as Id<"orderFinancialEvents">,
      },
    };
    const done = vi.fn();
    render(notice(vi.fn(), done));
    expect(
      state.read.mock.calls.some(
        ([name]) => name === "operations/refunds:snapshot",
      ),
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Ver resultado" }));
    expect(done).toHaveBeenCalledWith("change-354", "matriz");
  });
  it("um leitor por fonte apresenta o mesmo aviso dentro do modal sem perder rascunho", () => {
    state.refunds = snapshot;
    render(
      <OperationalViewport notice={notice()}>
        <Dialog.Root open>
          <Dialog.Portal>
            <Dialog.Overlay />
            <Dialog.Content aria-describedby={undefined}>
              <Dialog.Title>Editar produto</Dialog.Title>
              <OperationalNoticeSlot />
              <textarea aria-label="Observação" defaultValue="Sem orégano" />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </OperationalViewport>,
    );
    expect(
      [...state.activeReferences.values()].filter(
        (name) => name === "operations/refunds:snapshot",
      ),
    ).toHaveLength(1);
    expect(
      [...state.activeReferences.values()].filter(
        (name) => name === "operations/refunds:mineSnapshot",
      ),
    ).toHaveLength(1);
    expect(
      (
        screen.getByRole("textbox", {
          name: "Observação",
        }) as HTMLTextAreaElement
      ).value,
    ).toBe("Sem orégano");
    expect(
      screen.getAllByRole("complementary", {
        name: "Devoluções aguardando o Caixa",
      }),
    ).toHaveLength(1);
  });
  it("erro de consulta preserva pendência conhecida até recuperação confirmada", () => {
    state.refunds = snapshot;
    const { rerender } = render(notice());
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    state.failRefund = true;
    rerender(notice());
    expect(screen.getByText("Devolver · R$ 53,00")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /Ciente|Fechar aviso/ }),
    ).toBeNull();
    error.mockRestore();
  });
  it.each(["/cardapio", "/login"])(
    "não publica informação financeira em %s",
    (pathname) => {
      state.pathname = pathname;
      state.refunds = snapshot;
      render(notice());
      expect(state.read).not.toHaveBeenCalled();
      expect(
        screen.queryByLabelText("Devoluções aguardando o Caixa"),
      ).toBeNull();
    },
  );
});
