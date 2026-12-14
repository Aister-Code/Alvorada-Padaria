// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useState, type ReactNode } from "react";
import { getFunctionName } from "convex/server";
import { saleTotalCents } from "@/convex/catalog/saleQuantity";
import type { BagInput, BagResolvedItem } from "@/convex/catalog/bagContracts";
import { OrderChangeEditor, OrderChangeHistoryRecord } from "./OrderChanges";
import type { OperationalDialogNavigation } from "../dashboard/_components/OperationalDialog";
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
const transport = vi.hoisted(() => ({
  query: vi.fn(),
  write: vi.fn(),
  notice: vi.fn(),
  nonce: 0,
  nextInput: null as BagInput | null,
  configured: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip"
      ? undefined
      : getFunctionName(ref) === "operations/changeCommunication:context"
        ? { items: [] }
        : [],
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({
    show: transport.notice,
    clear: vi.fn(),
    node: null,
  }),
}));
vi.mock("../clientes/clientRequests", () => ({
  clientRequestId: () => (++transport.nonce).toString(16).padStart(64, "0"),
  useClientRequests: () => ({
    query: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.query(getFunctionName(ref), args),
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    open,
    title,
    children,
    footer,
    onClose,
    busy,
    navigation,
    headerActions,
  }: {
    open: boolean;
    title: string;
    children: ReactNode;
    footer?: ReactNode;
    onClose: () => void;
    busy?: boolean;
    navigation?: OperationalDialogNavigation;
    headerActions?: ReactNode;
  }) =>
    open ? (
      <section role="dialog" aria-label={title}>
        <button
          aria-label={navigation?.backLabel ?? "Fechar painel"}
          onClick={onClose}
          disabled={busy}
        />
        {navigation && (
          <header>
            {navigation.identifier} {navigation.subtitle}
            {navigation.actions}
          </header>
        )}
        {!navigation && headerActions}
        {children}
        {footer}
      </section>
    ) : null,
}));
vi.mock("../catalog/_components/OperationalCatalogLayer", () => ({
  OperationalCatalogLayer: ({
    children,
  }: {
    children: (help: null) => ReactNode;
  }) => children(null),
}));
vi.mock("./OrderActionsMenu", () => ({
  OrderActionsMenu: ({ onCancelOrder }: { onCancelOrder: () => void }) => (
    <button onClick={onCancelOrder}>Cancelar pedido</button>
  ),
}));
vi.mock("../catalog/_components/OperationalProductPicker", () => ({
  OperationalProductPicker: ({
    onInclude,
  }: {
    onInclude: (items: BagInput[]) => Promise<void>;
  }) => {
    const [error, setError] = useState("");
    return (
      <>
        <button
          onClick={() =>
            void onInclude([transport.nextInput!]).catch((e) =>
              setError(String(e.message)),
            )
          }
        >
          Incluir produto de teste
        </button>
        {error && <p role="alert">{error}</p>}
      </>
    );
  },
}));
vi.mock("../catalog/_components/OrderConfiguredItemEditor", () => ({
  OrderConfiguredItemEditor: (props: {
    onSave: (
      input: BagInput,
      fingerprint: string,
      summary: { name: string; configurationChanged: boolean },
    ) => Promise<void>;
    onClose: () => void;
    expectedFingerprint: string;
    actions?: ReactNode;
    headerActions?: ReactNode;
    previewDraft?: { input: BagInput };
    quantity?: number;
    note?: string;
  }) => {
    transport.configured(props);
    const [error, setError] = useState("");
    return (
      <section role="dialog" aria-label="Editor do cardápio">
        <button onClick={props.onClose}>Voltar sem salvar</button>
        <header>{props.headerActions}</header>
        {props.actions}
        <button
          onClick={() =>
            void props
              .onSave(transport.nextInput!, props.expectedFingerprint, {
                name: "Configurado",
                configurationChanged: false,
              })
              .catch((e) => setError(String(e.message)))
          }
        >
          Salvar configuração
        </button>
        {error && <p role="alert">{error}</p>}
      </section>
    );
  },
}));
const scope = {
  credential: "a".repeat(64),
  unit: "matriz" as const,
  mode: "atendimento" as const,
};
const order = { kind: "presencial" as const, pedidoId: "order" as never };
const input: BagInput = {
  itemKey: "new",
  productKey: "new-product",
  quantity: 2,
  optionKey: null,
  legacySizeIndex: null,
  complements: [],
  upgradeKey: null,
  note: "Novo em revisão",
  expectedUnitCents: 900,
  pizza: null,
};
function configuration(key: string, quantity = 1, note = "") {
  return {
    itemKey: key,
    productId: key,
    productKey: key,
    name: "Produto configurado",
    quantity,
    note,
    saleUnit: key === "weight" ? "kg" : "unidade",
    description: "",
    complements: [],
    option: null,
    legacySizeLabel: null,
    upgrade: null,
    pizza: null,
  } as unknown as BagResolvedItem;
}
const original = {
  number: "#000024",
  customer: "Consumidor final",
  totalCents: 2400,
  deliveryCents: 300,
  discountCents: 100,
  fingerprint: "source",
  cancelled: false,
  canSaveDirect: true,
  automaticPrices: false,
  canCancelDirect: true,
  changes: [],
  items: [
    {
      key: "configured",
      productId: "configured",
      name: "Produto configurado",
      quantity: 1,
      unitCents: 1200,
      note: "Nota original",
      configuration: configuration("configured", 1, "Nota original"),
    },
    {
      key: "legacy",
      productId: "legacy",
      name: "Produto legado",
      quantity: 2,
      unitCents: 500,
      note: "Legado",
    },
  ],
};
type Args = {
  input: {
    lines: { key: string; quantity: number; unitCents: number; note: string }[];
    additions: BagInput[];
    additionPrices: { key: string; unitCents: number }[];
  };
  expectedFingerprint: string;
};
function changeManualPrice(value: string) {
  fireEvent.click(
    screen.getByRole("button", { name: "Ações do item" }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Alterar preço" }),
  );
  fireEvent.change(screen.getByLabelText("Preço unitário"), {
    target: { value },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Aplicar preço" }),
  );
}
function project(_name: string, args: Args) {
  const items = args.input.lines.map((line) => ({
    ...original.items.find((item) => item.key === line.key)!,
    ...line,
  }));
  for (const addition of args.input.additions)
    items.push({
      key: addition.itemKey,
      productId: addition.productKey,
      name:
        addition.productKey === "weight" ? "Produto por kg" : "Novo produto",
      quantity: addition.quantity,
      unitCents: args.input.additionPrices.find(
        (p) => p.key === addition.itemKey,
      )!.unitCents,
      note: addition.note,
      configuration: configuration(
        addition.productKey,
        addition.quantity,
        addition.note,
      ),
    });
  const subtotalCents = items.reduce(
    (sum, item) =>
      sum +
      (item.quantity
        ? saleTotalCents(
            item.unitCents,
            item.quantity,
            item.configuration?.saleUnit,
          )
        : 0),
    0,
  );
  return {
    items,
    fingerprint: args.expectedFingerprint,
    subtotalCents,
    deliveryCents: 300,
    discountCents: 100,
    totalCents: Math.max(0, subtotalCents - 100) + 300,
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  transport.nonce = 0;
  transport.nextInput = input;
  transport.query.mockImplementation(async (name, args) => project(name, args));
  transport.write.mockResolvedValue({
    state: "approved",
    id: "change",
    version: 2,
  });
});
afterEach(cleanup);

it("DEC581 libera a alteração específica pelo menu Resolver aqui", async () => {
  const change = {
    _id: "change",
    state: "pending",
    version: 3,
    requiresExecutionGrant: true,
    cancelAll: false,
    reason: "Ajustar quantidade",
    items: [],
    previousTotalCents: 2400,
    totalCents: 2400,
    requested: {
      at: Date.now(),
      actor: { operatorId: "operator", name: "Atendimento", role: "atendente" },
    },
  } as unknown as Parameters<typeof OrderChangeHistoryRecord>[0]["change"];
  render(<OrderChangeHistoryRecord scope={scope} change={change} canAuthorize />);

  expect(screen.queryByRole("switch", { name: "Liberar esta ação" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Resolver aqui" }));
  fireEvent.click(screen.getByRole("switch", { name: "Liberar esta ação" }));
  await waitFor(() =>
    expect(transport.write).toHaveBeenCalledWith(
      "operations/changes:setExecutionGrant",
      { ...scope, id: "change", expectedVersion: 3, enabled: true, minutes: 10, note: "Ajustar quantidade" },
    ),
  );
});

function show(
  initialAction: "edit" | "add" = "add",
  current = original,
  mode = scope.mode,
) {
  const close = vi.fn();
  const ui = render(
    <OrderChangeEditor
      scope={{ ...scope, mode }}
      order={order}
      initial={current as never}
      current={current as never}
      initialAction="edit"
      onClose={close}
    />,
  );
  if (initialAction === "add")
    fireEvent.click(screen.getByRole("button", { name: "Adicionar produto" }));
  return { close, ui };
}
async function include() {
  fireEvent.click(
    screen.getByRole("button", { name: "Incluir produto de teste" }),
  );
  await screen.findByRole("button", { name: "Editar Novo produto" });
}
it("DEC478 une antigos e novos antes de Adicionar itens, sem campos abertos nem gravação", async () => {
  const f = show();
  await include();
  const receipt = screen.getByRole("region", { name: "Itens do pedido" });
  expect(
    within(receipt)
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label")),
  ).toEqual([
    "Editar Produto configurado",
    "Editar Produto legado",
    "Editar Novo produto",
  ]);
  expect(
    receipt.compareDocumentPosition(
      screen.getByRole("button", { name: "Adicionar produto" }),
    ) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.queryByLabelText("Quantidade")).toBeNull();
  expect(screen.queryByLabelText("Preço unitário")).toBeNull();
  expect(screen.getByText(/42,00/)).toBeTruthy();
  expect(transport.write).not.toHaveBeenCalled();
  expect(f.close).not.toHaveBeenCalled();
});
it.each([true, false])(
  "DEC478 configura item existente em rascunho e só depois salva o conjunto, direto=%s",
  async (direct) => {
    const f = show("add", { ...original, canSaveDirect: direct });
    await include();
    fireEvent.click(
      screen.getByRole("button", { name: "Editar Produto configurado" }),
    );
    transport.nextInput = {
      ...input,
      itemKey: "configured",
      productKey: "configured",
      quantity: 3,
      note: "Configuração revista",
      expectedUnitCents: 1200,
    };
    fireEvent.click(screen.getByText("Salvar configuração"));
    await screen.findByText("Configuração revista");
    expect(transport.write).not.toHaveBeenCalled();
    expect(f.close).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", {
        name: direct ? "Salvar alterações" : "Solicitar alteração",
      }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0][1].input).toMatchObject({
      lines: [
        { key: "configured", quantity: 3, note: "Configuração revista" },
        { key: "legacy", quantity: 2 },
      ],
      additions: [{ quantity: 2 }],
    });
    await waitFor(() => expect(f.close).toHaveBeenCalledOnce());
  },
);
it("DEC478 reabre item novo com quantidade e nota da prévia e conserva preço manual", async () => {
  show();
  await include();
  fireEvent.click(screen.getByRole("button", { name: "Editar Novo produto" }));
  const props = transport.configured.mock.calls.at(-1)![0];
  expect(props.previewDraft.input).toMatchObject({
    quantity: 2,
    note: input.note,
  });
  expect(props.quantity).toBe(2);
  changeManualPrice("8,00");
  transport.nextInput = { ...input, quantity: 3, note: "Revisto" };
  fireEvent.click(screen.getByText("Salvar configuração"));
  await screen.findByText("Revisto");
  expect(transport.write).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
  expect(transport.write.mock.calls[0][1].input.additions[0]).toMatchObject({
    quantity: 3,
    note: "Revisto",
    expectedUnitCents: 900,
  });
  expect(
    transport.write.mock.calls[0][1].input.additionPrices[0].unitCents,
  ).toBe(800);
});
it("DEC478 item simples atualiza quantidade preço e nota sem salvar o restante", async () => {
  show("edit");
  fireEvent.click(
    screen.getByRole("button", { name: "Editar Produto legado" }),
  );
  fireEvent.change(screen.getByLabelText("Quantidade"), {
    target: { value: "3" },
  });
  changeManualPrice("4,00");
  fireEvent.change(screen.getByLabelText("Observação"), {
    target: { value: "Nota revista" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  await screen.findByText("Nota revista");
  expect(transport.write).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
  expect(transport.write.mock.calls[0][1].input.lines[1]).toMatchObject({
    quantity: 3,
    unitCents: 400,
    note: "Nota revista",
  });
});
it("DEC478 falha de prévia mantém seleção para tentar novamente, sem gravação parcial", async () => {
  transport.query.mockRejectedValueOnce(new Error("Preço atualizado"));
  show();
  fireEvent.click(
    screen.getByRole("button", { name: "Incluir produto de teste" }),
  );
  await screen.findByRole("alert");
  expect(
    screen.queryByRole("button", { name: "Editar Novo produto" }),
  ).toBeNull();
  expect(transport.write).not.toHaveBeenCalled();
  await include();
  expect(
    screen.getAllByRole("button", { name: "Editar Novo produto" }),
  ).toHaveLength(1);
});
it("DEC478 mantém quantidade por peso e preço automático bloqueado dentro da edição", async () => {
  transport.nextInput = {
    ...input,
    productKey: "weight",
    quantity: 0.25,
    expectedUnitCents: 500,
  };
  show("add", { ...original, automaticPrices: true });
  fireEvent.click(
    screen.getByRole("button", { name: "Incluir produto de teste" }),
  );
  const row = await screen.findByRole("button", {
    name: "Editar Produto por kg",
  });
  expect(row.textContent).toContain("0,250 kg");
  fireEvent.click(row);
  expect(screen.queryByLabelText("Preço unitário")).toBeNull();
  expect(screen.queryByRole("button", { name: "Ações do item" })).toBeNull();
  expect(transport.write).not.toHaveBeenCalled();
});
it("DEC478 resposta perdida repete o mesmo payload e bloqueia mudanças concorrentes", async () => {
  const f = show();
  await include();
  transport.write.mockRejectedValueOnce(new Error("offline"));
  fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
  await waitFor(() =>
    expect(transport.notice).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "error" }),
    ),
  );
  f.ui.rerender(
    <OrderChangeEditor
      scope={scope}
      order={order}
      initial={original as never}
      current={{ ...original, fingerprint: "committed" } as never}
      initialAction="edit"
      onClose={f.close}
    />,
  );
  expect(
    (
      screen.getByRole("button", {
        name: "Adicionar produto",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
  expect(transport.write.mock.calls[1]).toEqual(transport.write.mock.calls[0]);
});
