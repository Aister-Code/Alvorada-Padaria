// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { getFunctionName } from "convex/server";
import type { BagInput } from "@/convex/catalog/bagContracts";
import type { Id } from "@/convex/_generated/dataModel";
import { OrderItemExchange } from "./OrderItemExchange";
import { OrderCorrectionRequest } from "./OrderCorrectionRequest";
import { CorrectionTaskCard } from "./OrderCorrectionTasks";
import { OperationalHistorySearch } from "./OperationalHistorySearch";
import type { CorrectionTaskRow } from "./correctionTaskReferences";
const transport = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
  notice: vi.fn(),
  counter: 0,
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
}));
vi.mock("../clientes/clientRequests", () => ({
  clientRequestId: () => String(++transport.counter).padStart(64, "a"),
  useClientRequests: () => ({ mutation: transport.write }),
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({
    node: null,
    show: transport.notice,
    clear: vi.fn(),
  }),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    open,
    title,
    children,
    footer,
  }: {
    open: boolean;
    title: string;
    children: ReactNode;
    footer: ReactNode;
  }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        <h2>{title}</h2>
        {children}
        {footer}
      </div>
    ) : null,
}));
vi.mock("../catalog/_components/OperationalCatalogLayer", () => ({
  OperationalCatalogLayer: ({
    children,
  }: {
    children: (help: ReactNode) => ReactNode;
  }) => children(null),
}));
vi.mock("../catalog/_components/OperationalProductPicker", () => ({
  OperationalProductPicker: ({
    onInclude,
  }: {
    onInclude: (input: BagInput[]) => Promise<void>;
  }) => (
    <button
      onClick={() =>
        void onInclude([
          {
            itemKey: "new",
            productKey: "fanta",
            quantity: 1,
            optionKey: null,
            legacySizeIndex: null,
            complements: [],
            upgradeKey: null,
            note: "",
            expectedUnitCents: 600,
            pizza: null,
          },
        ])
      }
    >
      Selecionar Fanta
    </button>
  ),
}));
vi.mock("./useReasonMedia", () => ({
  useReasonMedia: () => ({
    drafts: [],
    recording: false,
    upload: async () => [],
    committed: vi.fn(),
    changeDrafts: vi.fn(),
    setRecording: vi.fn(),
    validReason: (text: string) => text.trim().length >= 3,
  }),
}));
vi.mock("./ReasonMedia", () => ({
  ReasonMediaComposer: () => null,
  ReasonMediaList: () => null,
}));
const order = {
    kind: "presencial" as const,
    pedidoId: "pedido-436" as Id<"pedidos">,
  },
  scope = { credential: "a".repeat(64), unit: "matriz" };
