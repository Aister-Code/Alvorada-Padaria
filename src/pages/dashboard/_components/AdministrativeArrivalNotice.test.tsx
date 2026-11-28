// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState, type ReactNode } from "react";
import { getFunctionName } from "convex/server";
import type { CentralNotification } from "@/convex/administration/contracts";
import {
  AdministrativeArrivalNotice,
  AdministrativeArrivalsPanel,
} from "./AdministrativeArrivalNotice";
import {
  AdministrativeArrivalProvider,
  AdministrativeArrivalSlot,
  AdministrativeOrderAttention,
} from "./AdministrativeArrivalPlacement";
import { OperationalOrderSearch } from "@/pages/catalog/_components/OperationalOrderSearch";
import { OperationalViewport } from "./OperationalViewport";
import { OperationalPageOverlay } from "./OperationalDialog";

const transport = vi.hoisted(() => ({
  read: vi.fn(),
  mutate: vi.fn(),
  history: vi.fn(),
}));
const state = vi.hoisted(() => ({
  credential: "manager-session" as string | null,
  role: "gerente",
  units: ["matriz"],
  path: "/",
  data: undefined as CentralNotification[] | undefined,
  readFailure: false,
}));
vi.mock("react-router-dom", () => ({
  useLocation: () => ({ pathname: state.path }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("@/pages/operations/OperationalTimelines", () => ({
  OrderConferenceHistory: (props: unknown) => {
    transport.history(props);
    return <p>Histórico existente autorizado</p>;
  },
}));
vi.mock("@/auth/sessionCredential", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/sessionCredential")>()),
  useOperatorAccess: () => ({
    credential: state.credential,
    operator: { role: state.role, units: state.units },
  }),
}));
vi.mock("./OperationalReadingSurface", () => ({
  OperationalReadingSurface: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("convex/react", () => ({
  useQuery: (reference: Parameters<typeof getFunctionName>[0], args: unknown) =>
    transport.read(getFunctionName(reference), args),
  useMutation:
    (reference: Parameters<typeof getFunctionName>[0]) => (args: unknown) =>
      transport.mutate(getFunctionName(reference), args),
}));

// These existing cases exercise actions after the user opens the compact summary.
// Separate DEC420 cases verify that the summary itself starts collapsed.
function renderOpenArrivals(ui: ReactNode) {
  const tree = (children: ReactNode) => (
    <AdministrativeArrivalProvider>
      <AdministrativeArrivalSlot />
      {children}
    </AdministrativeArrivalProvider>
  );
  const view = render(tree(ui));
  const reveal = () => {
    const correction = screen.queryByRole("button", {
      name: /^A corrigir(?: · [^,]+)?, \d+ pedidos?$/,
      hidden: true,
    });
    if (correction) {
      const legacy = screen.queryByRole("dialog", { name: "Pendências" });
      if (legacy)
        fireEvent.click(within(legacy).getByRole("button", { name: /Fechar/ }));
      if (!screen.queryByRole("dialog")) fireEvent.click(correction);
      return;
    }
    const button = screen.queryByRole("button", {
      name: "Pendências da operação",
      hidden: true,
    });
    if (button?.getAttribute("aria-expanded") === "false")
      fireEvent.click(button);
  };
  reveal();
  return {
    ...view,
    rerender(next: ReactNode) {
      view.rerender(tree(next));
      reveal();
    },
  };
}

function notice(key: string, fingerprint = "version-1"): CentralNotification {
  return {
    key,
    fingerprint,
    title: `Assunto ${key}`,
    sender: "Colaborador fictício",
    area: "catalogo",
    kind: "issue",
    date: "2026-10-10T10:00:00.000Z",
    acknowledged: false,
  };
}

it.each([false, true])(
  "DEC422 resume as duas correções iguais do print sem apagar nenhuma, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const first = {
      ...notice("correction:first"),
      source: "correction" as const,
      order: { kind: "presencial" as const, pedidoId: "pedido422" as never },
      customerName: "Maria",
      orderNumber: "#000002",
      correctionReason: "Teste",
      status: "correction_working",
    };
    state.data = [first, { ...first, key: "correction:second" }];
    renderOpenArrivals(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
    expect(screen.getAllByText("A corrigir:")).toHaveLength(1);
    expect(
      screen.getAllByRole("button", { name: "Abrir correção" }),
    ).toHaveLength(1);
    expect(
      screen.queryByRole("button", {
        name: "Pendências da operação",
        hidden: true,
      }),
    ).toBeNull();
    expect(state.data).toHaveLength(2);
    expect(transport.mutate).not.toHaveBeenCalled();
  },
);
it("DEC422 aviso rotineiro não cria caixa ou modal de entrada nem ciência", () => {
  const mounted = render(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
  state.data = [{ ...notice("routine"), kind: "notice", source: "message" }];
  mounted.rerender(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Pendências da operação" }),
  ).toBeNull();
  expect(transport.mutate).not.toHaveBeenCalled();
});
it.each([false, true])(
  "DEC423 pedidos aparecem somente no acesso do painel, incluindo tarefa inicial já cientificada, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    state.data = [
      {
        ...notice("fulfillment:423"),
        kind: "task",
        source: "fulfillment",
        conferenceReady: true,
        acknowledged: true,
        order: { kind: "presencial", pedidoId: "pedido423" as never },
      },
    ];
    const view = render(
      <AdministrativeArrivalProvider>
        <AdministrativeArrivalNotice onOpen={vi.fn()} />
      </AdministrativeArrivalProvider>,
    );
    expect(
      screen.queryByRole("button", { name: "Pendências da operação" }),
    ).toBeNull();
    view.rerender(
      <AdministrativeArrivalProvider>
        <AdministrativeArrivalSlot label="Pedidos" />
        <AdministrativeArrivalNotice onOpen={vi.fn()} />
      </AdministrativeArrivalProvider>,
    );
    expect(
      screen.getByRole("button", { name: "Pendências da operação" })
        .textContent,
    ).toContain("Pedidos1");
    fireEvent.click(
      screen.getByRole("button", { name: "Pendências da operação" }),
    );
    expect(screen.getByRole("dialog", { name: "Pendências" })).toBeTruthy();
    expect(transport.mutate).not.toHaveBeenCalled();
  },
);
it("DEC422 outro responsável consulta somente seu snapshot autorizado", () => {
  state.role = "atendente";
  render(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
  expect(transport.read).toHaveBeenCalledWith(
    "administration/central:notificationSnapshot",
    { credential: state.credential, unit: "matriz" },
  );
});
it.each([false, true])(
  "DEC424 identifica cliente, operação e setor sem fundir pendências distintas, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const correction: CentralNotification = {
      ...notice("correction:424"),
      source: "correction",
      kind: "task",
      status: "correction_working",
      order: { kind: "presencial", pedidoId: "p424" as never },
      customerName: "Aister",
      orderNumber: "#000001",
      orderSectorLabel: "Delivery",
      responsibleSectorLabel: "Separação/embalo",
      correctionReason: "Teste",
    };
    const delivery: CentralNotification = {
      ...notice("delivery-pending:424"),
      source: "delivery_pending",
      order: { kind: "presencial", pedidoId: "p424-3" as never },
      customerName: "Aister",
      orderNumber: "#000003",
      orderSectorLabel: "Delivery",
      title: "Recebimento pendente · #000003",
    };
    const acknowledge = vi.fn();
    render(
      <AdministrativeArrivalsPanel
        entries={[
          correction,
          {
            ...correction,
            key: "correction:424:kitchen",
            responsibleSectorLabel: "Cozinha",
          },
          delivery,
        ]}
        onOpen={vi.fn()}
        onAcknowledge={acknowledge}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Pendências da operação" }),
    );
    expect(screen.getAllByRole("heading", { name: "Aister" })).toHaveLength(2);
    expect(screen.getByText("Pedido #000001 · Delivery")).toBeTruthy();
    expect(screen.getByText("Pedido #000003 · Delivery")).toBeTruthy();
    expect(screen.queryByText("Pedido vinculado")).toBeNull();
    expect(screen.queryByText("Recebimento pendente · #000003")).toBeNull();
    expect(
      screen.getAllByRole("button", { name: "Abrir correção" }),
    ).toHaveLength(2);
    expect(screen.getByText("Separação/embalo")).toBeTruthy();
    expect(screen.getByText("Cozinha")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ciente" }));
    expect(acknowledge).toHaveBeenCalledExactlyOnceWith(delivery);
  },
);

it.each([false, true])(
  "DEC421: cliente antes do protocolo, resumo e histórico tipado sem ciência nem busca, noite=%s",
  async (night) => {
    document.documentElement.classList.toggle("dark", night);
    const order = {
      kind: "presencial" as const,
      pedidoId: "pedido-vinculado-421" as never,
    };
    state.data = [
      {
        ...notice("correction:421"),
        source: "correction",
        customerName: "Maria Oliveira",
        orderNumber: "#000002",
        order,
        title: "Correção · #999999 · Pizza",
        correctionReason: "Embalagem danificada",
        note: "Separação · Embalagem danificada",
      },
    ];
    renderOpenArrivals(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
    expect(
      screen.getByRole("heading", { name: "Maria Oliveira" }),
    ).toBeTruthy();
    expect(screen.getByText("Pedido #000002")).toBeTruthy();
    expect(screen.getByText("A corrigir:")).toBeTruthy();
    expect(screen.getByText("Embalagem danificada")).toBeTruthy();
    expect(
      screen.queryByText(/Quem age|Setor responsável|atualizações/),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Opções da pendência #000002" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
    const history = screen.getByRole("dialog", { name: "Histórico do pedido" });
    expect(transport.history).toHaveBeenCalledWith(
      expect.objectContaining({
        credential: state.credential,
        unit: "matriz",
        order,
      }),
    );
    expect(within(history).queryByRole("searchbox")).toBeNull();
    expect(transport.mutate).not.toHaveBeenCalled();
    fireEvent.click(within(history).getByRole("button", { name: /Fechar/ }));
    expect(
      await screen.findByRole("dialog", { name: "A corrigir" }),
    ).toBeTruthy();
    expect(transport.mutate).not.toHaveBeenCalled();
  },
);

it("DEC421: não duplica correção, conferência bloqueada e seu espelho automático, nem registra ciência ao resumir", () => {
  const order = { kind: "presencial" as const, pedidoId: "pedido421" as never };
  const correction = {
    ...notice("correction:421"),
    source: "correction" as const,
    order,
    orderNumber: "#000002",
    customerName: "Maria",
    correctionReason: "Embalagem danificada",
  };
  const conference = {
    ...notice("fulfillment:421"),
    source: "fulfillment" as const,
    order,
    orderNumber: "#000002",
    customerName: "Maria",
    status: "correction_pending",
    conferenceReady: true,
    note: "Impedimento: Embalagem danificada",
  };
  const result = {
    ...notice("fulfillment-result:421"),
    source: "result" as const,
    order,
  };
  state.data = [correction, conference, result];
  const view = renderOpenArrivals(
    <AdministrativeArrivalNotice onOpen={vi.fn()} />,
  );
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Abrir correção" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Abrir pedido" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Ciente" })).toBeNull();
  expect(transport.mutate).not.toHaveBeenCalled();
  state.data = [
    {
      ...conference,
      status: "reconference",
      fingerprint: "corrigido",
      note: "",
    },
    result,
  ];
  view.rerender(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
  expect(
    screen.getByRole("button", { name: "Abrir pedido" }).textContent,
  ).toContain("A conferir");
  expect(screen.queryByRole("button", { name: "Ciente" })).toBeNull();
  expect(transport.mutate).not.toHaveBeenCalled();
});

it("DEC420: usa o slot junto da busca, conserva o rascunho e mostra a pendência no pedido vinculado", () => {
  const linked = { kind: "catalog" as const, requestId: "pedido420" as never };
  const open = vi.fn();
  state.data = [
    {
      ...notice("correction:420"),
      source: "correction",
      order: linked,
      orderNumber: "#000020",
      title: "Correção · #000020 · Pizza",
      note: "Separação · Embalagem",
    },
  ];
  function Work() {
    const [search, setSearch] = useState(""),
      [central, setCentral] = useState(false);
    return (
      <AdministrativeArrivalProvider>
        <OperationalOrderSearch value={search} onChange={setSearch} />
        <section aria-label="Pedido em análise">
          <AdministrativeOrderAttention identity="catalog:pedido420" />
        </section>
        {central && (
          <div role="dialog" aria-label="Central">
            <button onClick={() => setCentral(false)}>
              Voltar para Recebidos
            </button>
          </div>
        )}
        <AdministrativeArrivalNotice
          hidden={central}
          onOpen={(...args) => {
            open(...args);
            setCentral(true);
          }}
        />
      </AdministrativeArrivalProvider>
    );
  }
  const view = render(<Work />);
  const input = screen.getByRole("searchbox", {
    name: "Nome, celular ou pedido",
  });
  fireEvent.change(input, { target: { value: "Cliente de teste" } });
  const slot = view.container.querySelector(
    "[data-administrative-arrival-slot]",
  )!;
  expect(within(slot as HTMLElement).queryByRole("button")).toBeNull();
  expect(screen.queryByRole("dialog", { name: "A corrigir" })).toBeNull();
  expect(
    within(screen.getByRole("region", { name: "Pedido em análise" })).getByText(
      "A corrigir",
    ),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "A corrigir, 1 pedido" }));
  expect(
    within(slot as HTMLElement).queryByRole("button", { name: "Ciente" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Abrir correção" }));
  expect(open).toHaveBeenCalledExactlyOnceWith(
    "correction:420",
    "matriz",
    linked,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Voltar para Recebidos" }),
  );
  expect(screen.getByRole("searchbox")).toBe(input);
  expect((input as HTMLInputElement).value).toBe("Cliente de teste");
  expect(transport.mutate).not.toHaveBeenCalled();
});

beforeEach(() => {
  vi.clearAllMocks();
  state.credential = "manager-session";
  state.role = "gerente";
  state.units = ["matriz"];
  state.path = "/";
  state.data = [];
  state.readFailure = false;
  transport.read.mockImplementation(() => {
    if (state.readFailure) throw new Error("private_read_failed");
    return state.data;
  });
  transport.mutate.mockResolvedValue({ acknowledged: true });
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});

describe("DEC-CATALOGO-374: aviso direto e oportuno", () => {
  it.each([false, true])(
    "DEC386 aviso de correção mostra motivo e abre o pedido exato, noite=%s",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      const open = vi.fn(),
        view = renderOpenArrivals(
          <AdministrativeArrivalNotice onOpen={open} />,
        ),
        order = { kind: "presencial" as const, pedidoId: "pedido386" as never };
      state.data = [
        {
          ...notice("correction:386:issue"),
          source: "correction",
          kind: "task",
          area: "pedidos",
          title: "Correção · #000006 · Misto",
          note: "Tradicionais · Preparo incorreto",
          order,
        },
      ];
      view.rerender(<AdministrativeArrivalNotice onOpen={open} />);
      expect(screen.getByText("Tradicionais · Preparo incorreto")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Abrir correção" }));
      expect(open).toHaveBeenCalledExactlyOnceWith(
        "correction:386:issue",
        "matriz",
        order,
      );
      expect(transport.mutate).not.toHaveBeenCalled();
    },
  );
  it.each([false, true])(
    "DEC421 não repete responsável/remetente e abre pedido sem gravar, noite=%s",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      const open = vi.fn(),
        view = renderOpenArrivals(
          <AdministrativeArrivalNotice onOpen={open} />,
        );
      const order = {
        kind: "presencial" as const,
        pedidoId: "pedido374" as never,
      };
      state.data = [
        {
          ...notice("fulfillment:374"),
          source: "fulfillment",
          kind: "task",
          title: "Conferência · #000005",
          conferenceLabel: "Entrega",
          conferenceReady: true,
          conferenceResponsibleName: "Ruth",
          sender: "Ruth",
          note: "Conferência designada a Ruth",
          order,
        },
      ];
      view.rerender(<AdministrativeArrivalNotice onOpen={open} />);
      expect(
        screen.getByRole("heading", { name: "Pedido #000005 para conferir" }),
      ).toBeTruthy();
      expect(screen.queryByText("Responsável: Ruth")).toBeNull();
      expect(screen.queryByText("Encaminhado por Ruth")).toBeNull();
      expect(screen.queryByText("Conferência atribuída")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Abrir pedido" }));
      expect(open).toHaveBeenCalledExactlyOnceWith(
        "fulfillment:374",
        "matriz",
        order,
      );
      expect(transport.mutate).not.toHaveBeenCalled();
    },
  );
  it("não mostra atribuição prematura ou autodesignação, mas preserva impedimento", () => {
    const view = renderOpenArrivals(
      <AdministrativeArrivalNotice onOpen={vi.fn()} />,
    );
    const row = {
      ...notice("fulfillment:374"),
      source: "fulfillment" as const,
      title: "Conferência · #000005",
      conferenceReady: false,
      note: "Conferência designada a Ruth",
    };
    state.data = [row];
    view.rerender(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
    expect(screen.queryByRole("article")).toBeNull();
    state.data = [
      { ...row, conferenceReady: true, conferenceSelfAssigned: true },
    ];
    view.rerender(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
    expect(screen.queryByRole("article")).toBeNull();
    state.data = [
      {
        ...row,
        fingerprint: "impediment",
        conferenceSelfAssigned: true,
        note: "Impedimento: falta embalagem",
      },
    ];
    view.rerender(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
    expect(
      screen.getByRole("heading", { name: "Impedimento na conferência" }),
    ).toBeTruthy();
  });
  it("Entendi registra apenas ciência, aguarda retorno e permite retentativa", async () => {
    transport.mutate.mockRejectedValueOnce(new Error("offline"));
    const open = vi.fn(),
      view = renderOpenArrivals(<AdministrativeArrivalNotice onOpen={open} />);
    state.data = [
      {
        ...notice("fulfillment:374"),
        source: "fulfillment",
        title: "Conferência · #000005",
        conferenceReady: true,
      },
    ];
    view.rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(
      screen
        .getByRole("button", { name: "Abrir pedido" })
        .hasAttribute("disabled"),
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Entendi" }));
    await screen.findByText(
      "Não foi possível registrar sua ciência. Tente novamente.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Entendi" }));
    await waitFor(() => expect(screen.queryByRole("article")).toBeNull());
    expect(
      transport.mutate.mock.calls.every(
        ([name]) => name === "administration/central:acknowledgeNotification",
      ),
    ).toBe(true);
    expect(open).not.toHaveBeenCalled();
  });
});

describe("DEC-CATALOGO-334: novas chegadas com ciência independente", () => {
  it.each([false, true])(
    "DEC368: orienta a atividade factual sem atribuir, resolver ou confirmar leitura automaticamente, noite=%s",
    (dark) => {
      document.documentElement.classList.toggle("dark", dark);
      const open = vi.fn();
      const view = renderOpenArrivals(
        <AdministrativeArrivalNotice onOpen={open} />,
      );
      const task = {
        ...notice("fulfillment:368"),
        source: "fulfillment" as const,
        kind: "task" as const,
        area: "pedidos" as const,
        title: "Conferência · #000004",
        note: "Aguardando designação do gerente",
        conferenceLabel: "Entrega",
        sender: "Ruth",
        order: { kind: "presencial" as const, pedidoId: "pedido374" as never },
      };
      for (const [note, title] of [
        ["Aguardando designação do gerente", "Definir conferente"],
        ["Conferência designada a Maria", "Pedido #000004 para conferir"],
        ["Responsável definido: Maria", "Pedido #000004 para conferir"],
        ["Impedimento: embalagem indisponível", "Impedimento na conferência"],
      ]) {
        state.data = [{ ...task, note, fingerprint: note }];
        view.rerender(<AdministrativeArrivalNotice onOpen={open} />);
        expect(screen.getByRole("heading", { name: title })).toBeTruthy();
        expect(screen.queryByText("Encaminhado por Ruth")).toBeNull();
        expect(
          screen.getByRole("button", { name: "Abrir pedido" }).textContent,
        ).toContain(
          note.startsWith("Impedimento:")
            ? note
            : title.includes("Definir")
              ? title
              : "A conferir",
        );
        expect(screen.getAllByRole("article")).toHaveLength(1);
        const button = screen.getByRole("button", { name: "Abrir pedido" });
        expect((button as HTMLButtonElement).disabled).toBe(false);
        fireEvent.click(button);
        expect(open).toHaveBeenLastCalledWith(task.key, "matriz", task.order);
        expect(transport.mutate).not.toHaveBeenCalled();
      }
      expect(state.data?.[0]?.note).toBe("Impedimento: embalagem indisponível");
      expect(screen.queryByText("Novo assunto")).toBeNull();
      expect(screen.queryByRole("button", { name: "Ver assunto" })).toBeNull();
    },
  );
  it.each([
    ["request", "Aprovação pendente", "Ver solicitação"],
    ["task", "Tarefa", "Ver tarefa"],
    ["issue", "Pendências para sua atenção", "Ver pendência"],
  ] as const)(
    "DEC368: %s descreve a atividade e abre o registro original sem gravar",
    (kind, _title, action) => {
      const open = vi.fn();
      const view = renderOpenArrivals(
        <AdministrativeArrivalNotice onOpen={open} />,
      );
      const row = { ...notice("atividade"), kind };
      state.data = [row];
      view.rerender(<AdministrativeArrivalNotice onOpen={open} />);
      expect(screen.getByRole("heading", { name: row.title })).toBeTruthy();
      expect(screen.getByRole("article", { name: row.title })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: action }));
      expect(open).toHaveBeenCalledExactlyOnceWith(row.key, "matriz");
      expect(transport.mutate).not.toHaveBeenCalled();
      expect(state.data[0]).toEqual(row);
    },
  );
  it("DEC-350 deixa cancelamento para o aviso permanente e conserva ciência dos demais assuntos", () => {
    const open = vi.fn();
    const rendered = renderOpenArrivals(
      <AdministrativeArrivalNotice onOpen={open} />,
    );
    state.data = [
      {
        ...notice("cancellation:one"),
        source: "cancellation",
        pendingDecision: true,
      },
    ];
    rendered.rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(screen.queryByText("Assunto cancellation:one")).toBeNull();
    expect(screen.queryByRole("button", { name: "Ciente" })).toBeNull();
    state.data = [...state.data, notice("other")];
    rendered.rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(screen.getByRole("article", { name: "Assunto other" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Ciente" })).toHaveLength(1);
    expect(screen.queryByText("Assunto cancellation:one")).toBeNull();
    expect(transport.mutate).not.toHaveBeenCalled();
  });
  it.each([false, true])(
    "DEC421 chegada da tarefa usa a próxima ação sem atribuição automática, noite=%s",
    async (dark) => {
      document.documentElement.classList.toggle("dark", dark);
      const open = vi.fn();
      const { rerender } = renderOpenArrivals(
        <AdministrativeArrivalNotice onOpen={open} />,
      );
      const task: CentralNotification = {
        ...notice("fulfillment:341", "1:pending:false"),
        title: "Conferência · #000002",
        area: "pedidos",
        kind: "task",
        source: "fulfillment",
        note: "Separação e conferência a assumir",
        conferenceLabel: "Entrega",
        sender: "Ruth",
        order: { kind: "presencial", pedidoId: "pedido341" as never },
      };
      state.data = [task];
      rerender(<AdministrativeArrivalNotice onOpen={open} />);
      const card = within(screen.getByRole("article", { name: task.title }));
      expect(card.getByText("A conferir")).toBeTruthy();
      expect(
        screen.getByRole("heading", { name: "Pedido #000002 para conferir" }),
      ).toBeTruthy();
      expect(card.queryByText("Entrega")).toBeNull();
      expect(card.queryByText("Encaminhado por Ruth")).toBeNull();
      expect(card.queryByText(/Tarefa · Ruth/)).toBeNull();
      expect(card.queryByRole("button", { name: /Assumir/ })).toBeNull();
      expect(transport.mutate).not.toHaveBeenCalled();
      expect(open).not.toHaveBeenCalled();
      fireEvent.click(card.getByRole("button", { name: "Abrir pedido" }));
      expect(open).toHaveBeenCalledWith(task.key, "matriz", task.order);
      expect(transport.mutate).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole("button", { name: "Pendências da operação" }),
      );
      fireEvent.click(screen.getByRole("button", { name: "Entendi" }));
      await waitFor(() =>
        expect(transport.mutate).toHaveBeenCalledWith(
          "administration/central:acknowledgeNotification",
          {
            credential: state.credential,
            unit: "matriz",
            key: task.key,
            fingerprint: task.fingerprint,
          },
        ),
      );
      expect(state.data[0]).toEqual(task);
      expect(
        transport.read.mock.calls.every(
          ([name]) => name === "administration/central:notificationSnapshot",
        ),
      ).toBe(true);
    },
  );
  it("aguarda o primeiro snapshot real e consolida o estoque inicial sem avisos", () => {
    state.data = undefined;
    const open = vi.fn();
    const { rerender } = renderOpenArrivals(
      <AdministrativeArrivalNotice onOpen={open} />,
    );
    expect(screen.queryByRole("complementary")).toBeNull();
    state.data = Array.from({ length: 192 }, (_, index) =>
      notice(String(index)),
    );
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(transport.mutate).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it("detecta nova identidade com contador igual e primeira prioridade inalterada", () => {
    const first = notice("primeiro");
    state.data = [first, notice("antigo")];
    const open = vi.fn();
    const { rerender } = renderOpenArrivals(
      <AdministrativeArrivalNotice onOpen={open} />,
    );
    state.data = [first, notice("novo")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(screen.getByRole("article", { name: "Assunto novo" })).toBeTruthy();
    expect(
      screen.queryByRole("article", { name: "Assunto primeiro" }),
    ).toBeNull();
    expect(
      screen.queryByRole("article", { name: "Assunto antigo" }),
    ).toBeNull();
    expect(open).not.toHaveBeenCalled();
  });

  it("agrupa chegadas simultâneas com opções individuais e nenhuma ciência automática", () => {
    const open = vi.fn();
    const { rerender } = renderOpenArrivals(
      <AdministrativeArrivalNotice onOpen={open} />,
    );
    state.data = [notice("pizza"), notice("acesso")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(
      screen.queryByRole("button", {
        name: "Pendências da operação",
        hidden: true,
      }),
    ).toBeNull(); // DEC422: the access button does not overlay its open dialog.
    for (const title of ["Assunto pizza", "Assunto acesso"]) {
      const card = within(screen.getByRole("article", { name: title }));
      expect(card.getByRole("button", { name: "Ciente" })).toBeTruthy();
      expect(card.getByRole("button", { name: "Ver pendência" })).toBeTruthy();
    }
    expect(transport.mutate).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it("abre exatamente o assunto e a unidade solicitados sem resolver nem confirmar ciência", () => {
    state.units = ["filial-1"];
    const open = vi.fn();
    const { rerender } = renderOpenArrivals(
      <AdministrativeArrivalNotice onOpen={open} />,
    );
    state.data = [notice("fora-da-primeira-pagina")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    fireEvent.click(screen.getByRole("button", { name: "Ver pendência" }));
    expect(open).toHaveBeenCalledExactlyOnceWith(
      "fora-da-primeira-pagina",
      "filial-1",
    );
    expect(transport.mutate).not.toHaveBeenCalled();
    expect(screen.queryByRole("article")).toBeNull();
  });

  it("registra ciência persistente só do aviso e não o reapresenta enquanto o snapshot atualiza", async () => {
    const open = vi.fn();
    const { rerender } = renderOpenArrivals(
      <AdministrativeArrivalNotice onOpen={open} />,
    );
    state.data = [notice("novo")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    fireEvent.click(screen.getByRole("button", { name: "Ciente" }));
    await waitFor(() => expect(screen.queryByRole("complementary")).toBeNull());
    expect(transport.mutate).toHaveBeenCalledExactlyOnceWith(
      "administration/central:acknowledgeNotification",
      {
        credential: "manager-session",
        unit: "matriz",
        key: "novo",
        fingerprint: "version-1",
      },
    );
    state.data = [notice("novo")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(open).not.toHaveBeenCalled();
  });

  it("mantém a chegada para tentar novamente quando a ciência falha", async () => {
    transport.mutate.mockRejectedValueOnce(new Error("offline"));
    const open = vi.fn();
    const { rerender } = renderOpenArrivals(
      <AdministrativeArrivalNotice onOpen={open} />,
    );
    state.data = [notice("novo")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    fireEvent.click(screen.getByRole("button", { name: "Ciente" }));
    await screen.findByText(
      "Não foi possível registrar sua ciência. Tente novamente.",
    );
    expect(screen.getByRole("article")).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Ciente" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Ciente" }));
    await waitFor(() => expect(screen.queryByRole("complementary")).toBeNull());
    expect(transport.mutate).toHaveBeenCalledTimes(2);
  });

  it("bloqueia envio repetido por item e preserva os outros assuntos durante a gravação", async () => {
    let finish!: () => void;
    transport.mutate.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const open = vi.fn();
    const { rerender } = renderOpenArrivals(
      <AdministrativeArrivalNotice onOpen={open} />,
    );
    state.data = [notice("primeiro"), notice("segundo")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    const first = within(
      screen.getByRole("article", { name: "Assunto primeiro" }),
    );
    fireEvent.click(first.getByRole("button", { name: "Ciente" }));
    fireEvent.click(first.getByRole("button", { name: "Registrando…" }));
    expect(transport.mutate).toHaveBeenCalledOnce();
    expect(
      (
        first.getByRole("button", {
          name: "Ver pendência",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    const second = within(
      screen.getByRole("article", { name: "Assunto segundo" }),
    );
    expect(
      (second.getByRole("button", { name: "Ciente" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
    await act(async () => finish());
    expect(
      screen.queryByRole("article", { name: "Assunto primeiro" }),
    ).toBeNull();
    expect(
      screen.getByRole("article", { name: "Assunto segundo" }),
    ).toBeTruthy();
  });

  it("deduplica atualizações repetidas e apresenta cada nova versão uma única vez", async () => {
    state.data = [notice("antigo")];
    const open = vi.fn();
    const { rerender } = renderOpenArrivals(
      <AdministrativeArrivalNotice onOpen={open} />,
    );
    state.data = [notice("antigo", "version-2")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    for (let index = 0; index < 3; index++) {
      state.data = [notice("antigo", "version-2")];
      rerender(<AdministrativeArrivalNotice onOpen={open} />);
    }
    expect(screen.getAllByRole("article")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Ciente" }));
    await waitFor(() => expect(screen.queryByRole("complementary")).toBeNull());
    state.data = [notice("antigo", "version-3")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(transport.mutate.mock.calls[0][1].fingerprint).toBe("version-2");
  });

  it("descarta entradas encerradas ou substituídas e ignora ciência já persistida", () => {
    const open = vi.fn();
    const { rerender } = renderOpenArrivals(
      <AdministrativeArrivalNotice onOpen={open} />,
    );
    state.data = [notice("novo")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    state.data = [];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(screen.queryByRole("complementary")).toBeNull();
    state.data = [{ ...notice("novo", "version-2"), acknowledged: true }];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(screen.queryByRole("complementary")).toBeNull();
    state.data = [notice("novo", "version-3")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(screen.getAllByRole("article")).toHaveLength(1);
    state.data = [notice("novo", "version-4")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });

  it("acompanha novidades sem sobrepor a Central e as mostra quando ela fecha", () => {
    const open = vi.fn();
    const { rerender } = renderOpenArrivals(
      <AdministrativeArrivalNotice onOpen={open} hidden />,
    );
    state.data = [notice("novo")];
    rerender(<AdministrativeArrivalNotice onOpen={open} hidden />);
    expect(screen.queryByRole("complementary")).toBeNull();
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(screen.getByRole("article", { name: "Assunto novo" })).toBeTruthy();
  });

  it("mantém o estado privado em trocas de tela internas e preserva foco e dados preenchidos em dia/noite", () => {
    const open = vi.fn();
    function WorkScreen({ sector }: { sector: string }) {
      return (
        <>
          <p>{sector}</p>
          <input aria-label="Observação do pedido" defaultValue="Sem cebola" />
          <AdministrativeArrivalSlot />
          <AdministrativeArrivalNotice onOpen={open} />
        </>
      );
    }
    const tree = (sector: string) => (
      <AdministrativeArrivalProvider>
        <WorkScreen sector={sector} />
      </AdministrativeArrivalProvider>
    );
    const { rerender } = render(tree("Delivery"));
    const input = screen.getByRole("textbox") as HTMLInputElement;
    input.focus();
    fireEvent.change(input, {
      target: { value: "Sem cebola, tocar a campainha" },
    });
    state.data = [notice("novo")];
    rerender(tree("Delivery"));
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe("Sem cebola, tocar a campainha");
    expect(screen.queryByRole("dialog")).toBeNull();
    document.documentElement.classList.add("dark");
    rerender(tree("Conferência"));
    expect(screen.queryByRole("article")).toBeNull();
    expect(
      screen
        .getByRole("button", { name: "Pendências da operação" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe("Sem cebola, tocar a campainha");
    expect(open).not.toHaveBeenCalled();
  });

  it.each(["/login", "/cardapio", "/admin"])(
    "não consulta nem revela avisos na rota %s",
    (path) => {
      state.path = path;
      state.data = [notice("privado")];
      renderOpenArrivals(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
      expect(transport.read).not.toHaveBeenCalled();
      expect(screen.queryByRole("complementary")).toBeNull();
    },
  );

  it.each(["superadmin"])(
    "exclui o perfil %s de notificações gerenciais",
    (role) => {
      state.role = role;
      renderOpenArrivals(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
      expect(transport.read).not.toHaveBeenCalled();
      expect(screen.queryByRole("complementary")).toBeNull();
    },
  );

  it("limpa estado privado quando muda sessão, unidade ou encerra acesso", () => {
    const open = vi.fn();
    const { rerender } = renderOpenArrivals(
      <AdministrativeArrivalNotice onOpen={open} />,
    );
    state.data = [notice("privado")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(screen.getByRole("article")).toBeTruthy();
    state.credential = "other-manager-session";
    state.data = [notice("outro-backlog")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(screen.queryByRole("complementary")).toBeNull();
    state.data = [notice("outro-novo")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(
      screen.getByRole("article", { name: "Assunto outro-novo" }),
    ).toBeTruthy();
    state.units = ["filial-1"];
    state.data = [notice("filial-backlog")];
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(transport.read.mock.lastCall?.[1]).toEqual({
      credential: "other-manager-session",
      unit: "filial-1",
    });
    state.credential = null;
    rerender(<AdministrativeArrivalNotice onOpen={open} />);
    expect(screen.queryByRole("complementary")).toBeNull();
  });

  it("recupera falha de consulta sem derrubar o pedido e sem publicar estoque como novidade", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    state.readFailure = true;
    renderOpenArrivals(
      <>
        <input aria-label="Pedido aberto" defaultValue="Preservado" />
        <AdministrativeArrivalNotice onOpen={vi.fn()} />
      </>,
    );
    expect(screen.getByRole("textbox")).toBeTruthy();
    expect(
      screen.getByText("Não foi possível consultar os novos avisos."),
    ).toBeTruthy();
    state.readFailure = false;
    state.data = [notice("estoque")];
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(screen.queryByRole("complementary")).toBeNull();
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe(
      "Preservado",
    );
    consoleError.mockRestore();
  });
  it("DEC-339: ocultar e reabrir limpa a falha, sem ciência automática nem estoque como chegada", () => {
    const diagnostic = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      state.readFailure = true;
      const view = renderOpenArrivals(
        <AdministrativeArrivalNotice onOpen={vi.fn()} />,
      );
      expect(
        screen.getByRole("button", { name: "Tentar novamente" }),
      ).toBeTruthy();
      view.rerender(<AdministrativeArrivalNotice onOpen={vi.fn()} hidden />);
      expect(screen.queryByRole("complementary")).toBeNull();
      state.readFailure = false;
      state.data = [notice("backlog")];
      view.rerender(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
      expect(screen.queryByRole("complementary")).toBeNull();
      expect(transport.mutate).not.toHaveBeenCalled();
    } finally {
      diagnostic.mockRestore();
    }
  });
  it("DEC-339: retentar conserva avisos já apresentados e reconcilia somente o snapshot verdadeiro", () => {
    const diagnostic = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const view = renderOpenArrivals(
        <AdministrativeArrivalNotice onOpen={vi.fn()} />,
      );
      state.data = [notice("novo")];
      view.rerender(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
      expect(
        screen.getByRole("article", { name: "Assunto novo" }),
      ).toBeTruthy();
      state.readFailure = true;
      view.rerender(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
      expect(
        screen.getByRole("button", { name: "Tentar novamente" }),
      ).toBeTruthy();
      expect(screen.queryByRole("article")).toBeNull();
      state.readFailure = false;
      fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
      expect(
        screen
          .getByRole("button", { name: "Pendências da operação" })
          .getAttribute("aria-expanded"),
      ).toBe("false");
      fireEvent.click(
        screen.getByRole("button", {
          name: "Pendências da operação",
          hidden: true,
        }),
      );
      expect(
        screen.getByRole("article", { name: "Assunto novo" }),
      ).toBeTruthy();
      expect(transport.mutate).not.toHaveBeenCalled();
      state.data = [];
      view.rerender(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
      expect(screen.queryByRole("article")).toBeNull();
    } finally {
      diagnostic.mockRestore();
    }
  });
});

it.each([false, true])(
  "DEC382 ajuste persistente mostra o que mudou e apenas Ciente, noite=%s",
  async (night) => {
    document.documentElement.classList.toggle("dark", night);
    state.data = [
      {
        ...notice("message:382"),
        kind: "notice",
        source: "message",
        conferenceDifference: true,
        title: "Pedido #000382 ajustado",
        note: "Bolo · quantidade: 2 → 1\nSem vela → Com vela",
      },
    ];
    renderOpenArrivals(<AdministrativeArrivalNotice onOpen={vi.fn()} />);
    expect(
      await screen.findByRole("heading", { name: "Pedido ajustado" }),
    ).toBeTruthy();
    expect(screen.getByText(/Sem vela → Com vela/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ver comunicado" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ciente" }));
    await waitFor(() =>
      expect(transport.mutate).toHaveBeenCalledWith(
        "administration/central:acknowledgeNotification",
        expect.objectContaining({ key: "message:382" }),
      ),
    );
    expect(screen.queryByRole("article")).toBeNull();
  },
);

it.each([false, true])(
  "DEC435 mostra um motivo, acompanhamento factual de cada ocorrência e histórico com retorno, noite=%s",
  async (night) => {
    document.documentElement.classList.toggle("dark", night);
    const first: CentralNotification = {
      ...notice("correction:435:first"),
      source: "correction",
      kind: "task",
      status: "correction_working",
      customerName: "Maria",
      orderNumber: "#000435",
      orderSectorLabel: "Delivery",
      order: { kind: "presencial", pedidoId: "p435" as never },
      correctionReason: "Embalagem danificada",
      correctionItemName: "Pizza",
      responsibleSectorLabel: "Separação/embalo",
      responsibleName: "Ana",
      substituteForName: "Rafael",
    };
    const second = {
      ...first,
      key: "correction:435:second",
      correctionItemName: "Sanduíche",
      responsibleSectorLabel: "Cozinha",
      responsibleName: undefined,
      substituteForName: undefined,
    };
    state.data = [first, second];
    const before = structuredClone(state.data);
    const open = vi.fn();
    render(
      <AdministrativeArrivalProvider>
        <AdministrativeArrivalSlot label="A corrigir" />
        <AdministrativeArrivalNotice onOpen={open} />
      </AdministrativeArrivalProvider>,
    );
    expect(
      screen.getByRole("button", { name: "A corrigir, 1 pedido" }).textContent,
    ).toContain("A corrigir · 1");
    fireEvent.click(
      screen.getByRole("button", { name: "A corrigir, 1 pedido" }),
    );
    expect(
      screen.getAllByRole("button", { name: "Abrir correção" }),
    ).toHaveLength(1);
    expect(screen.queryByText("Separação/embalo")).toBeNull();
    expect(screen.queryByText("Ana")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Opções da pendência #000435" }),
    );
    expect(screen.getByRole("button", { name: "Histórico" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Acompanhamento" }));
    const tracking = screen.getByRole("dialog", { name: "Acompanhamento" });
    expect(
      within(tracking).getAllByRole("region", { name: /Ocorrência/ }),
    ).toHaveLength(2);
    for (const value of [
      "Separação/embalo",
      "Cozinha",
      "Ana",
      "Rafael",
      "Não definido",
      "Pizza",
      "Sanduíche",
    ])
      expect(within(tracking).getByText(value)).toBeTruthy();
    expect(within(tracking).getAllByText("A corrigir")).toHaveLength(2);
    expect(within(tracking).getAllByText("Atualização")).toHaveLength(2);
    expect(
      within(tracking).queryByRole("button", { name: "Ciente" }),
    ).toBeNull();
    fireEvent.click(within(tracking).getByRole("button", { name: /Fechar/ }));
    expect(
      await screen.findByRole("dialog", { name: "A corrigir" }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Opções da pendência #000435" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
    const history = screen.getByRole("dialog", { name: "Histórico do pedido" });
    expect(transport.history).toHaveBeenCalledWith(
      expect.objectContaining({
        credential: state.credential,
        unit: "matriz",
        order: first.order,
      }),
    );
    fireEvent.click(within(history).getByRole("button", { name: /Fechar/ }));
    expect(
      await screen.findByRole("dialog", { name: "A corrigir" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Abrir correção" }));
    expect(open).toHaveBeenCalledExactlyOnceWith(
      first.key,
      "matriz",
      first.order,
    );
    expect(state.data).toEqual(before);
    expect(transport.mutate).not.toHaveBeenCalled();
  },
);
it("DEC435 mantém bloqueios distintos e não conserva dados de uma pendência removida do snapshot", () => {
  const first: CentralNotification = {
    ...notice("correction:435"),
    source: "correction",
    kind: "task",
    customerName: "Cliente privado 435",
    orderNumber: "#000435",
    order: { kind: "presencial", pedidoId: "p435" as never },
    correctionReason: "Teste",
    status: "correction_working",
  };
  const props = {
    triggerLabel: "A corrigir",
    onOpen: vi.fn(),
    onAcknowledge: vi.fn(),
  };
  const view = render(
    <AdministrativeArrivalsPanel
      {...props}
      entries={[
        first,
        {
          ...first,
          key: "waiting:435",
          status: "correction_waiting",
          requiresAuthorization: true,
        },
      ]}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Pendências da operação" }),
  );
  expect(
    screen.getAllByRole("button", { name: "Abrir correção" }),
  ).toHaveLength(2);
  expect(screen.getByText("Aguardando autorização da gerência")).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Opções da pendência #000435" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Acompanhamento" }));
  view.rerender(<AdministrativeArrivalsPanel {...props} entries={[]} />);
  expect(
    screen.getByText("Esta pendência não está mais disponível."),
  ).toBeTruthy();
  expect(screen.queryByText("Cliente privado 435")).toBeNull();
  expect(props.onAcknowledge).not.toHaveBeenCalled();
});

it.each([false, true])(
  "DEC439 resumo identificado mantém correção do setor e autorizações globais, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const scoped = {
      ...notice("correction:table438"),
      source: "correction" as const,
      kind: "task" as const,
      order: { kind: "presencial" as const, pedidoId: "table438" as never },
      orderSectorLabel: "Mesas",
      customerName: "Cliente da mesa",
      mesaNumero: 12,
      mesaArea: "salao",
      correctionReason: "Bebida incorreta",
      status: "correction_working",
    };
    state.data = [
      scoped,
      {
        ...scoped,
        key: "correction:delivery438",
        orderSectorLabel: "Delivery",
        customerName: "Cliente delivery",
        order: { kind: "presencial", pedidoId: "delivery438" as never },
      },
      {
        ...notice("authorization:438"),
        source: "authorization",
        requiresAuthorization: true,
        kind: "request",
        title: "Autorizar alteração",
        financialAuthorization: true,
        canAcknowledge: false,
      },
    ];
    const onOpen = vi.fn();
    render(
      <AdministrativeArrivalProvider>
        <AdministrativeArrivalSlot
          label="A corrigir"
          sector="Mesas"
          presentation="header"
        />
        <AdministrativeArrivalNotice onOpen={onOpen} />
      </AdministrativeArrivalProvider>,
    );
    const summary = screen.getByRole("button", {
      name: "A corrigir · Mesas, 1 pedido",
    });
    expect(summary.textContent).toBe("A corrigir · 1");
    expect(
      screen.getByRole("alert", { name: "Autorizações aguardando decisão" }),
    ).toBeTruthy();
    fireEvent.click(summary);
    expect(
      screen.getByRole("dialog", { name: "A corrigir · Mesas" }),
    ).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Mesa 12" })).toBeTruthy();
    expect(screen.getByText(/Cliente da mesa/)).toBeTruthy();
    expect(screen.queryByText("Cliente delivery")).toBeNull();
    expect(transport.mutate).not.toHaveBeenCalled();
    expect(onOpen).not.toHaveBeenCalled();
  },
);

it("DEC519 nova versão pulsa duas vezes pela orientação canônica, não reabre por render e some ao perder a sessão", () => {
  vi.useFakeTimers();
  try {
    const open = vi.fn();
    const tree = () => (
      <AdministrativeArrivalProvider>
        <AdministrativeArrivalNotice onOpen={open} />
      </AdministrativeArrivalProvider>
    );
    const view = render(tree());
    expect(screen.queryByRole("complementary")).toBeNull();
    const row: CentralNotification = {
      ...notice("correction:519"),
      source: "correction",
      kind: "task",
      order: { kind: "presencial", pedidoId: "p519" as never },
      customerName: "Cliente privado 519",
      correctionReason: "Preparo",
      status: "correction_working",
    };
    state.data = [row];
    view.rerender(tree());
    expect(
      screen
        .getByRole("button", { name: "A corrigir, 1 pedido" })
        .getAttribute("data-order-search-arrival"),
    ).toBe("true");
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => vi.advanceTimersByTime(1800));
    expect(
      screen
        .getByRole("button", { name: "A corrigir, 1 pedido" })
        .hasAttribute("data-order-search-arrival"),
    ).toBe(false);
    view.rerender(tree());
    expect(
      screen
        .getByRole("button", { name: "A corrigir, 1 pedido" })
        .hasAttribute("data-order-search-arrival"),
    ).toBe(false);
    state.data = [{ ...row, fingerprint: "next" }];
    view.rerender(tree());
    expect(
      screen
        .getByRole("button", { name: "A corrigir, 1 pedido" })
        .getAttribute("data-order-search-arrival"),
    ).toBe("true");
    fireEvent.click(
      screen.getByRole("button", { name: "A corrigir, 1 pedido" }),
    );
    expect(screen.getByText("Cliente privado 519")).toBeTruthy();
    state.credential = null;
    view.rerender(tree());
    expect(screen.queryByText("Cliente privado 519")).toBeNull();
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(open).not.toHaveBeenCalled();
    expect(transport.mutate).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});
it("DEC519 abre correções no escopo do editor ativo, inclusive com a lista administrativa recolhida, sem perder o rascunho", () => {
  state.data = [
    {
      ...notice("correction:519:portal"),
      source: "correction",
      kind: "task",
      order: { kind: "presencial", pedidoId: "p519portal" as never },
      customerName: "Cliente 519 portal",
      correctionReason: "Preparo",
      status: "correction_working",
    },
  ];
  function Work() {
    const [editor, setEditor] = useState(false);
    return (
      <AdministrativeArrivalProvider>
        <OperationalViewport
          notice={
            <AdministrativeArrivalNotice hidden={editor} onOpen={vi.fn()} />
          }
        >
          <button onClick={() => setEditor(true)}>Editar atendimento</button>
          {editor && (
            <OperationalPageOverlay
              title="Editar atendimento"
              onClose={() => setEditor(false)}
            >
              <input
                aria-label="Observação preservada"
                defaultValue="Sem cebola"
              />
            </OperationalPageOverlay>
          )}
        </OperationalViewport>
      </AdministrativeArrivalProvider>
    );
  }
  render(<Work />);
  fireEvent.click(screen.getByRole("button", { name: "Editar atendimento" }));
  const editor = screen.getByRole("dialog", { name: "Editar atendimento" });
  fireEvent.click(
    within(editor).getByRole("button", { name: "A corrigir, 1 pedido" }),
  );
  const corrections = screen.getByRole("dialog", { name: "A corrigir" });
  expect(editor.contains(corrections)).toBe(true);
  expect(within(corrections).getByText("Cliente 519 portal")).toBeTruthy();
  fireEvent.click(within(corrections).getByRole("button", { name: /Fechar/ }));
  expect(screen.getByRole("dialog", { name: "Editar atendimento" })).toBe(
    editor,
  );
  expect(
    (
      within(editor).getByRole("textbox", {
        name: "Observação preservada",
      }) as HTMLInputElement
    ).value,
  ).toBe("Sem cebola");
  expect(transport.mutate).not.toHaveBeenCalled();
});
