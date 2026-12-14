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
import type { CentralEntry } from "@/convex/administration/contracts";
import type { Id } from "@/convex/_generated/dataModel";
import { AdministrativeMessageDetail } from "./AdministrativeMessageDetail";

const state = vi.hoisted(() => ({
  respond: vi.fn(),
  review: vi.fn(),
  history: [] as unknown[],
}));
vi.mock("@/pages/operations/OrderAuthorizationReview", () => ({
  OrderAuthorizationReview: (props: {
    onBusyChange?: (busy: boolean) => void;
  }) => {
    state.review(props);
    return (
      <button onClick={() => props.onBusyChange?.(true)}>
        Decisão comercial existente
      </button>
    );
  },
}));
vi.mock("convex/react", () => ({
  useQuery: () => state.history,
  useMutation: (ref: Parameters<typeof getFunctionName>[0]) => {
    if (getFunctionName(ref) !== "administration/central:respond")
      return vi.fn();
    return state.respond;
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
const entry: CentralEntry = {
  key: "fulfillment:conference341",
  fingerprint: "1:pending:false",
  source: "fulfillment",
  kind: "task",
  area: "pedidos",
  title: "Conferência · #000002",
  note: "Separação e conferência a assumir",
  date: "2026-10-12T14:30:00.000Z",
  sender: "Ruth",
  senderId: "ruth",
  forwardedAt: "2026-10-12T14:00:00.000Z",
  recipient: true,
  sent: true,
  closed: false,
  priority: 1,
  version: 1,
  conferenceId: "conference341",
  order: { kind: "presencial", pedidoId: "pedido341" as Id<"pedidos"> },
  conferenceLabel: "Entrega",
  status: "open",
  acknowledged: false,
  assumed: false,
  response: "",
  archived: false,
  recipients: [],
};
const props = {
  credential: "approved",
  unit: "matriz",
  manager: true,
  onClose: vi.fn(),
  onBusyChange: vi.fn(),
  onOpenSource: vi.fn(),
};
beforeEach(() => {
  vi.clearAllMocks();
  state.respond.mockReset().mockResolvedValue(undefined);
  state.history = [];
});

it("DEC422 Analisar usa o controle comercial vinculado, propaga processamento e não chama aprovação administrativa", () => {
  render(
    <AdministrativeMessageDetail
      {...props}
      entry={{
        ...entry,
        source: "authorization",
        kind: "request",
        changeId: "change422",
        requiresAuthorization: true,
      }}
    />,
  );
  expect(state.review).toHaveBeenCalledWith(
    expect.objectContaining({
      credential: props.credential,
      unit: "matriz",
      order: entry.order,
      changeId: "change422",
    }),
  );
  expect(screen.queryByRole("button", { name: "Aprovar" })).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Decisão comercial existente" }),
  );
  expect(props.onBusyChange).toHaveBeenCalledWith(true);
  expect(state.respond).not.toHaveBeenCalled();
});

describe("DEC350: cancelamento não é resolvido pelas ações administrativas", () => {
  const cancellation: CentralEntry = {
    ...entry,
    key: "cancellation:cancel350",
    source: "cancellation",
    changeId: "cancel350",
    pendingDecision: true,
    kind: "request",
    title: "Cancelamento · #000002",
    status: "pending",
  };
  it("DEC351 solicitante abre sua resposta sem ações de aprovação", () => {
    render(
      <AdministrativeMessageDetail
        {...props}
        manager={false}
        entry={{
          ...cancellation,
          cancellationReply: true,
          sent: true,
          kind: "result",
          pendingDecision: false,
          status: "approved",
        }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ver solicitação" }));
    expect(props.onOpenSource).toHaveBeenCalledWith(
      "cancellation-mine",
      undefined,
      "cancel350",
    );
    expect(state.respond).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Aprovar" })).toBeNull();
  });
  it.each([false, true])(
    "encaminha o ID original à análise sem assumir/dar ciência (noite=%s)",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      render(<AdministrativeMessageDetail {...props} entry={cancellation} />);
      expect(screen.queryByRole("button", { name: "Aprovar" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Recusar" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Ciente" })).toBeNull();
      expect(screen.queryByRole("button", { name: /Assumir/ })).toBeNull();
      expect(screen.queryByRole("textbox", { name: /Motivo/ })).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: "Analisar cancelamento" }),
      );
      expect(props.onOpenSource).toHaveBeenCalledExactlyOnceWith(
        "cancellations",
        undefined,
        "cancel350",
      );
      expect(props.onClose).toHaveBeenCalledOnce();
      expect(state.respond).not.toHaveBeenCalled();
    },
  );

  it.each([true, false])(
    "não arquiva cancelamento mesmo com flags genéricas antigas (closed=%s)",
    (closed) => {
      render(
        <AdministrativeMessageDetail
          {...props}
          entry={{
            ...cancellation,
            closed,
            acknowledged: true,
            assumed: true,
            kind: "notice",
          }}
        />,
      );
      expect(screen.queryByRole("button", { name: "Arquivar" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Ciente" })).toBeNull();
      expect(
        screen.queryByText("Ciência registrada · Responsabilidade assumida"),
      ).toBeNull();
      expect(screen.queryByText("Mais ações")).toBeNull();
      expect(state.respond).not.toHaveBeenCalled();
    },
  );

  it.each([
    { manager: false, unit: "matriz", changeId: "cancel350" },
    { manager: true, unit: "filial-1", changeId: "cancel350" },
    { manager: true, unit: "matriz", changeId: undefined },
    { manager: true, unit: "matriz", changeId: "divergente" },
  ])(
    "alvo inválido ou acesso não autorizado permanece sem ação (%o)",
    ({ manager, unit, changeId }) => {
      render(
        <AdministrativeMessageDetail
          {...props}
          manager={manager}
          unit={unit}
          entry={{ ...cancellation, changeId, sent: false }}
        />,
      );
      const action = screen.getByRole("button", {
        name: "Analisar cancelamento",
      });
      expect(action.hasAttribute("disabled")).toBe(true);
      fireEvent.click(action);
      expect(props.onOpenSource).not.toHaveBeenCalled();
      expect(props.onClose).not.toHaveBeenCalled();
      expect(state.respond).not.toHaveBeenCalled();
    },
  );
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});
describe("DEC-341 — tarefa de conferência enxuta e contextual", () => {
  it.each([false, true])(
    "hierarquia do setor, autoria e atribuição sem repetir Tarefa, noite=%s",
    (dark) => {
      document.documentElement.classList.toggle("dark", dark);
      render(<AdministrativeMessageDetail {...props} entry={entry} />);
      expect(
        screen.getByRole("dialog", { name: "Pedido #000002 para conferir" }),
      ).toBeTruthy();
      expect(screen.getByText("Entrega")).toBeTruthy();
      expect(screen.getByText("A conferir")).toBeTruthy();
      expect(screen.getByText(/Encaminhado por Ruth/)).toBeTruthy();
      expect(
        screen.getByText(/Encaminhado por Ruth/).querySelector("time")
          ?.dateTime,
      ).toBe(entry.forwardedAt);
      expect(screen.getByText(entry.note).className).toContain(
        "text-[#9c452d]",
      );
      expect(screen.queryByText("Pedidos e atendimento · Tarefa")).toBeNull();
      expect(screen.queryByText("A responder")).toBeNull();
      expect(screen.queryByRole("textbox", { name: /Motivo/ })).toBeNull();
      expect(screen.queryByText("Mais ações")).toBeNull();
      expect(state.respond).not.toHaveBeenCalled();
    },
  );
  it("DEC371 abre o pedido exato sem assumir ou escrever", () => {
    render(<AdministrativeMessageDetail {...props} entry={entry} />);
    expect(
      screen.queryByRole("button", { name: "Assumir e abrir" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Abrir pedido" }));
    expect(props.onOpenSource).toHaveBeenCalledWith("fulfillment", entry.order);
    expect(state.respond).not.toHaveBeenCalled();
  });
  it("DEC371 abrir aviso não fabrica responsabilidade", () => {
    render(<AdministrativeMessageDetail {...props} entry={entry} />);
    expect(screen.getByText("A conferir")).toBeTruthy();
    expect(state.respond).not.toHaveBeenCalled();
    expect(props.onOpenSource).not.toHaveBeenCalled();
  });
  it("Ver conferência somente navega ao pedido exato sem mutação", () => {
    render(<AdministrativeMessageDetail {...props} entry={entry} />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir pedido" }));
    expect(props.onOpenSource).toHaveBeenCalledWith("fulfillment", entry.order);
    expect(state.respond).not.toHaveBeenCalled();
  });
  it("alvo indisponível não assume nem abre uma fila genérica como se fosse o pedido", () => {
    render(
      <AdministrativeMessageDetail
        {...props}
        entry={{ ...entry, order: undefined }}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Assumir e abrir" }),
    ).toBeNull();
    const view = screen.getByRole("button", { name: "Abrir pedido" });

    expect(view.hasAttribute("disabled")).toBe(true);

    fireEvent.click(view);
    expect(state.respond).not.toHaveBeenCalled();
    expect(props.onOpenSource).not.toHaveBeenCalled();
  });
  it("DEC386 informar problema abre o pedido canônico sem registrar impedimento incompleto", () => {
    render(<AdministrativeMessageDetail {...props} entry={entry} />);
    fireEvent.click(screen.getByRole("button", { name: "Informar problema" }));
    expect(props.onOpenSource).toHaveBeenCalledWith("fulfillment", entry.order);
    expect(props.onClose).toHaveBeenCalledOnce();
    expect(state.respond).not.toHaveBeenCalled();
  });
  it("DEC386 sem pedido identificado não permite encaminhar um problema", () => {
    render(
      <AdministrativeMessageDetail
        {...props}
        entry={{ ...entry, order: undefined }}
      />,
    );
    const button = screen.getByRole("button", { name: "Informar problema" });
    expect(button.hasAttribute("disabled")).toBe(true);
    fireEvent.click(button);
    expect(props.onOpenSource).not.toHaveBeenCalled();
    expect(state.respond).not.toHaveBeenCalled();
  });
  it("responsável só aparece definido após a atribuição e Mais ações só contém ação útil", () => {
    const view = render(
      <AdministrativeMessageDetail
        {...props}
        entry={{
          ...entry,
          status: "analysis",
          assumed: true,
          note: "Responsável definido: Ruth",
        }}
      />,
    );
    expect(screen.getByText("Responsável definido")).toBeTruthy();
    expect(screen.getByText("Responsável: Ruth")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Assumir e abrir" }),
    ).toBeNull();
    expect(screen.queryByText("Mais ações")).toBeNull();
    view.rerender(
      <AdministrativeMessageDetail
        {...props}
        entry={{ ...entry, status: "resolved", assumed: true, closed: true }}
      />,
    );
    expect(screen.getByText("Liberada")).toBeTruthy();
    expect(screen.getByText("Mais ações")).toBeTruthy();
    fireEvent.click(screen.getByText("Mais ações"));
    expect(screen.getByRole("button", { name: "Arquivar" })).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Assumir e abrir" }),
    ).toBeNull();
  });
});

it("DEC382 divergência tem somente ciência e não permite editar ou pedir esclarecimento", async () => {
  render(
    <AdministrativeMessageDetail
      {...props}
      entry={{
        ...entry,
        source: "message",
        kind: "notice",
        conferenceDifference: true,
        title: "Pedido #000382 ajustado",
        note: "Bolo · 2 → 1",
        messageId: "382",
      }}
    />,
  );
  expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Pedir esclarecimento" }),
  ).toBeNull();
  expect(screen.queryByRole("textbox")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Ciente" }));
  await waitFor(() =>
    expect(state.respond).toHaveBeenCalledWith(
      expect.objectContaining({ action: "acknowledge" }),
    ),
  );
});