const exchangeData = {
  eligible: true,
  actorId: "ana",
  actorName: "Ana",
  customer: "Aister",
  number: "#000001",
  table: "12",
  productIds: ["fanta"],
  items: [
    {
      key: "coca-item",
      name: "Coca-Cola",
      quantity: 1,
      unitCents: 700,
      recipients: [
        { id: "ana", name: "Ana" },
        { id: "joao", name: "João" },
      ],
    },
  ],
};
const preview = {
  fingerprint: "b".repeat(64),
  itemName: "Fanta",
  quantity: 1,
  previousUnitCents: 700,
  unitCents: 600,
  previousTotalCents: 3000,
  totalCents: 2900,
};
beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.clearAllMocks();
  transport.write.mockResolvedValue({
    state: "delivered",
    version: 1,
    id: "task",
  });
  transport.read.mockImplementation((name: string) =>
    name.endsWith(":exchangeContext")
      ? exchangeData
      : name.endsWith(":exchangePreview")
        ? preview
        : name.endsWith(":correctionTaskHistory")
          ? { page: [], isDone: true, continueCursor: "" }
          : undefined,
  );
});
afterEach(cleanup);
async function selectFanta() {
  fireEvent.click(screen.getByRole("button", { name: "Escolher novo item" }));
  fireEvent.click(screen.getByRole("button", { name: "Selecionar Fanta" }));
  await waitFor(() =>
    expect(screen.getByText("Total atualizado")).toBeTruthy(),
  );
}
describe("DEC436 ações canônicas de troca e correção", () => {
  it("permite pesquisar outros pedidos autorizados sem colocar filtros dentro do botão", async () => {
    render(<OperationalHistorySearch scope={scope} order={order} />);
    expect(screen.queryByLabelText("Consultar")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Pesquisar histórico" }),
    );
    fireEvent.change(screen.getByLabelText("Consultar"), {
      target: { value: "all" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Consultar" }));
    await waitFor(() =>
      expect(transport.read).toHaveBeenLastCalledWith(
        "operations/fulfillment:correctionTaskHistory",
        expect.not.objectContaining({ order }),
      ),
    );
  });
  it("conclui e entrega com revisão de valores e bloqueio de duplo toque", async () => {
    let resolve: (value: unknown) => void = () => {};
    transport.write.mockImplementation(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    const close = vi.fn();
    render(<OrderItemExchange scope={scope} order={order} onClose={close} />);
    await selectFanta();
    expect(screen.getByText(/29,00/)).toBeTruthy();
    const submit = screen.getByRole("button", { name: "Concluir e entregar" });
    fireEvent.click(submit);
    fireEvent.click(submit);
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      expectedFingerprint: preview.fingerprint,
      deliver: true,
      recipientId: "ana",
      itemKey: "coca-item",
    });
    expect(close).not.toHaveBeenCalled();
    resolve({ state: "delivered" });
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
  });
  it("mantém entrega pendente quando essa é a escolha e conserva rascunho em falha", async () => {
    transport.write.mockRejectedValueOnce(new Error("offline"));
    const close = vi.fn();
    render(<OrderItemExchange scope={scope} order={order} onClose={close} />);
    await selectFanta();
    fireEvent.click(
      screen.getByRole("button", { name: "Salvar para entregar depois" }),
    );
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(transport.write.mock.calls[0][1].deliver).toBe(false);
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByText(/Por Fanta/)).toBeTruthy();
  });
  it("encaminha a outra pessoa sem registrar entrega dela", async () => {
    render(<OrderItemExchange scope={scope} order={order} onClose={vi.fn()} />);
    await selectFanta();
    fireEvent.change(screen.getByLabelText("Para"), {
      target: { value: "joao" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar correção" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      deliver: false,
      recipientId: "joao",
      destination: "sender",
    });
  });
  it("solicita correção para a pessoa selecionada, com motivo rápido", async () => {
    const recipient = {
      id: "bruno",
      name: "Bruno",
      role: "producao",
      target: "cozinha",
      station: "tradicionais",
      label: "Tradicionais",
      originalId: "bruno",
      originalName: "Bruno",
      requiresReturn: true,
    };
    transport.read.mockImplementation((name: string) =>
      name.endsWith(":correctionTaskContext")
        ? {
            actorId: "ana",
            customer: "Aister",
            number: "#000001",
            table: "12",
            canDeliver: true,
            items: [
              {
                key: "burger",
                name: "Alvorada Burguer",
                quantity: 1,
                station: "tradicionais",
                fingerprint: "f".repeat(64),
                recipientOptions: [recipient],
              },
            ],
          }
        : undefined,
    );
    const close = vi.fn();
    render(
      <OrderCorrectionRequest scope={scope} order={order} onClose={close} />,
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Ponto do produto" }));
    fireEvent.click(screen.getByRole("button", { name: "Enviar correção" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      itemKey: "burger",
      recipientId: "bruno",
      destination: "sender",
      reason: "Ponto do produto",
    });
  });
  it("só oferece a próxima ação autorizada para receber a correção", async () => {
    const row = {
      _id: "task",
      order,
      version: 3,
      number: "#000001",
      customer: "Aister",
      itemName: "Alvorada Burguer",
      itemKey: "burger",
      quantity: 1,
      station: "tradicionais",
      state: "corrected",
      status: "A conferir",
      recipient: { operatorId: "bruno", name: "Bruno", role: "producao" },
      reported: {
        actor: { operatorId: "ana", name: "Ana", role: "atendente" },
        at: Date.now(),
      },
      destination: "sender",
      reason: "Ponto do produto",
      details: [],
      fingerprint: "f".repeat(64),
      canCorrect: false,
      canAuthorize: false,
      canReceive: true,
      canDeliver: false,
    } as unknown as CorrectionTaskRow;
    render(<CorrectionTaskCard row={row} scope={scope} />);
    expect(screen.queryByRole("button", { name: "Corrigido" })).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar recebimento" }),
    );
    const review = within(screen.getByRole("dialog", { name: "Conferir correção" }));
    const confirm = review.getByRole<HTMLButtonElement>("button", { name: "Confirmar recebimento" });
    expect(confirm.disabled).toBe(true);
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(review.getByRole("checkbox", { name: "Conferir Alvorada Burguer" }));
    expect(confirm.disabled).toBe(false);
    fireEvent.click(confirm);
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      action: "receive",
      expectedVersion: 3,
      expectedFingerprint: row.fingerprint,
    });
  });
  it("aplica os filtros de pesquisa e consulta datas no fuso da operação", async () => {
    render(<OperationalHistorySearch scope={scope} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Pesquisar histórico" }),
    );
    fireEvent.change(screen.getByLabelText("Colaborador"), {
      target: { value: "Ana" },
    });
    fireEvent.change(screen.getByLabelText("Pedido"), {
      target: { value: "000001" },
    });
    fireEvent.change(screen.getByLabelText("Item"), {
      target: { value: "Fanta" },
    });
    fireEvent.change(screen.getByLabelText("De"), {
      target: { value: "2026-10-22" },
    });
    fireEvent.change(screen.getByLabelText("Até"), {
      target: { value: "2026-10-22" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Consultar" }));
    await waitFor(() =>
      expect(transport.read).toHaveBeenLastCalledWith(
        "operations/fulfillment:correctionTaskHistory",
        expect.objectContaining({
          collaborator: "Ana",
          number: "000001",
          item: "Fanta",
          from: Date.parse("2026-10-22T00:00:00-04:00"),
          to: Date.parse("2026-10-22T23:59:59.999-04:00"),
        }),
      ),
    );
  });
});
