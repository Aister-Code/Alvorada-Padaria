// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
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
import { PaperPreparationChecklist } from "./PaperPreparationChecklist";
import { ReadyDeliveryScope } from "../catalog-reception/DeliveryPendencies";
const state = vi.hoisted(() => ({
  data: null as Record<string, unknown> | null,
  write: vi.fn(),
  show: vi.fn(),
  complete: vi.fn(),
  error: vi.fn(),
  read: vi.fn(),
  compact: false,
  preparing: false,
  available: null as null | { configured: boolean; version: number; people: { id: string; name: string }[] },
}));
vi.mock("../catalog/_components/OrderSummaryCard", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../catalog/_components/OrderSummaryCard")>()),
  useOrderCardControls: () => state.preparing ? {
    preparingDeliverySummary: true, preparingSummary: true, detailsOpen: true,
  } : state.compact ? {
    readySummary: true, preparingSummary: true, preparationProgressHost: null, preparationAssignmentHost: null,
  } : null,
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    state.read(getFunctionName(ref), args);
    return args === "skip"
      ? undefined
      : getFunctionName(ref) === "operations/paperPreparation:detail"
        ? state.data
        : getFunctionName(ref) === "operations/courierPeriods:available" ? state.available : null;
  },
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      state.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => "a".repeat(64),
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({ show: state.show, node: null }),
}));
vi.mock("./PreparationCompletionFeedback", () => ({
  usePreparationCompletionFeedback: () => ({
    node: null,
    begin: () => ({ success: state.complete, error: state.error }),
  }),
}));
vi.mock("./CashChangeHandoff", () => ({ CashChangeHandoff: () => null }));
vi.mock("./CourierAssignment", () => ({ CourierAssignment: () => null }));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    open,
    title,
    children,
    footer,
  }: {
    open: boolean;
    title: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
  }) =>
    open ? (
      <section role="dialog" aria-label={title}>
        {children}
        {footer}
      </section>
    ) : null,
}));
const props = {
  credential: "credential",
  unit: "matriz",
  order: { kind: "presencial" as const, pedidoId: "order" as Id<"pedidos"> },
};
it("DEC641 mostra o bloqueio sob demanda e usa o envio canônico quando o preparo está liberado", async () => {
  state.preparing = true;
  state.data = { ...data(), complete: true, preparingCorrectionBlocked: true };
  const view = <PaperPreparationChecklist {...props} phase="preparing" presentation="action" />;
  const mounted = render(view);
  const send = () => screen.getByRole("button", { name: "Enviar para Prontos" });
  expect(send()).toHaveAttribute("aria-disabled", "true");
  expect(screen.queryByRole("alert")).toBeNull();
  fireEvent.click(send());
  expect(screen.getByRole("alert")).toHaveTextContent("Resolva a pendência antes de enviar.");
  expect(state.write).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "OK" }));
  state.data = { ...state.data, preparingCorrectionBlocked: false };
  mounted.rerender(<PaperPreparationChecklist {...props} phase="preparing" presentation="action" />);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(send()).not.toHaveAttribute("aria-disabled");
  fireEvent.click(send());
  await waitFor(() => expect(state.write).toHaveBeenCalledExactlyOnceWith("operations/paperPreparation:change",
    expect.objectContaining({ action: "send" })));
});
it("DEC639 explica a tentativa bloqueada e libera em uma única operação após as marcações", async () => {
  state.data = { ...data(), phase: "handoff", receiver: { mine: true }, received: true,
    correctionBlocked: true, finalConfirmed: false };
  const view = () => <ReadyDeliveryScope.Provider value><PaperPreparationChecklist {...props} phase="handoff" presentation="action" /></ReadyDeliveryScope.Provider>;
  const mounted = render(view());
  const release = () => screen.getByRole("button", { name: "Liberar para entrega" });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(release()).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(release());
  expect(screen.getByRole("alert")).toHaveTextContent("Corrija o item para liberar.");
  expect(state.write).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Confirmar conferência final" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "OK" }));
  state.data = { ...state.data, correctionBlocked: false, received: false };
  mounted.rerender(view());
  expect(screen.queryByRole("alert")).toBeNull();
  expect(release()).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(release());
  expect(screen.getByRole("alert")).toHaveTextContent("Confira os itens para liberar.");
  expect(state.write).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Confirmar conferência final" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "OK" }));
  state.data = { ...state.data, received: true };
  mounted.rerender(view());
  await waitFor(() => expect(release()).toBeEnabled());
  expect(release()).not.toHaveAttribute("aria-disabled");
  expect(screen.queryByRole("alert")).toBeNull();
  fireEvent.click(release());
  await waitFor(() => expect(state.write).toHaveBeenCalledWith("operations/paperPreparation:change",
    expect.objectContaining({ action: "release", readyDeliveryReview: true, readyDeliveryDirect: true })));
  expect(state.write).toHaveBeenCalledTimes(1);
});
it("DEC691 leva o entregador pré-selecionado ao mesmo comando de liberação", async () => {
  state.data = { ...data(), phase: "handoff", receiver: { mine: true }, received: true,
    courier: null, canAssignCourier: true, correctionBlocked: false };
  state.available = { configured: true, version: 3, people: [{ id: "one", name: "Entregador 01" }] };
  try {
    render(<ReadyDeliveryScope.Provider value><PaperPreparationChecklist {...props} phase="handoff" presentation="action" /></ReadyDeliveryScope.Provider>);
    const release = screen.getByRole("button", { name: "Liberar para entrega" });
    expect(release).not.toHaveAttribute("aria-disabled");
    fireEvent.click(release);
    await waitFor(() => expect(state.write).toHaveBeenCalledExactlyOnceWith("operations/paperPreparation:change",
      expect.objectContaining({ action: "release", expectedPeriodCourier: { id: "one", version: 3 } })));
  } finally {
    state.available = null;
  }
});
it.each([false, true])("DEC639 permite desmarcar antes de liberar com correção pendente igual a %s", async (correctionBlocked) => {
  state.compact = true;
  const checklist = data();
  state.data = { ...checklist, phase: "handoff", receiver: { mine: true }, received: true,
    correctionBlocked, finalConfirmed: !correctionBlocked,
    items: [{ ...checklist.items[0], prepared: true, handoffChecked: true }] };
  render(<ReadyDeliveryScope.Provider value><PaperPreparationChecklist {...props} phase="handoff" /></ReadyDeliveryScope.Provider>);
  const item = screen.getByRole("checkbox", { name: "Conferir recebimento de Pizza G" });
  expect(item).toHaveAttribute("aria-checked", "true");
  expect(item).toBeEnabled();
  fireEvent.click(item);
  await waitFor(() => expect(state.write).toHaveBeenCalledWith("operations/paperPreparation:change",
    expect.objectContaining({ action: "receive", key: "food", checked: false, readyDeliveryReview: true })));
});
it("DEC690 mostra a orientação ao tentar marcar o item antes da correção", () => {
  state.compact = true;
  const checklist = data();
  state.data = { ...checklist, phase: "handoff", receiver: { mine: true }, received: false,
    correctionBlocked: true, items: [{ ...checklist.items[0], prepared: true, handoffChecked: false }] };
  render(<ReadyDeliveryScope.Provider value><PaperPreparationChecklist {...props} phase="handoff" /></ReadyDeliveryScope.Provider>);
  const item = screen.getByRole("checkbox", { name: "Conferir recebimento de Pizza G" });
  expect(item).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(item);
  expect(screen.getByRole("alert")).toHaveTextContent("Resolva a correção antes de conferir o item.");
  expect(item).toHaveAttribute("aria-checked", "false");
  expect(state.write).not.toHaveBeenCalled();
});
const data = () => ({
  version: 2,
  signature: "signature",
  phase: "preparing",
  destination: "delivery",
  canPrepare: true,
  canReceive: true,
  delegated: false,
  receiver: null,
  receiverEligible: true,
  complete: false,
  received: false,
  canAssignCourier: false,
  courier: "Entregador",
  courierVersion: 1,
  items: [
    {
      key: "food",
      name: "Pizza G",
      quantity: 2,
      details: [],
      sector: "cozinha",
      prepared: false,
      checked: false,
      handoffChecked: false,
      station: "pizzas",
      producer: null,
      producerOptions: [{ id: "producer", code: "004", name: "Operador 02" }],
      note: null,
      recipe: {
        note: "Bem assada",
        sections: [
          {
            label: "1ª metade · Tradicional",
            removals: ["Sem cebola"],
            additions: [] as string[],
          },
          {
            label: "2ª metade · Moda Alvorada",
            removals: ["Sem orégano"],
            additions: [] as string[],
          },
        ],
      },
    },
    {
      key: "drink",
      name: "Bebida",
      quantity: 1,
      details: [],
      sector: "atendimento",
      prepared: false,
      checked: false,
      handoffChecked: false,
      station: "separacao",
      producer: null,
      producerOptions: [],
      recipe: null,
    },
  ],
});
beforeEach(() => {
  vi.clearAllMocks();
  state.compact = false;
  state.preparing = false;
  state.data = data();
  state.write.mockResolvedValue({ version: 3 });
  Object.defineProperty(navigator, "onLine", {
    configurable: true,
    value: true,
  });
});
afterEach(cleanup);
it("DEC-ERP-722 usa o item neutro e mantém a conclusão do preparo na ação principal da Jornada", async () => {
  const current = data();
  current.items[0].checked = true;
  state.preparing = true;
  state.data = { ...current, complete: true };
  const mounted = render(<div aria-label="Ação principal da Jornada" />);
  const host = screen.getByLabelText("Ação principal da Jornada");
  mounted.rerender(<>
    <div aria-label="Ação principal da Jornada" />
    <PaperPreparationChecklist {...props} phase="preparing" journeyActionHost={host} />
  </>);
  const pizza = screen.getByRole("checkbox", { name: "Conferir pronto Pizza G" });
  const row = pizza.closest("[data-ready-conference-item]");
  expect(pizza).toHaveAttribute("aria-checked", "true");
  expect(row).toHaveClass("bg-card", "border");
  expect(row).not.toHaveClass("bg-[#fff1e9]");
  expect(screen.getByText("Detalhes do item")).toBeVisible();
  fireEvent.click(within(host).getByRole("button", { name: "Concluir preparo" }));
  await waitFor(() => expect(state.write).toHaveBeenCalledExactlyOnceWith(
    "operations/paperPreparation:change", expect.objectContaining({ action: "send" }),
  ));
});
describe("DEC531 — checklist canônico compartilhado", () => {
  it("DEC626 consulta o troco sem enviar o parâmetro exclusivo da conferência de Prontos", () => {
    state.compact = true;
    state.data = { ...data(), phase: "handoff", complete: true };
    render(<PaperPreparationChecklist {...props} presentation="items" />);
    expect(state.read).toHaveBeenCalledWith("operations/paperPreparation:detail", {
      ...props, readyHandoff: true,
    });
    const cashCalls = state.read.mock.calls.filter(([name, args]) =>
      name === "operations/cashHandoff:detail" && args !== "skip");
    expect(cashCalls.length).toBeGreaterThan(0);
    for (const [, args] of cashCalls) expect(args).toEqual(props);
    expect(state.write).not.toHaveBeenCalled();
  });
  it("DEC626 sem conferente permite conferir pelo item e não assume nada ao abrir", async () => {
    state.compact = true;
    state.data = { ...data(), phase: "handoff", complete: true };
    state.write.mockImplementation(async () => {
      state.data = { ...state.data, receiver: { mine: true, id: "001", name: "Ruth" } };
      return { version: 3 };
    });
    render(<PaperPreparationChecklist {...props} presentation="items" />);
    expect(state.write).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Receber para conferir" })).toBeNull();
    const item = screen.getByRole("checkbox", { name: "Conferir recebimento de Pizza G" });
    expect(item).toBeEnabled();
    fireEvent.click(item);
    fireEvent.click(item);
    await waitFor(() => expect(state.write).toHaveBeenCalledTimes(1));
    expect(state.write).toHaveBeenCalledWith("operations/paperPreparation:change", expect.objectContaining({
      action: "receive", key: "food", checked: true, readyHandoff: true,
      expectedVersion: 2, signature: "signature",
    }));
  });
  it("DEC626 não toma a conferência de outro responsável pelo checkbox", () => {
    state.compact = true;
    state.data = { ...data(), phase: "handoff", receiver: { mine: false, id: "002", name: "Outro responsável" } };
    render(<PaperPreparationChecklist {...props} presentation="items" />);
    const item = screen.getByRole("checkbox", { name: "Conferir recebimento de Pizza G" });
    expect(item).toBeDisabled();
    fireEvent.click(item);
    expect(state.write).not.toHaveBeenCalled();
  });
  it("DEC626 gerente só assume outro responsável após confirmação explícita", async () => {
    state.compact = true;
    state.data = { ...data(), phase: "handoff", canTakeOver: true,
      receiver: { mine: false, id: "002", name: "Outro responsável" } };
    render(<PaperPreparationChecklist {...props} presentation="items" />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Conferir recebimento de Pizza G" }));
    expect(state.write).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Receber para conferir" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Receber para conferir" }));
    await waitFor(() => expect(state.write).toHaveBeenCalledWith("operations/paperPreparation:change",
      expect.objectContaining({ action: "claim", readyHandoff: true })));
  });
  it("DEC539 confere pelas personalizações, preservando metades, adicionais, observação e preparador separado", async () => {
    const current = data();
    current.items[0].recipe!.sections[0].additions = ["Queijo"];
    state.data = current;
    const original = JSON.stringify(current);
    render(<PaperPreparationChecklist {...props} />);
    const checkbox = screen.getByRole("checkbox", {
      name: "Conferir pronto Pizza G",
    });
    const details = checkbox.querySelector("[data-conference-item-recipe]")!;
    expect(details.textContent).toMatch(
      /1ª metade.*Retiradas:.*Sem cebola.*Adicionais:.*Queijo.*2ª metade.*Sem orégano.*Observação:.*Bem assada/s,
    );
    const producer = screen.getByRole("button", {
      name: "Alterar preparador de Pizza G",
    });
    expect(checkbox.contains(producer)).toBe(false);
    fireEvent.click(screen.getByText("Queijo"));
    await waitFor(() =>
      expect(state.write).toHaveBeenCalledWith(
        "operations/paperPreparation:change",
        expect.objectContaining({
          action: "check",
          key: "food",
          checked: true,
        }),
      ),
    );
    expect(JSON.stringify(current)).toBe(original);
  });
  it("DEC538 nome e quantidade conferem o item, mantendo preparador e delegação independentes", async () => {
    const current = render(<PaperPreparationChecklist {...props} />);
    expect(screen.getByText("0 de 2 conferidos")).toBeVisible();
    expect(
      screen.queryByText("Confirme os itens prontos e a separação."),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Alterar preparador de Pizza G" }),
    );
    expect(state.write).not.toHaveBeenCalled();
    fireEvent.click(
      screen
        .getByRole("checkbox", { name: "Conferir pronto Pizza G" })
        .querySelector("strong")!,
    );
    await waitFor(() =>
      expect(state.write).toHaveBeenCalledWith(
        "operations/paperPreparation:change",
        expect.objectContaining({
          action: "check",
          key: "food",
          checked: true,
          order: props.order,
        }),
      ),
    );
    state.data = {
      ...data(),
      delegated: true,
      complete: true,
      items: data().items.map((i) => ({ ...i, checked: i.key === "food" })),
    };
    current.rerender(<PaperPreparationChecklist {...props} />);
    expect(screen.getByText("1 de 1 conferido")).toBeVisible();
    expect(
      screen.getByRole("checkbox", { name: "Conferir pronto Bebida" }),
    ).toBeDisabled();
    expect(
      screen.getByText("Preparo conferido. Separação atribuída ao entregador."),
    ).toBeVisible();
    expect(screen.getByText("Bem assada")).toBeVisible();
    expect(state.write).toHaveBeenCalledTimes(1);
  });
  it("DEC533 prioriza pendência sem apagar recebedor, entregador ou quadrados conferidos", () => {
    const handoff = {
      ...data(),
      phase: "handoff",
      complete: true,
      received: true,
      receiver: { mine: true, name: "Ruth", code: "001" },
      canResolveDeliveryIssue: true,
      items: data().items.map((i) => ({ ...i, handoffChecked: true })),
    };
    state.data = { ...handoff, deliveryIssue: "Maquineta sem conexão" };
    const current = render(<PaperPreparationChecklist {...props} />);
    expect(
      screen.getByRole("button", { name: "Resolver pendência" }),
    ).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: "Liberar para entrega" }),
    ).toBeNull();
    expect(
      screen.getByRole("checkbox", { name: "Conferir recebimento de Pizza G" }),
    ).toHaveAttribute("aria-checked", "true");
    state.data = { ...handoff, deliveryIssue: null };
    current.rerender(<PaperPreparationChecklist {...props} />);
    expect(
      screen.queryByRole("button", { name: "Resolver pendência" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Liberar para entrega" }),
    ).toBeEnabled();
    expect(state.write).not.toHaveBeenCalled();
  });
  it("mantém quadradinhos, numerais das metades e personalizações sem repetir rótulos", () => {
    render(<PaperPreparationChecklist {...props} />);
    expect(screen.getAllByRole("checkbox")).toHaveLength(3);
    expect(screen.getByText("1ª metade", { exact: true })).toHaveAttribute(
      "data-order-item-half",
    );
    expect(screen.getAllByText("Retiradas:")).toHaveLength(2);
    expect(
      screen.queryByRole("button", { name: "Iniciar preparo" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Enviar para Prontos" }),
    ).toHaveAttribute("aria-disabled", "true");
  });
  it("escolhe preparador registrado por item e salva o ID factual", async () => {
    render(<PaperPreparationChecklist {...props} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Alterar preparador de Pizza G" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "004 | Operador 02" }));
    await waitFor(() =>
      expect(state.write).toHaveBeenCalledWith(
        "operations/paperPreparation:change",
        expect.objectContaining({
          action: "producer",
          key: "food",
          producerId: "producer",
          expectedVersion: 2,
          signature: "signature",
        }),
      ),
    );
  });
  it("registra a delegação sem marcar o preparo ou recebimento", async () => {
    render(<PaperPreparationChecklist {...props} />);
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Deixar itens sem preparo para o entregador separar",
      }),
    );
    await waitFor(() =>
      expect(state.write).toHaveBeenCalledWith(
        "operations/paperPreparation:change",
        expect.objectContaining({ action: "delegate", checked: true }),
      ),
    );
    expect(state.write).toHaveBeenCalledTimes(1);
  });
  it("bloqueia recebimento antes de assumir e não libera se restar item", () => {
    state.data = { ...data(), phase: "handoff", complete: true };
    render(<PaperPreparationChecklist {...props} />);
    expect(
      screen.getByRole("button", { name: "Receber para conferir" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("checkbox", { name: "Conferir recebimento de Pizza G" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Liberar para entrega" }),
    ).toHaveAttribute("aria-disabled", "true");
  });
  it("envia uma única vez e preserva o retorno de conclusão da fila", async () => {
    state.data = { ...data(), complete: true };
    let resolve!: (v: unknown) => void;
    state.write.mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    render(<PaperPreparationChecklist {...props} presentation="action" />);
    const button = screen.getByRole("button", {
      name: "Enviar para Prontos",
    });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(state.write).toHaveBeenCalledTimes(1);
    resolve({
      version: 3,
      completion: { orderKey: "pdv:order", protocol: "531001", ready: true },
    });
    await waitFor(() =>
      expect(state.complete).toHaveBeenCalledWith(
        "complete",
        expect.objectContaining({ ready: true }),
      ),
    );
  });
  it("mensagens de conflito preservam a seleção local e pedem revisão", async () => {
    state.write.mockRejectedValue(
      new ConvexError("preparation_review_required"),
    );
    render(<PaperPreparationChecklist {...props} />);
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Conferir pronto Pizza G" }),
    );
    await waitFor(() =>
      expect(state.show).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: "error",
          message: "Pedido atualizado. Revise os itens e tente novamente.",
        }),
      ),
    );
  });
  it("mantém a apresentação anterior em pedidos sem o novo envio", () => {
    state.data = null;
    render(
      <PaperPreparationChecklist {...props} fallback={<p>Lista original</p>} />,
    );
    expect(screen.getByText("Lista original")).toBeVisible();
  });
  it("não transmite gravações sem conexão", () => {
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: false,
    });
    render(<PaperPreparationChecklist {...props} />);
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Conferir pronto Pizza G" }),
    );
    expect(state.write).not.toHaveBeenCalled();
    expect(state.show).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Sem conexão. Tente novamente." }),
    );
  });
});
