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
import type { ReactNode } from "react";
import type { BagInput, BagResolvedItem } from "@/convex/catalog/bagContracts";
import { OrderSummaryCard } from "../catalog/_components/OrderSummaryCard";
import { saleTotalCents } from "@/convex/catalog/saleQuantity";
import {
  OrderChanges,
  OrderChangesQueue,
  OrderChangeEditor,
  OrderChangeHistory,
  OrderCancellationDecision,
} from "./OrderChanges";
const transport = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
  preview: vi.fn(),
  nonce: 0,
  editorInput: null as BagInput | null,
  editorName: undefined as string | undefined,
  editorConfigurationChanged: undefined as boolean | undefined,
  pickerInput: null as BagInput | null,
  editorError: vi.fn(),
  success: vi.fn(),
  info: vi.fn(),
  feedback: vi.fn(),
  routingActor: "staff-351",
  routingManager: false,
  routingDefault: "manager-351",
  reveal: vi.fn(),
  restore: vi.fn(),
  capture: vi.fn(),
}));
vi.mock("../catalog/_components/useOrderActionReveal", () => ({
  useOrderActionReveal: () => ({
    rootRef: { current: null },
    revealPrimaryAction: transport.reveal,
    revealHeading: vi.fn(),
    captureItemRemoval: (...args: unknown[]) => {
      transport.capture(...args);
      return transport.restore;
    },
    cancelReveal: () => {},
  }),
}));
vi.mock("sonner", () => ({
  toast: { success: transport.success, info: transport.info },
}));
vi.mock(
  "@/components/providers/catalogOperationFeedback",
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import("@/components/providers/catalogOperationFeedback")
      >();
    return {
      ...original,
      useCatalogOperationFeedback: () => {
        const feedback = original.useCatalogOperationFeedback();
        return {
          ...feedback,
          show: (notice: Parameters<typeof feedback.show>[0]) => {
            transport.feedback(notice);
            if (notice.kind === "success") transport.success(notice.message);
            if (notice.kind === "info") transport.info(notice.message);
            return feedback.show(notice);
          },
        };
      },
    };
  },
);
vi.mock("./OrderActionsMenu", () => ({
  OrderActionsMenu: ({ onCancelOrder }: { onCancelOrder?: () => void }) => (
    <button onClick={onCancelOrder}>Cancelar pedido</button>
  ),
}));
vi.mock("../catalog/_components/OperationalCatalogLayer", () => ({
  OperationalCatalogLayer: ({
    children,
  }: {
    children: (help: ReactNode) => ReactNode;
  }) => children(null),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    if (args === "skip") return undefined;
    if (getFunctionName(ref) === "operations/changeCommunication:context")
      return { items: [] };
    if (getFunctionName(ref) === "operations/cancellations:options")
      return {
        actorId: transport.routingActor,
        canConfigure: transport.routingManager,
        people: [
          { id: "manager-351", name: "Gerente autorizado", role: "gerente" },
          {
            id: "owner-351",
            name: "Proprietária autorizada",
            role: "proprietaria",
          },
        ],
        routing: {
          responsible: {
            operatorId: transport.routingDefault,
            name: "Gerente autorizado",
            role: "gerente",
          },
        },
      };
    return transport.read(getFunctionName(ref), args);
  },
}));
vi.mock("../dashboard/_components/ManagerIssuePrimitives", () => ({
  ManagerFilterSelect: ({
    label,
    value,
    onChange,
    children,
  }: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    children: ReactNode;
  }) => (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </label>
  ),
  SelectItem: ({ value, children }: { value: string; children: ReactNode }) => (
    <option value={value}>{children}</option>
  ),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    query: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.preview(getFunctionName(ref), args),
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => (++transport.nonce).toString(16).padStart(64, "0"),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    children,
    footer,
    title,
    open,
    navigation,
    headerActions,
    onClose,
  }: {
    children: ReactNode;
    footer: ReactNode;
    title: string;
    open: boolean;
    onClose: () => void;
    navigation?: import("../dashboard/_components/OperationalDialog").OperationalDialogNavigation;
    headerActions?: ReactNode;
  }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        <button onClick={onClose}>
          {navigation?.backLabel ?? "Fechar painel"}
        </button>
        {navigation && (
          <header>
            {navigation.identifier} {navigation.subtitle}
            {navigation.actions}
          </header>
        )}
        {!navigation && headerActions}
        {children}
        {footer}
      </div>
    ) : null,
}));
vi.mock("../catalog/_components/OperationalProductPicker", () => ({
  OperationalProductPicker: ({
    onInclude,
  }: {
    onInclude: (items: unknown[]) => Promise<void>;
  }) => (
    <button
      onClick={() =>
        void onInclude([
          transport.pickerInput ?? {
            itemKey: "new",
            productKey: "misto",
            quantity: 1,
            optionKey: null,
            legacySizeIndex: null,
            complements: [],
            upgradeKey: null,
            note: "Sem tomate",
            expectedUnitCents: 900,
            pizza: null,
          },
        ]).catch(transport.editorError)
      }
    >
      Incluir produto de teste
    </button>
  ),
}));
vi.mock("./PaymentControl", () => ({
  PaymentControl: () => <p>Conferência financeira</p>,
}));
vi.mock("../catalog/_components/OrderConfiguredItemEditor", () => ({
  OrderConfiguredItemEditor: ({
    onSave,
    expectedFingerprint,
    onClose,
    saveLabel,
    headerActions,
    actions,
  }: {
    onSave: (
      input: BagInput,
      fingerprint: string,
      summary?: { name: string; configurationChanged?: boolean },
    ) => Promise<void>;
    expectedFingerprint: string;
    onClose: () => void;
    saveLabel?: string;
    headerActions?: ReactNode;
    actions?: ReactNode;
  }) => (
    <>
      <span data-testid="configured-save-label">{saveLabel}</span>
      <header data-testid="configured-header">{headerActions}</header>
      <section data-testid="configured-body">{actions}</section>
      <button onClick={onClose}>Voltar da ficha de teste</button>
      <button
        onClick={() => {
          void onSave(
            transport.editorInput!,
            expectedFingerprint,
            transport.editorName
              ? {
                  name: transport.editorName,
                  configurationChanged: transport.editorConfigurationChanged,
                }
              : undefined,
          ).catch(transport.editorError);
        }}
      >
        Salvar configuração de teste
      </button>
    </>
  ),
}));
const scope = {
  credential: "a".repeat(64),
  unit: "matriz" as const,
  mode: "atendimento" as const,
};
const order = { kind: "catalog" as const, requestId: "order" as never };
const base = {
  number: "#000001",
  customer: "Cliente",
  totalCents: 1500,
  deliveryCents: 300,
  discountCents: 0,
  fingerprint: "original",
  cancelled: false,
  canAuthorize: false,
  canSaveDirect: false,
  financeAvailable: false,
  items: [
    {
      key: "misto",
      name: "Misto quente",
      quantity: 1,
      unitCents: 1200,
      note: "Sem tomate",
    },
  ],
  changes: [] as unknown[],
};
const getTotal = (value: string) =>
  screen.getByText(
    (_, element) =>
      element?.tagName === "P" &&
      element.textContent?.replace(/\s/g, " ") === `Total previsto: ${value}`,
  );
it("DEC615 só salva a inclusão de conveniência após registro da confirmação do cliente", async () => {
  const current = { ...base, deliveryRevisionWindow: "convenience", canSaveConvenience: true };
  transport.read.mockImplementation((name: string) =>
    name.startsWith("catalog/list:") ? [] : current,
  );
  const close = vi.fn();
  render(<OrderChangeEditor scope={scope} order={order} deliveryRevision
    initial={current as never} current={current as never} onClose={close} />);
  const save = () => screen.getByRole("button", { name: "Salvar alterações" }) as HTMLButtonElement;
  fireEvent.click(screen.getByRole("button", { name: "Adicionar produto" }));
  fireEvent.click(screen.getByRole("button", { name: "Incluir produto de teste" }));
  const confirmation = () => screen.getByRole("checkbox", { name: "Cliente confirmou os itens e o total" }) as HTMLInputElement;
  await waitFor(() => expect(confirmation().disabled).toBe(false));
  expect(save().disabled).toBe(true);
  fireEvent.click(confirmation());
  fireEvent.change(screen.getByLabelText("Solicitado por"), { target: { value: "establishment" } });
  expect(save().disabled).toBe(true);
  fireEvent.click(confirmation());
  fireEvent.click(save());
  await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
  expect(transport.write.mock.calls[0][1].input.deliveryRevision).toEqual({
    requestedBy: "establishment", customerConfirmed: true,
  });
});
function openManualPrice() {
  fireEvent.click(
    screen.getByRole("button", { name: "Ações do item" }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Alterar preço" }),
  );
  return screen.getByLabelText("Preço unitário") as HTMLInputElement;
}
function changeManualPrice(value: string) {
  fireEvent.change(openManualPrice(), { target: { value } });
  fireEvent.click(
    screen.getByRole("button", { name: "Aplicar preço" }),
  );
}
const fact = {
  actor: { name: "Atendente", role: "atendente", operatorId: "001" },
  at: 1791324000000,
};
const historyChange = {
  _id: "history-change",
  version: 2,
  state: "approved",
  reason: "Registro anterior preservado",
  requested: fact,
  decided: {
    at: fact.at + 60_000,
    actor: { name: "Gerente", role: "gerente", operatorId: "002" },
  },
  decisionNote: "Autorização registrada",
  previousTotalCents: 1500,
  totalCents: 2700,
  cancelAll: false,
  items: [{ ...base.items[0], quantity: 2, note: "Observação registrada" }],
};
beforeEach(() => {
  window.matchMedia = vi.fn().mockReturnValue({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  });
  vi.clearAllMocks();
  transport.nonce = 0;
  transport.routingActor = "staff-351";
  transport.routingManager = false;
  transport.routingDefault = "manager-351";
  transport.editorInput = null;
  transport.editorName = undefined;
  transport.editorConfigurationChanged = undefined;
  transport.pickerInput = null;
  transport.read.mockImplementation((name: string) =>
    name === "catalog/list:listProducts" ? [] : base,
  );
  transport.write.mockResolvedValue({
    id: "change",
    version: 1,
    state: "pending",
  });
  transport.preview.mockImplementation(async (_name, args) => {
    const source = transport.read("operations/changes:detail", {});
    const readProducts = transport.read("catalog/list:listProducts", {});
    const products = Array.isArray(readProducts) ? readProducts : [];
    const items = args.input.lines.map(
      (line: {
        key: string;
        quantity: number;
        unitCents: number;
        note: string;
        configurationInput?: BagInput;
      }) => {
        const original = source.items.find(
          (item: { key: string }) => item.key === line.key,
        );
        return {
          ...original,
          ...line,
          configuration: original?.configuration
            ? {
                ...original.configuration,
                quantity: line.quantity,
                unitCents: line.unitCents,
                note: line.note,
              }
            : undefined,
        };
      },
    );
    for (const addition of args.input.additions as BagInput[]) {
      const product = products.find(
        (row) => (row.documentKey ?? row._id) === addition.productKey,
      );
      const unitCents = args.input.additionPrices.find(
        (p: { key: string }) => p.key === addition.itemKey,
      ).unitCents;
      const configuration = {
        productId: product?._id ?? addition.productKey,
        name: product?.name ?? "Produto",
        saleUnit: product?.saleUnit ?? "unidade",
        description: "",
        complements: [],
        option: null,
        legacySizeLabel: null,
        upgrade: null,
        pizza: null,
        note: addition.note,
        quantity: addition.quantity,
        unitCents,
      };
      items.push({
        key: addition.itemKey,
        productId: configuration.productId,
        name: configuration.name,
        quantity: addition.quantity,
        unitCents,
        note: addition.note,
        configuration,
      });
    }
    const subtotalCents = items.reduce(
      (
        sum: number,
        item: {
          quantity: number;
          unitCents: number;
          saleUnit?: "unidade" | "kg";
          configuration?: BagResolvedItem;
        },
      ) =>
        sum +
        (item.quantity
          ? saleTotalCents(
              item.unitCents,
              item.quantity,
              item.configuration?.saleUnit ?? item.saleUnit,
            )
          : 0),
      0,
    );
    return {
      items,
      fingerprint: args.expectedFingerprint,
      subtotalCents,
      deliveryCents: source.deliveryCents,
      discountCents: source.discountCents,
      totalCents:
        Math.max(0, subtotalCents - source.discountCents) +
        source.deliveryCents,
    };
  });
});

describe("DEC503 inclusão pelo atalho conclui na origem", () => {
  const clickInclude = () =>
    fireEvent.click(
      screen.getByRole("button", { name: "Incluir produto de teste" }),
    );
  const direct = { ...base, canSaveDirect: true };
  const mount = (close = vi.fn()) => {
    transport.read.mockImplementation((name) =>
      name === "catalog/list:listProducts" ? undefined : direct,
    );
    return {
      close,
      ui: render(
        <OrderChangeEditor
          scope={scope}
          order={order}
          initial={direct as never}
          current={direct as never}
          initialAction="add"
          onClose={close}
        />,
      ),
    };
  };
  it.each(["approved", "pending"] as const)(
    "%s fecha somente com resultado factual, sem revisão ou avanço de preparo",
    async (state) => {
      let finish!: (value: unknown) => void;
      transport.write.mockImplementation(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      );
      const { close } = mount();
      clickInclude();
      await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
      expect(close).not.toHaveBeenCalled();
      expect(
        screen.queryByRole("dialog", { name: "Editar pedido" }),
      ).toBeNull();
      clickInclude();
      expect(transport.write).toHaveBeenCalledOnce();
      finish({ state, version: 2, id: "inclusion" });
      await waitFor(() => expect(close).toHaveBeenCalledOnce());
      const [name, payload] = transport.write.mock.calls[0];
      expect(name).toBe("operations/changes:save");
      expect(payload.input.lines).toEqual([
        { key: "misto", quantity: 1, unitCents: 1200, note: "Sem tomate" },
      ]);
      expect(payload.input.additions).toHaveLength(1);
      expect(payload.reason).toBe("");
      expect(payload).not.toHaveProperty("status");
      expect(transport.success).toHaveBeenCalledTimes(
        state === "approved" ? 1 : 0,
      );
      if (state === "pending")
        expect(transport.info).toHaveBeenCalledWith(
          "Solicitação registrada. Aguarda autorização.",
        );
    },
  );
  it("falha de prévia conserva escolha e chaves, sem salvar nem fechar", async () => {
    const preview = transport.preview.getMockImplementation()!;
    transport.preview
      .mockRejectedValueOnce(new Error("offline"))
      .mockImplementation(preview);
    const { close } = mount();
    clickInclude();
    await waitFor(() => expect(transport.editorError).toHaveBeenCalledOnce());
    expect(transport.write).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
    clickInclude();
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(transport.preview.mock.calls[0]).toEqual(
      transport.preview.mock.calls[1],
    );
    expect(transport.write).toHaveBeenCalledOnce();
  });
  it("resposta perdida reaproveita payload, chaves e operação mesmo após atualização reativa e chave temporária nova", async () => {
    transport.write
      .mockRejectedValueOnce(new Error("response lost"))
      .mockResolvedValue({ state: "approved", id: "same", version: 2 });
    const { close, ui } = mount();
    clickInclude();
    await waitFor(() => expect(transport.editorError).toHaveBeenCalledOnce());
    expect(close).not.toHaveBeenCalled();
    const first = structuredClone(transport.write.mock.calls[0]);
    transport.pickerInput = {
      ...first[1].input.additions[0],
      itemKey: "picker-rebuilt",
    };
    ui.rerender(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={direct as never}
        current={{ ...direct, fingerprint: "after-inclusion" } as never}
        initialAction="add"
        onClose={close}
      />,
    );
    clickInclude();
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[1]).toEqual(first);
    expect(transport.preview).toHaveBeenCalledOnce();
    expect(transport.write.mock.calls[1][1].input.additions).toHaveLength(1);
  });
  it.each(["rejected", "unknown"])(
    "resultado %s conserva seleção sem falso sucesso ou fechamento",
    async (state) => {
      transport.write.mockResolvedValue({ state, version: 2, id: "uncertain" });
      const { close } = mount();
      clickInclude();
      await waitFor(() => expect(transport.editorError).toHaveBeenCalledOnce());
      expect(close).not.toHaveBeenCalled();
      expect(transport.success).not.toHaveBeenCalled();
      expect(
        screen.getByRole("button", { name: "Incluir produto de teste" }),
      ).toBeTruthy();
    },
  );
  it("conflito antes da prévia impede gravação", async () => {
    const close = vi.fn();
    render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={direct as never}
        current={{ ...direct, fingerprint: "changed" } as never}
        initialAction="add"
        onClose={close}
      />,
    );
    clickInclude();
    await waitFor(() => expect(transport.editorError).toHaveBeenCalledOnce());
    expect(transport.preview).not.toHaveBeenCalled();
    expect(transport.write).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });
});

describe("DEC484 revelar ação somente após salvar", () => {
  function mountEditor(current: typeof base, close: () => void) {
    return render(
      <OrderSummaryCard
        operational
        counterSheet
        revealDetails
        title="Pedido de teste"
        orderItems={
          <OrderChangeEditor
            scope={scope}
            order={order}
            initial={current as never}
            current={current as never}
            initialItemKey="misto"
            onClose={close}
          />
        }
      />,
    );
  }
  it.each(["approved", "pending", "error"] as const)(
    "resultado %s não antecipa rolagem",
    async (result) => {
      const current = { ...base, canSaveDirect: true };
      if (result === "error")
        transport.write.mockRejectedValue(new Error("connection failed"));
      else
        transport.write.mockResolvedValue({
          id: "saved",
          state: result,
          version: 2,
        });
      const close = vi.fn();
      mountEditor(current, close);
      fireEvent.change(screen.getByRole("textbox", { name: "Quantidade" }), {
        target: { value: "2" },
      });
      expect(transport.reveal).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole("button", { name: "Salvar alterações" }),
      );
      if (result === "error") {
        await waitFor(() =>
          expect(
            (
              screen.getByRole("button", {
                name: "Salvar alterações",
              }) as HTMLButtonElement
            ).disabled,
          ).toBe(false),
        );
        expect(close).not.toHaveBeenCalled();
      } else await waitFor(() => expect(close).toHaveBeenCalledOnce());
      expect(transport.reveal).toHaveBeenCalledTimes(
        result === "approved" ? 1 : 0,
      );
    },
  );
  it("voltar da edição não solicita rolagem", () => {
    const close = vi.fn(),
      current = { ...base, canSaveDirect: true };
    mountEditor(current, close);
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
    expect(close).toHaveBeenCalledOnce();
    expect(transport.write).not.toHaveBeenCalled();
    expect(transport.reveal).not.toHaveBeenCalled();
  });
});

describe("DEC483 exclusão dentro da edição", () => {
  it("DEC515 cancelar preço descarta a digitação e preserva o preço original sem gravar", () => {
    render(<OrderChanges scope={scope} order={order} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    expect(screen.queryByLabelText("Preço unitário")).toBeNull();
    fireEvent.change(openManualPrice(), { target: { value: "99,99" } });
    fireEvent.click(
      screen.getByRole("button", { name: "Cancelar" }),
    );
    expect(screen.queryByLabelText("Preço unitário")).toBeNull();
    expect(openManualPrice().value).toBe("12,00");
    expect(transport.write).not.toHaveBeenCalled();
  });
  it.each(["", "-1", "abc", "1,234"])(
    "DEC515 preço inválido %s não é aplicado nem gravado",
    (value) => {
      render(<OrderChanges scope={scope} order={order} />);
      fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
      fireEvent.change(openManualPrice(), { target: { value } });
      fireEvent.click(
        screen.getByRole("button", { name: "Aplicar preço" }),
      );
      expect(screen.getByRole("alert").textContent).toContain(
        "Informe um preço válido",
      );
      expect(screen.getByLabelText("Preço unitário")).toBeTruthy();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it("DEC515 conflito recebido durante ajuste de preço impede aplicar o rascunho", () => {
    const renderEditor = (stale: boolean) => (
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={base as never}
        current={(stale ? { ...base, fingerprint: "updated" } : base) as never}
        onClose={vi.fn()}
      />
    );
    const view = render(renderEditor(false));
    fireEvent.change(openManualPrice(), { target: { value: "99,99" } });
    view.rerender(renderEditor(true));
    expect(
      (screen.getByLabelText("Preço unitário") as HTMLInputElement).disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole("button", {
          name: "Aplicar preço",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.submit(screen.getByRole("form", { name: "Alterar preço" }));
    expect(transport.write).not.toHaveBeenCalled();
    view.rerender(renderEditor(false));
    fireEvent.click(
      screen.getByRole("button", { name: "Cancelar" }),
    );
    expect(openManualPrice().value).toBe("12,00");
  });
  it.each([false, true])(
    "DEC515 mantém a lixeira e oferece preço somente por intenção no menu: automático=%s",
    (automaticPrices) => {
      const current = {
        ...base,
        canSaveDirect: true,
        canRemoveItems: true,
        automaticPrices,
        items: [
          { ...base.items[0], configuration: { saleUnit: "unidade" } },
          { ...base.items[0], key: "other", name: "Outro produto" },
        ],
      };
      render(
        <OrderChangeEditor
          scope={scope}
          order={order}
          initial={current as never}
          current={current as never}
          initialItemKey="misto"
          onClose={vi.fn()}
        />,
      );
      expect(
        within(screen.getByTestId("configured-header")).getByRole("button", {
          name: "Remover Misto quente",
        }),
      ).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Excluir item" })).toBeNull();
      if (automaticPrices) {
        expect(screen.queryByLabelText("Preço unitário")).toBeNull();
        expect(
          screen.queryByRole("button", { name: "Ações do item" }),
        ).toBeNull();
        expect(screen.getByTestId("configured-body").textContent).toBe("");
      } else {
        expect(screen.queryByLabelText("Preço unitário")).toBeNull();
        expect(screen.getByTestId("configured-body").textContent).toBe("");
        expect(
          within(screen.getByTestId("configured-header")).getByRole("button", {
            name: "Ações do item",
          }),
        ).toBeTruthy();
        const input = openManualPrice();
        expect(input.value).toBe("12,00");
        expect(input.readOnly).toBe(false);
        fireEvent.click(
          screen.getByRole("button", { name: "Cancelar" }),
        );
        expect(screen.queryByLabelText("Preço unitário")).toBeNull();
      }
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it("DEC498 não oferece lixeira no editor configurado sem permissão", () => {
    const current = {
      ...base,
      canRemoveItems: false,
      items: [{ ...base.items[0], configuration: { saleUnit: "unidade" } }],
    };
    render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={current as never}
        current={current as never}
        initialItemKey="misto"
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button", { name: /^Remover / })).toBeNull();
  });
  it("DEC500 último item configurado confirma na própria janela", async () => {
    const current = {
      ...base,
      canSaveDirect: true,
      canRemoveItems: true,
      canCancelDirect: true,
      items: [{ ...base.items[0], configuration: { saleUnit: "unidade" } }],
    };
    render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={current as never}
        current={current as never}
        initialItemKey="misto"
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Remover Misto quente" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Cancelar este pedido?" }),
    ).toBeTruthy();
    expect(screen.queryByLabelText("Motivo do cancelamento")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar cancelamento" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0][1].reason).toBe(
      "Solicitado por: Cliente",
    );
    expect(transport.preview).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("dialog", { name: "Cancelar pedido" }),
    ).toBeNull();
  });
  it.each([false, true])(
    "respeita a permissão e só grava após revisar: permitido=%s",
    async (permitted) => {
      const current = {
        ...base,
        canSaveDirect: true,
        canRemoveItems: permitted,
        items: [
          base.items[0],
          { ...base.items[0], key: "other", name: "Outro produto" },
        ],
      };
      transport.read.mockImplementation((name: string) =>
        name === "catalog/list:listProducts" ? [] : current,
      );
      transport.write.mockResolvedValue({
        id: "removed",
        version: 2,
        state: "approved",
      });
      render(
        <OrderChangeEditor
          scope={scope}
          order={order}
          initial={current as never}
          current={current as never}
          initialItemKey="misto"
          onClose={vi.fn()}
        />,
      );
      if (!permitted) {
        expect(
          screen.queryByRole("button", { name: "Excluir item" }),
        ).toBeNull();
        return;
      }
      fireEvent.click(screen.getByRole("button", { name: "Excluir item" }));
      expect(transport.preview).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Estabelecimento" }));
      fireEvent.click(
        screen.getByRole("button", { name: "Confirmar exclusão" }),
      );
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "Salvar alterações" }),
        ).toBeTruthy(),
      );
      expect(transport.write).not.toHaveBeenCalled();
      expect(
        screen.getByRole("button", { name: "Editar Outro produto" }),
      ).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", { name: "Salvar alterações" }),
      );
      await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
      expect(transport.write.mock.calls[0][1].reason).toBe(
        "Solicitado por: Estabelecimento",
      );
      expect(transport.write.mock.calls[0][1].input.lines).toEqual([
        expect.objectContaining({ key: "misto", quantity: 0 }),
        expect.objectContaining({
          key: "other",
          quantity: 1,
          note: base.items[0].note,
        }),
      ]);
    },
  );
  it("produto configurado exclui pela revisão sem abrir outro editor de quantidade", async () => {
    const current = {
      ...base,
      canSaveDirect: true,
      canRemoveItems: true,
      items: [
        { ...base.items[0], configuration: { saleUnit: "unidade" } },
        { ...base.items[0], key: "other", name: "Outro produto" },
      ],
    };
    transport.read.mockImplementation((name: string) =>
      name === "catalog/list:listProducts" ? [] : current,
    );
    render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={current as never}
        current={current as never}
        initialItemKey="misto"
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Remover Misto quente" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Salvar alterações" }),
      ).toBeTruthy(),
    );
    expect(screen.queryByLabelText("Quantidade")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Editar Outro produto" }),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC499 último item mantém escolha obrigatória antes de revisar o cancelamento", () => {
    const current = {
      ...base,
      canSaveDirect: true,
      canRemoveItems: true,
      canCancelDirect: true,
    };
    render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={current as never}
        current={current as never}
        initialItemKey="misto"
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Excluir item" }));
    expect(screen.queryByLabelText("Motivo do cancelamento")).toBeNull();
    expect(
      (
        screen.getByRole("button", {
          name: "Confirmar cancelamento",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(transport.preview).not.toHaveBeenCalled();
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("DEC502 remoção direta pelo menu", () => {
  function mount(count = 2, permitted = true, inCard = false, direct = true) {
    const current = {
      ...base,
      canSaveDirect: true,
      canRemoveItems: permitted,
      canRemoveDirect: direct,
      canCancelDirect: permitted,
      items: Array.from({ length: count }, (_, i) => ({
        ...base.items[0],
        key: `quick-${i}`,
        name: `Produto ${i}`,
        quantity: 1,
      })),
    };
    transport.read.mockImplementation((name: string) =>
      name === "catalog/list:listProducts" ? [] : current,
    );
    transport.write.mockResolvedValue({
      id: "quick",
      state: "approved",
      version: 2,
    });
    const close = vi.fn();
    const editor = (
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={current as never}
        current={current as never}
        initialAction="remove"
        onClose={close}
      />
    );
    render(
      inCard ? (
        <OrderSummaryCard
          operational
          counterSheet
          revealDetails
          title="Pedido"
          heading="Cliente"
          orderItems={editor}
        />
      ) : (
        editor
      ),
    );
    return close;
  }
  it("seleção quadrada de um ativo abre a pergunta sem configurar ou gravar; cancelar retorna", () => {
    mount();
    const pick = screen.getByRole("button", {
      name: "Selecionar Produto 0 para remoção",
    });
    expect(pick.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(pick);
    expect(pick.getAttribute("aria-pressed")).toBe("true");
    expect(
      screen.getByRole("dialog", { name: "Excluir este item?" }),
    ).toBeTruthy();
    expect(screen.queryByTestId("configured-header")).toBeNull();
    expect(transport.preview).not.toHaveBeenCalled();
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(
      screen.queryByRole("dialog", { name: "Excluir este item?" }),
    ).toBeNull();
    expect(pick.getAttribute("aria-pressed")).toBe("false");
  });
  it("grava na confirmação, conserva os demais itens e retorna ao contexto sem revisão", async () => {
    const close = mount(2, true, true);
    fireEvent.click(
      screen.getByRole("button", { name: "Selecionar Produto 0 para remoção" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(transport.preview).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog", { name: "Editar pedido" })).toBeNull();
    expect(transport.write).toHaveBeenCalledOnce();
    expect(transport.write.mock.calls[0][1]).toEqual(
      expect.objectContaining({
        reason: "Solicitado por: Cliente",
        input: expect.objectContaining({
          lines: [
            expect.objectContaining({ key: "quick-0", quantity: 0 }),
            expect.objectContaining({ key: "quick-1", quantity: 1 }),
          ],
        }),
      }),
    );
    expect(transport.capture).toHaveBeenCalledWith("quick-0", ["quick-1"]);
    expect(transport.restore).toHaveBeenCalledOnce();
    expect(transport.reveal).not.toHaveBeenCalled();
  });
  it("solicitação pendente não restaura exclusão nem antecipa o preparo", async () => {
    const close = mount(2, true, true, false);
    transport.write.mockResolvedValue({
      id: "quick",
      state: "pending",
      version: 2,
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Selecionar Produto 0 para remoção" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Estabelecimento" }));
    fireEvent.click(screen.getByRole("button", { name: "Solicitar exclusão" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(transport.preview).not.toHaveBeenCalled();
    expect(transport.write).toHaveBeenCalledOnce();
    expect(transport.write.mock.calls[0][1].responsibleId).toBeUndefined();
    expect(transport.info).toHaveBeenCalledWith(
      "Exclusão enviada para autorização.",
    );
    expect(transport.restore).not.toHaveBeenCalled();
    expect(transport.reveal).not.toHaveBeenCalled();
  });
  it("erro conserva solicitante e retry reaproveita a operação sem gravar duas vezes no clique repetido", async () => {
    const close = mount(2, true, true);
    transport.write.mockRejectedValueOnce(new Error("network"));
    fireEvent.click(
      screen.getByRole("button", { name: "Selecionar Produto 0 para remoção" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    const confirm = screen.getByRole("button", { name: "Confirmar exclusão" });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() =>
      expect(transport.feedback).toHaveBeenCalledWith(
        expect.objectContaining({ kind: "error" }),
      ),
    );
    expect(transport.write).toHaveBeenCalledOnce();
    expect(close).not.toHaveBeenCalled();
    expect(transport.restore).not.toHaveBeenCalled();
    expect(
      screen
        .getByRole("button", { name: "Cliente" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(confirm);
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(transport.write).toHaveBeenCalledTimes(2);
    expect(transport.write.mock.calls[0]).toEqual(
      transport.write.mock.calls[1],
    );
    expect(transport.preview).not.toHaveBeenCalled();
    expect(transport.restore).toHaveBeenCalledOnce();
  });
  it.each(["rejected", "unknown"])(
    "resultado %s não fecha como sucesso",
    async (state) => {
      const close = mount();
      transport.write.mockResolvedValue({ id: "quick", state, version: 2 });
      fireEvent.click(
        screen.getByRole("button", {
          name: "Selecionar Produto 0 para remoção",
        }),
      );
      fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
      fireEvent.click(
        screen.getByRole("button", { name: "Confirmar exclusão" }),
      );
      await waitFor(() =>
        expect(transport.feedback).toHaveBeenCalledWith(
          expect.objectContaining({ kind: "error" }),
        ),
      );
      expect(close).not.toHaveBeenCalled();
      expect(transport.success).not.toHaveBeenCalled();
    },
  );
  it("o único item segue direto à confirmação vigente, sem lista intermediária", async () => {
    mount(1);
    expect(screen.queryByRole("dialog", { name: "Remover item" })).toBeNull();
    expect(
      screen.getByRole("dialog", { name: "Cancelar este pedido?" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Estabelecimento" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar cancelamento" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.preview).not.toHaveBeenCalled();
  });
  it("não permite selecionar sem permissão", () => {
    mount(2, false);
    for (const button of screen.getAllByRole("button", {
      name: /Selecionar Produto/,
    }))
      expect(button.hasAttribute("disabled")).toBe(true);
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("DEC499 revisão e histórico da exclusão", () => {
  function mount(count = 3) {
    const current = {
      ...base,
      canSaveDirect: true,
      canRemoveItems: true,
      canCancelDirect: true,
      items: Array.from({ length: count }, (_, index) => ({
        ...base.items[0],
        key: index === 0 ? "misto" : `item-${index}`,
        name: index === 0 ? "Misto quente" : `Produto ${index}`,
        configuration: { saleUnit: "unidade" },
      })),
    };
    transport.read.mockImplementation((name: string) =>
      name === "catalog/list:listProducts" ? [] : current,
    );
    transport.write.mockResolvedValue({
      id: "removal",
      version: 2,
      state: "approved",
    });
    render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={current as never}
        current={current as never}
        initialItemKey="misto"
        onClose={vi.fn()}
      />,
    );
  }
  it("cancelar a pergunta preserva a edição e não consulta nem grava", () => {
    mount();
    fireEvent.click(
      screen.getByRole("button", { name: "Remover Misto quente" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.getByTestId("configured-header")).toBeTruthy();
    expect(transport.preview).not.toHaveBeenCalled();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("falha de prévia mantém escolha e nenhuma exclusão é salva antecipadamente", async () => {
    mount();
    transport.preview.mockRejectedValueOnce(new ConvexError("change_conflict"));
    fireEvent.click(
      screen.getByRole("button", { name: "Remover Misto quente" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
    await waitFor(() =>
      expect(transport.feedback).toHaveBeenCalledWith(
        expect.objectContaining({ kind: "error" }),
      ),
    );
    expect(
      screen
        .getByRole("button", { name: "Cliente" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
    await screen.findByRole("button", { name: "Editar Produto 1" });
    expect(transport.preview).toHaveBeenCalledTimes(2);
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("exclusões com origens diferentes registram ambas na gravação final", async () => {
    mount();
    fireEvent.click(
      screen.getByRole("button", { name: "Remover Misto quente" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Editar Produto 1" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Remover Produto 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Estabelecimento" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
    await screen.findByRole("button", { name: "Editar Produto 2" });
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0][1]).toEqual(
      expect.objectContaining({
        reason: "Solicitado por: Cliente e Estabelecimento",
        expectedFingerprint: "original",
        input: expect.objectContaining({
          lines: [
            expect.objectContaining({
              key: "misto",
              quantity: 0,
              note: "Sem tomate",
            }),
            expect.objectContaining({ key: "item-1", quantity: 0 }),
            expect.objectContaining({ key: "item-2", quantity: 1 }),
          ],
        }),
      }),
    );
  });
  it("DEC500 último item grava cancelamento na confirmação única", async () => {
    mount(1);
    fireEvent.click(
      screen.getByRole("button", { name: "Remover Misto quente" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    fireEvent.click(screen.getByRole("button", { name: "Estabelecimento" }));
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar cancelamento" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0][1].reason).toBe(
      "Solicitado por: Estabelecimento",
    );
    expect(transport.write.mock.calls[0][1].input.lines[0]).toEqual(
      expect.objectContaining({
        key: "misto",
        quantity: 0,
        note: "Sem tomate",
      }),
    );
    expect(transport.preview).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("dialog", { name: "Cancelar pedido" }),
    ).toBeNull();
  });
  it("DEC500 falha mantém escolha e retry repete payload sem revisão intermediária", async () => {
    mount(1);
    transport.write.mockRejectedValueOnce(new Error("network"));
    fireEvent.click(
      screen.getByRole("button", { name: "Remover Misto quente" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    const confirm = screen.getByRole("button", {
      name: "Confirmar cancelamento",
    });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() =>
      expect(transport.feedback).toHaveBeenCalledWith(
        expect.objectContaining({ kind: "error" }),
      ),
    );
    expect(transport.write).toHaveBeenCalledOnce();
    expect(
      screen
        .getByRole("button", { name: "Cliente" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      screen.queryByRole("dialog", { name: "Cancelar pedido" }),
    ).toBeNull();
    await waitFor(() =>
      expect((confirm as HTMLButtonElement).disabled).toBe(false),
    );
    fireEvent.click(confirm);
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[1]).toEqual(
      transport.write.mock.calls[0],
    );
    expect(transport.preview).not.toHaveBeenCalled();
  });
  it("DEC500 fecha a origem quando a consulta desmonta o editor antes da resposta", async () => {
    const current = {
      ...base,
      canSaveDirect: true,
      canRemoveItems: true,
      canCancelDirect: true,
      items: [{ ...base.items[0], configuration: { saleUnit: "unidade" } }],
    };
    let finish!: (value: unknown) => void;
    const close = vi.fn();
    transport.write.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const view = render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={current as never}
        current={current as never}
        initialItemKey="misto"
        onClose={close}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Remover Misto quente" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar cancelamento" }),
    );
    expect(close).not.toHaveBeenCalled();
    expect(transport.write).toHaveBeenCalledOnce();
    view.unmount();
    finish({ id: "cancelled", state: "approved", version: 2 });
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
  });
  it("DEC500 cancelamento do último conserva origens das exclusões anteriores", async () => {
    mount(2);
    fireEvent.click(
      screen.getByRole("button", { name: "Remover Misto quente" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Editar Produto 1" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Remover Produto 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Estabelecimento" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar cancelamento" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.preview).toHaveBeenCalledOnce();
    expect(transport.write.mock.calls[0][1].reason).toBe(
      "Solicitado por: Cliente e Estabelecimento",
    );
    expect(
      transport.write.mock.calls[0][1].input.lines.every(
        (line: { quantity: number }) => line.quantity === 0,
      ),
    ).toBe(true);
  });
});

describe("DEC351 encaminhamento do cancelamento", () => {
  it.each([false, true])(
    "DEC444 edição direta usa preço automático e dispensa aprovador, noite=%s",
    async (night) => {
      const current = {
        ...base,
        canSaveDirect: true,
        automaticPrices: true,
        canCancelDirect: true,
      };
      transport.write.mockResolvedValue({
        id: "direct",
        state: "approved",
        version: 2,
      });
      const close = vi.fn();
      render(
        <div className={night ? "dark" : ""}>
          <OrderChangeEditor
            scope={scope}
            order={order}
            initial={current as never}
            current={current as never}
            onClose={close}
          />
        </div>,
      );
      expect(screen.queryByLabelText("Preço unitário")).toBeNull();
      expect(screen.queryByText("Responsável pelo cancelamento")).toBeNull();
      fireEvent.change(screen.getByLabelText("Quantidade"), {
        target: { value: "2" },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Salvar alterações" }),
      );
      await waitFor(() => expect(close).toHaveBeenCalledOnce());
      expect(transport.info).not.toHaveBeenCalledWith(
        expect.stringContaining("autorização"),
      );
      expect(transport.write).toHaveBeenCalledWith(
        "operations/changes:save",
        expect.objectContaining({
          input: expect.objectContaining({
            lines: [expect.objectContaining({ quantity: 2, unitCents: 1200 })],
          }),
        }),
      );
    },
  );
  it("mudança do padrão durante preenchimento não troca o responsável já apresentado", async () => {
    const close = vi.fn();
    const tree = () => (
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={base as never}
        current={base as never}
        cancelAllInitially
        onClose={close}
      />
    );
    const rendered = render(tree());
    fireEvent.change(screen.getByLabelText("Motivo do cancelamento"), {
      target: { value: "Cliente desistiu" },
    });
    transport.routingDefault = "owner-351";
    rendered.rerender(tree());
    expect(
      (
        screen.getByLabelText(
          "Responsável pelo cancelamento",
        ) as HTMLSelectElement
      ).value,
    ).toBe("manager-351");
    fireEvent.click(
      screen.getByRole("button", { name: "Solicitar cancelamento" }),
    );
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(transport.write).toHaveBeenCalledWith(
      "operations/changes:save",
      expect.objectContaining({ responsibleId: "manager-351" }),
    );
  });
  it.each([false, true])(
    "realça motivo após responsável e confirma próprio cancelamento, noite=%s",
    async (dark) => {
      transport.routingActor = "manager-351";
      transport.routingManager = true;
      transport.write.mockResolvedValue({
        id: "change",
        version: 2,
        state: "approved",
      });
      const close = vi.fn();
      const rendered = render(
        <div className={dark ? "dark" : ""}>
          <OrderChangeEditor
            scope={scope}
            order={order}
            initial={base as never}
            current={base as never}
            cancelAllInitially
            onClose={close}
          />
        </div>,
      );
      const responsible = screen.getByLabelText(
          "Responsável pelo cancelamento",
        ),
        reason = screen.getByLabelText("Motivo do cancelamento");
      expect(screen.getByText("Valor do pedido: R$ 15,00")).toBeTruthy();
      expect(getTotal("R$ 0,00")).toBeTruthy();
      expect(
        responsible.compareDocumentPosition(reason) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      const highlighted = rendered.container.querySelector(
        "[data-cancellation-reason]",
      )!;
      expect(highlighted.className).toContain("bg-[#fff1e8]");
      expect(highlighted.className).toContain(
        "dark:bg-[var(--surface-expanded)]",
      );
      fireEvent.change(reason, { target: { value: "Cliente desistiu" } });
      fireEvent.click(screen.getByRole("button", { name: "Cancelar pedido" }));
      await waitFor(() => expect(close).toHaveBeenCalledOnce());
      expect(transport.write).toHaveBeenCalledWith(
        "operations/changes:save",
        expect.objectContaining({
          responsibleId: "manager-351",
          reason: "Cliente desistiu",
        }),
      );
      expect(transport.feedback).toHaveBeenCalledWith({
        kind: "success",
        message: "Pedido cancelado.",
      });
      expect(transport.info).not.toHaveBeenCalled();
    },
  );
  it("encaminha para pessoa escolhida e mantém rascunho no erro", async () => {
    transport.write.mockRejectedValue(
      new ConvexError("cancellation_responsible_unavailable"),
    );
    const close = vi.fn();
    render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={base as never}
        current={base as never}
        cancelAllInitially
        onClose={close}
      />,
    );
    fireEvent.change(screen.getByLabelText("Responsável pelo cancelamento"), {
      target: { value: "owner-351" },
    });
    fireEvent.change(screen.getByLabelText("Motivo do cancelamento"), {
      target: { value: "Cliente desistiu" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Solicitar cancelamento" }),
    );
    await waitFor(() =>
      expect(transport.feedback).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: "error",
          message: expect.stringContaining("Responsável indisponível"),
        }),
      ),
    );
    expect(close).not.toHaveBeenCalled();
    expect(
      (screen.getByLabelText("Motivo do cancelamento") as HTMLInputElement)
        .value,
    ).toBe("Cliente desistiu");
    expect(transport.write).toHaveBeenCalledWith(
      "operations/changes:save",
      expect.objectContaining({ responsibleId: "owner-351" }),
    );
  });
});

describe("DEC-348: detalhes independentes no histórico de alterações", () => {
  it("mantém resultado/autor/hora visíveis e expande cada registro com o destaque canônico", () => {
    const second = {
      ...historyChange,
      _id: "second-history-change",
      state: "rejected",
      reason: "Segundo motivo registrado",
      requested: { ...fact, at: fact.at + 120_000 },
      decided: { ...historyChange.decided, at: fact.at + 180_000 },
      decisionNote: "Segunda decisão registrada",
      previousTotalCents: 1500,
      totalCents: 1500,
      items: [{ ...base.items[0], note: "Segunda observação registrada" }],
    };
    transport.read.mockReturnValue({
      ...base,
      changes: [historyChange, second],
    });
    render(<OrderChangeHistory scope={scope} order={order} />);
    const [secondRecord, firstRecord] = screen.getAllByRole("article");
    const first = within(firstRecord);
    const next = within(secondRecord);
    expect(first.getByText("Pedido atualizado")).toBeTruthy();
    expect(next.getByText("Alteração recusada")).toBeTruthy();
    expect(first.getByText("Gerente")).toBeTruthy();
    expect(next.getByText("Gerente")).toBeTruthy();
    expect(firstRecord.querySelector("time")?.dateTime).toBe(
      new Date(historyChange.decided.at).toISOString(),
    );
    expect(secondRecord.querySelector("time")?.dateTime).toBe(
      new Date(second.decided.at).toISOString(),
    );
    expect(first.queryByText("R$ 15,00 → R$ 27,00")).toBeNull();
    expect(next.queryByText(/→/)).toBeNull();
    expect(first.queryByText(/Observação registrada/)).toBeNull();
    expect(next.queryByText(/Segunda observação registrada/)).toBeNull();
    expect(first.queryByText(/Gerente ·/)).toBeNull();
    const firstChevron = first.getByRole("button", {
      name: "Pedido atualizado",
    });
    const nextChevron = next.getByRole("button", {
      name: "Alteração recusada",
    });
    expect(screen.queryByText("Ver alteração")).toBeNull();
    expect(firstChevron.getAttribute("aria-expanded")).toBe("false");
    expect(nextChevron.getAttribute("aria-expanded")).toBe("false");
    expect(firstChevron.getAttribute("aria-controls")).not.toBe(
      nextChevron.getAttribute("aria-controls"),
    );
    fireEvent.click(firstChevron);
    const expanded = firstChevron.closest("section")!;
    expect(expanded.getAttribute("data-order-section-open")).toBe("true");
    expect(expanded.classList.contains("bg-[#fff1e8]")).toBe(true);
    expect(
      expanded.classList.contains("dark:bg-[var(--surface-expanded)]"),
    ).toBe(true);
    expect(
      first.getByText(/02 un\. Misto quente.*Observação registrada/),
    ).toBeTruthy();
    const items = first.getByText("Itens após a alteração · Misto quente");
    const total = first.getByText("R$ 15,00 → R$ 27,00");
    expect(
      items.compareDocumentPosition(total) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      first.getByText(
        `Atendente · ${new Date(fact.at).toLocaleString("pt-BR")}`,
      ),
    ).toBeTruthy();
    expect(
      first.getByText("Motivo: Registro anterior preservado"),
    ).toBeTruthy();
    expect(first.getByText(/Gerente ·.*Autorização registrada/)).toBeTruthy();
    expect(next.queryByText(/Segunda observação registrada/)).toBeNull();
    fireEvent.click(nextChevron);
    expect(next.queryByText(/→/)).toBeNull();
    expect(next.getByText(/Segunda observação registrada/)).toBeTruthy();
    fireEvent.click(firstChevron);
    expect(first.queryByText(/Observação registrada/)).toBeNull();
    expect(first.getByText("Pedido atualizado")).toBeTruthy();
    expect(nextChevron.getAttribute("aria-expanded")).toBe("true");
    expect(next.getByText(/Segunda decisão registrada/)).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("preserva a ficha configurada registrada, suas escolhas e observação ao expandir", () => {
    const configuration: BagResolvedItem = {
      itemKey: "misto",
      productId: "product" as never,
      productKey: "misto",
      name: "Misto quente registrado",
      saleUnit: "unidade",
      description: "Pão, queijo e tomate registrados",
      categoryId: "category" as never,
      categoryName: "Lanches",
      productVersion: "1",
      categoryVersion: "1",
      origin: "produzido",
      productionSector: "cozinha",
      documentVersion: null,
      availabilityVersion: null,
      quantity: 2,
      note: "Nota da configuração registrada",
      option: null,
      legacySizeLabel: "Grande",
      baseCents: 1000,
      unitCents: 1200,
      totalCents: 2400,
      upgrade: null,
      complements: [
        {
          groupId: "removals" as never,
          groupKey: "removals",
          groupName: "Retiradas",
          itemId: "tomato" as never,
          itemKey: "tomato",
          name: "Tomate",
          quantity: 1,
          scope: "product",
          operation: "removal",
          unitCents: 0,
          groupVersion: "1",
          itemVersion: "1",
          linkVersion: "1",
        },
        {
          groupId: "additions" as never,
          groupKey: "additions",
          groupName: "Adicionais",
          itemId: "cheese" as never,
          itemKey: "cheese",
          name: "Queijo extra",
          quantity: 1,
          scope: "product",
          operation: "addition",
          unitCents: 200,
          groupVersion: "1",
          itemVersion: "1",
          linkVersion: "1",
        },
      ],
      pizza: null,
    };
    transport.read.mockReturnValue({
      ...base,
      changes: [
        {
          ...historyChange,
          items: [{ ...historyChange.items[0], configuration }],
        },
      ],
    });
    render(<OrderChangeHistory scope={scope} order={order} />);
    expect(
      screen.queryByRole("heading", { name: configuration.name }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pedido atualizado" }));
    expect(
      screen.getByRole("heading", { name: configuration.name }),
    ).toBeTruthy();
    expect(screen.getByText("02 un.")).toBeTruthy();
    expect(screen.getByLabelText("Subtotal do item").textContent).toBe(
      (configuration.totalCents / 100).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      }),
    );
    expect(
      screen.getByText(configuration.description, { exact: false }),
    ).toBeTruthy();
    expect(screen.getByText(/Grande/)).toBeTruthy();
    expect(screen.getByText(/Sem tomate/)).toBeTruthy();
    expect(screen.getByText(/Queijo extra/)).toBeTruthy();
    expect(screen.getByText(configuration.note, { exact: false })).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("preserva leitura integral da decisão administrativa sem compactar ou esconder valores iguais", () => {
    transport.read.mockReturnValue({
      ...base,
      changes: [
        { ...historyChange, totalCents: historyChange.previousTotalCents },
      ],
    });
    render(<OrderChanges scope={scope} order={order} />);
    expect(screen.queryByRole("button", { name: /^Ver alteração/ })).toBeNull();
    const items = screen.getByText("Itens após a alteração · Misto quente");
    const total = screen.getByText(/Total do pedido/);
    expect(total.textContent).toMatch(/Total do pedido · R\$\s15,00/);
    expect(
      items.compareDocumentPosition(total) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText(/Observação registrada/)).toBeTruthy();
    expect(screen.getByText(/Gerente ·.*Autorização registrada/)).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it.each([false, true])(
    "autorização mantém permissão e retentativa fora dos detalhes recolhidos: autorizado=%s",
    async (canAuthorize) => {
      const change = {
        ...historyChange,
        state: "pending",
        decided: undefined,
        decisionNote: "",
      };
      transport.read.mockReturnValue({
        ...base,
        changes: [change],
        canAuthorize,
      });
      render(<OrderChangeHistory scope={scope} order={order} />);
      const chevron = screen.getByRole("button", {
        name: "Autorização pendente",
      });
      expect(chevron.getAttribute("aria-expanded")).toBe("false");
      if (!canAuthorize) {
        expect(
          screen.queryByRole("button", { name: "Autorizar alteração" }),
        ).toBeNull();
        expect(
          screen.queryByRole("button", { name: "Recusar alteração" }),
        ).toBeNull();
        expect(transport.write).not.toHaveBeenCalled();
        return;
      }
      const approve = screen.getByRole("button", {
        name: "Autorizar alteração",
      });
      expect(approve.closest("section")).toBeNull();
      expect(screen.queryByLabelText("Motivo / observação")).toBeNull();
      transport.write.mockRejectedValueOnce(new Error("offline"));
      fireEvent.click(approve);
      await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
      expect(chevron.getAttribute("aria-expanded")).toBe("false");
      expect(screen.queryByText(/Observação registrada/)).toBeNull();
      fireEvent.click(approve);
      await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
      expect(transport.write.mock.calls[0][0]).toBe(
        "operations/changes:decide",
      );
      expect(transport.write.mock.calls[0][1]).toEqual(
        transport.write.mock.calls[1][1],
      );
      expect(transport.write.mock.calls[1][1]).toMatchObject({
        ...scope,
        id: change._id,
        expectedVersion: change.version,
        approve: true,
        note: "",
      });
      expect(transport.success).not.toHaveBeenCalled();
    },
  );
});

describe("DEC-350: ações contextuais de uma solicitação de cancelamento", () => {
  const cancellation = {
    ...historyChange,
    _id: "cancellation-decision",
    state: "pending",
    decided: undefined,
    decisionNote: "",
    cancelAll: true,
    reason: "Cliente desistiu",
    totalCents: 0,
    items: [{ ...historyChange.items[0], quantity: 0 }],
  };
  it("wrapper não oferece ação a pedido parcial ou unidade/permissão sem autorização", () => {
    const view = render(
      <OrderCancellationDecision
        scope={scope}
        change={historyChange as never}
        canAuthorize
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
    view.rerender(
      <OrderCancellationDecision
        scope={{ ...scope, unit: "filial" }}
        change={cancellation as never}
        canAuthorize
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
    view.rerender(
      <OrderCancellationDecision
        scope={scope}
        change={cancellation as never}
        canAuthorize={false}
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByLabelText("Motivo / observação")).toBeNull();
    expect(transport.read).not.toHaveBeenCalled();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("reutiliza versão/id/nonce e comunica busy somente no envio/finally sem renderizar a proposta zerada", async () => {
    const busy = vi.fn();
    transport.write.mockRejectedValueOnce(new Error("offline"));
    render(
      <OrderCancellationDecision
        scope={scope}
        change={cancellation as never}
        canAuthorize
        onBusyChange={busy}
      />,
    );
    expect(screen.queryByRole("article")).toBeNull();
    expect(screen.queryByText(/0 ×/)).toBeNull();
    expect(transport.read).not.toHaveBeenCalled();
    const refuse = screen.getByRole("button", { name: "Recusar" });
    fireEvent.change(screen.getByLabelText("Motivo / observação"), {
      target: { value: "Cancelamento recusado pelo gerente" },
    });
    fireEvent.click(refuse);
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(busy.mock.calls.map(([value]) => value)).toEqual([true, false]);
    expect(
      (screen.getByLabelText("Motivo / observação") as HTMLInputElement).value,
    ).toBe("Cancelamento recusado pelo gerente");
    fireEvent.click(refuse);
    await waitFor(() =>
      expect(busy.mock.calls.map(([value]) => value)).toEqual([
        true,
        false,
        true,
        false,
      ]),
    );
    expect(transport.write.mock.calls[1]).toEqual(
      transport.write.mock.calls[0],
    );
    expect(transport.write.mock.calls[0]).toEqual([
      "operations/changes:decide",
      expect.objectContaining({
        ...scope,
        id: cancellation._id,
        expectedVersion: cancellation.version,
        approve: false,
        note: "Cancelamento recusado pelo gerente",
        operationId: expect.stringMatching(/^[a-f0-9]{64}$/),
      }),
    ]);
    expect(transport.success).not.toHaveBeenCalled();
    expect(transport.info).not.toHaveBeenCalled();
  });
});

describe("DEC-340: edição de configuração e peso preserva o protocolo de autorização", () => {
  it("DEC-343: pedido com um produto abre a ficha diretamente e voltar não salva", () => {
    const configured = {
      ...base,
      items: [{ ...base.items[0], configuration: { saleUnit: "unidade" } }],
    };
    transport.read.mockImplementation((name: string) =>
      name === "catalog/list:listProducts" ? [] : configured,
    );
    render(<OrderChanges scope={scope} order={order} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    expect(screen.queryByLabelText("Quantidade")).toBeNull();
    expect(screen.queryByLabelText("Motivo do cancelamento")).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancelar item" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Salvar configuração de teste" }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar da ficha de teste" }),
    );
    expect(
      screen.queryByRole("button", { name: "Salvar configuração de teste" }),
    ).toBeNull();
    expect(screen.queryByLabelText("Motivo do cancelamento")).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("editar observação e quantidade existentes não consulta catálogo público e funciona com ele indisponível", async () => {
    transport.read.mockImplementation((name: string) => {
      if (name === "catalog/list:listProducts")
        throw new Error("public catalogue timed out");
      return base;
    });
    render(<OrderChanges scope={scope} order={order} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    fireEvent.change(screen.getByLabelText("Quantidade"), {
      target: { value: "2" },
    });
    fireEvent.change(screen.getByLabelText("Observação"), {
      target: { value: "Bem passado" },
    });
    expect(screen.queryByLabelText("Motivo do cancelamento")).toBeNull();
    expect(screen.getByText(/24,00/)).toBeTruthy();
    expect(screen.queryByText(/Valor do pedido:/)).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Solicitar alteração" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "catalog/list:listProducts",
      ),
    ).toBe(false);
    expect(transport.write.mock.calls[0][1].input.lines).toEqual([
      { key: "misto", quantity: 2, unitCents: 1200, note: "Bem passado" },
    ]);
  });
  it("DEC478 inclusão recebe o kg factual da prévia sem depender da chegada do catálogo público", async () => {
    transport.pickerInput = {
      itemKey: "weight-new",
      productKey: "weight",
      quantity: 0.001,
      optionKey: null,
      legacySizeIndex: null,
      complements: [],
      upgradeKey: null,
      note: "Pesado",
      expectedUnitCents: 500,
      pizza: null,
    };
    transport.read.mockImplementation((name) =>
      name === "catalog/list:listProducts" ? undefined : base,
    );
    transport.preview.mockImplementation(async (_name, args) => ({
      fingerprint: args.expectedFingerprint,
      totalCents: 1501,
      subtotalCents: 1201,
      deliveryCents: 300,
      discountCents: 0,
      items: [
        ...base.items,
        {
          key: args.input.additions[0].itemKey,
          name: "Produto por kg",
          quantity: 0.001,
          unitCents: 500,
          note: "Pesado",
          saleUnit: "kg",
          configuration: { saleUnit: "kg" },
        },
      ],
    }));
    render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={base as never}
        current={base as never}
        initialAction="add"
        onClose={vi.fn()}
      />,
    );
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "catalog/list:listProducts",
      ),
    ).toBe(false);
    fireEvent.click(
      screen.getByRole("button", { name: "Incluir produto de teste" }),
    );
    expect(screen.queryByLabelText("Preço unitário")).toBeNull();
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0][1].input.additions).toMatchObject([
      { productKey: "weight", quantity: 0.001 },
    ]);
  });
  it("DEC-343: salvar escolhas persiste a mesma linha completa em uma única solicitação", async () => {
    const configured = {
      ...base,
      items: [
        {
          ...base.items[0],
          productId: "burger",
          configuration: { saleUnit: "unidade" },
        },
      ],
    };
    transport.read.mockImplementation((name: string) =>
      name === "catalog/list:listProducts"
        ? [
            {
              _id: "burger",
              documentKey: "burger-key",
              name: "Hambúrguer",
              saleUnit: "unidade",
            },
          ]
        : configured,
    );
    transport.editorInput = {
      itemKey: "misto",
      productKey: "burger-key",
      quantity: 2,
      optionKey: "size",
      legacySizeIndex: null,
      complements: [
        { key: "without-onion", quantity: 1 },
        { key: "cheese", quantity: 2 },
      ],
      upgradeKey: "upgrade",
      note: "Nova observação",
      expectedUnitCents: 1800,
      pizza: null,
    };
    transport.editorName = "Hambúrguer configurado";
    render(<OrderChanges scope={scope} order={order} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Salvar configuração de teste" }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Salvar configuração de teste" }),
      ).toBeNull(),
    );
    expect(transport.write).toHaveBeenCalledOnce();
    expect(transport.write.mock.calls[0][0]).toBe("operations/changes:save");
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "catalog/list:listProducts",
      ),
    ).toBe(false);
    expect(screen.queryByLabelText("Motivo do cancelamento")).toBeNull();
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0][1].input).toMatchObject({
      lines: [
        {
          key: "misto",
          quantity: 2,
          unitCents: 1800,
          note: "Nova observação",
          configurationInput: {
            ...transport.editorInput,
            quantity: 2,
            note: "Nova observação",
          },
        },
      ],
      additions: [],
      additionPrices: [],
    });
  });
  it("gramas usam vírgula, total canônico e unidade projetada mesmo sem produto público/configuração", async () => {
    const weighted = {
      ...base,
      deliveryCents: 0,
      totalCents: 1,
      items: [
        {
          ...base.items[0],
          productId: "weight",
          quantity: 0.001,
          unitCents: 500,
          saleUnit: "kg",
        },
      ],
    };
    transport.read.mockImplementation((name: string) =>
      name === "catalog/list:listProducts" ? [] : weighted,
    );
    render(<OrderChanges scope={scope} order={order} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    expect(screen.getByLabelText("Quantidade").getAttribute("inputmode")).toBe(
      "decimal",
    );
    expect(screen.queryByRole("button", { name: "Editar produto" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Quantidade"), {
      target: { value: "0,0025" },
    });
    expect(screen.queryByLabelText("Motivo do cancelamento")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Solicitar alteração" }),
    );
    expect(transport.write).not.toHaveBeenCalled();
    expect(
      (
        screen.getByRole("button", {
          name: "Solicitar alteração",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.change(screen.getByLabelText("Quantidade"), {
      target: { value: "0,002" },
    });
    expect(screen.getByText(/0,01/)).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Solicitar alteração" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0][1].input.lines).toEqual([
      { key: "misto", quantity: 0.002, unitCents: 500, note: "Sem tomate" },
    ]);
  });
  it("mudança concorrente bloqueia a ficha aberta sem sobrescrever a linha ou enviar alteração", async () => {
    const configured = {
      ...base,
      items: [{ ...base.items[0], configuration: { saleUnit: "unidade" } }],
    };
    transport.read.mockImplementation((name: string) =>
      name === "catalog/list:listProducts" ? [] : configured,
    );
    transport.editorInput = {
      itemKey: "misto",
      productKey: "burger",
      quantity: 9,
      optionKey: null,
      legacySizeIndex: null,
      complements: [],
      upgradeKey: null,
      note: "Outra escolha",
      expectedUnitCents: 900,
      pizza: null,
    };
    const view = render(<OrderChanges scope={scope} order={order} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    transport.read.mockImplementation((name: string) =>
      name === "catalog/list:listProducts"
        ? []
        : { ...configured, fingerprint: "changed" },
    );
    view.rerender(<OrderChanges scope={scope} order={order} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Salvar configuração de teste" }),
    );
    await waitFor(() => expect(transport.editorError).toHaveBeenCalledOnce());
    expect(
      screen.getByRole("button", { name: "Salvar configuração de teste" }),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("revisar dados atuais habilita reconfiguração da nova chave sem reabrir todo o editor", async () => {
    const configured = {
      ...base,
      items: [
        { ...base.items[0], configuration: { saleUnit: "unidade" } },
        { ...base.items[0], key: "other", name: "Outro produto" },
      ],
    };
    transport.read.mockImplementation((name: string) =>
      name === "catalog/list:listProducts" ? [] : configured,
    );
    const view = render(<OrderChanges scope={scope} order={order} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    transport.read.mockImplementation((name: string) =>
      name === "catalog/list:listProducts"
        ? []
        : {
            ...configured,
            fingerprint: "new-work",
            items: [{ ...configured.items[0], key: "new-key" }],
          },
    );
    view.rerender(<OrderChanges scope={scope} order={order} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Revisar dados atuais" }),
    );
    const edit = await screen.findByRole("button", {
      name: "Editar Misto quente",
    });
    expect((edit as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(edit);
    expect(
      screen.getByRole("button", { name: "Salvar configuração de teste" }),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
});
afterEach(cleanup);
describe("DEC-353: valor original separado da projeção do cancelamento", () => {
  it.each([false, true])(
    "usa total factual com desconto e entrega e exige revisão concorrente, noite=%s",
    (dark) => {
      const initial = {
        ...base,
        totalCents: 3700,
        deliveryCents: 500,
        discountCents: 900,
        items: [{ ...base.items[0], unitCents: 4100 }],
      };
      const close = vi.fn();
      const editor = (current: typeof initial) => (
        <div className={dark ? "dark" : undefined}>
          <OrderChangeEditor
            scope={scope}
            order={order}
            initial={initial as never}
            current={current as never}
            cancelAllInitially
            onClose={close}
          />
        </div>
      );
      const { rerender } = render(editor(initial));
      expect(screen.getByText("Valor do pedido: R$ 37,00")).toBeTruthy();
      expect(getTotal("R$ 0,00")).toBeTruthy();
      fireEvent.change(screen.getByLabelText("Motivo do cancelamento"), {
        target: { value: "Cliente desistiu" },
      });
      rerender(
        editor({
          ...initial,
          fingerprint: "changed",
          totalCents: 4500,
          items: [{ ...base.items[0], unitCents: 4900 }],
        }),
      );
      expect(screen.getByText("Valor do pedido: R$ 45,00")).toBeTruthy();
      expect(screen.queryByText("Valor do pedido: R$ 37,00")).toBeNull();
      expect(
        screen.getByText("Pedido alterado. Revise antes de salvar."),
      ).toBeTruthy();
      expect(
        (
          screen.getByRole("button", {
            name: "Solicitar cancelamento",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true);
      expect(
        (screen.getByLabelText("Motivo do cancelamento") as HTMLInputElement)
          .value,
      ).toBe("Cliente desistiu");
      expect(transport.write).not.toHaveBeenCalled();
      expect(close).not.toHaveBeenCalled();
    },
  );
});
describe("DEC-280: proposta explícita e autorização no celular", () => {
  it("DEC-332: solicitar cancelamento usa a autorização existente, sem edição de preço ou inclusão", async () => {
    const close = vi.fn();
    render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={base as never}
        current={base as never}
        cancelAllInitially
        onClose={close}
      />,
    );
    expect(screen.queryByLabelText("Preço unitário")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Adicionar produto" }),
    ).toBeNull();
    expect(getTotal("R$ 0,00")).toBeTruthy();
    expect(screen.getByText("Valor do pedido: R$ 15,00")).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Motivo do cancelamento"), {
      target: { value: "Cliente solicitou cancelamento" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Solicitar cancelamento" }),
    );
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(transport.write).toHaveBeenCalledWith(
      "operations/changes:save",
      expect.objectContaining({
        order,
        expectedFingerprint: "original",
        reason: "Cliente solicitou cancelamento",
        input: {
          lines: [
            expect.objectContaining({
              key: "misto",
              quantity: 0,
              unitCents: 1200,
            }),
          ],
          additions: [],
          additionPrices: [],
        },
      }),
    );
  });
  it("DEC-332: esconde apenas o editor duplicado e preserva solicitações pendentes", () => {
    render(<OrderChanges scope={scope} order={order} hideEditAction />);
    expect(screen.queryByRole("button", { name: "Editar pedido" })).toBeNull();
    expect(
      screen.queryByRole("region", { name: "Alterações do pedido" }),
    ).toBeNull();
  });
  it("DEC478 inclusão conserva preço manual apenas no editor individual da proposta", async () => {
    const collective = {
      ...base,
      items: [...base.items, { ...base.items[0], key: "outro" }],
    };
    transport.read.mockImplementation((name) =>
      name === "catalog/list:listProducts"
        ? [
            {
              _id: "misto",
              documentKey: "misto",
              name: "Misto",
              saleUnit: "unidade",
            },
          ]
        : collective,
    );
    render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={collective as never}
        current={collective as never}
        onClose={vi.fn()}
      />,
    );
    const add = screen.getByRole("button", { name: "Adicionar produto" });
    const save = screen.getByRole("button", { name: "Solicitar alteração" });
    expect(add.closest("[data-order-card-action-row]")).toBe(
      save.closest("[data-order-card-action-row]"),
    );
    fireEvent.click(add);
    fireEvent.click(
      screen.getByRole("button", { name: "Incluir produto de teste" }),
    );
    const row = await screen.findByRole("button", { name: "Editar Misto" });
    expect(screen.queryByLabelText("Preço unitário")).toBeNull();
    fireEvent.click(row);
    changeManualPrice("8,50");
    transport.editorInput = {
      itemKey: "new",
      productKey: "misto",
      quantity: 1,
      optionKey: null,
      legacySizeIndex: null,
      complements: [],
      upgradeKey: null,
      note: "Sem tomate",
      expectedUnitCents: 900,
      pizza: null,
    };
    transport.editorName = "Misto";
    transport.editorConfigurationChanged = false;
    fireEvent.click(
      screen.getByRole("button", { name: "Salvar configuração de teste" }),
    );
    await waitFor(() => expect(getTotal("R$ 35,50")).toBeTruthy());
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Solicitar alteração" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0][1].input).toMatchObject({
      additions: [
        {
          productKey: "misto",
          note: "Sem tomate",
          itemKey: expect.stringMatching(/^addition:/),
        },
      ],
      additionPrices: [{ unitCents: 850 }],
    });
  });
  it("preço manual é solicitado sem motivo e sem aplicar otimisticamente", async () => {
    render(<OrderChanges scope={scope} order={order} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    changeManualPrice("15,50");
    expect(screen.queryByLabelText("Motivo do cancelamento")).toBeNull();
    expect(screen.getByText(/15,50/)).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Solicitar alteração" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0]).toEqual([
      "operations/changes:save",
      expect.objectContaining({
        order,
        expectedFingerprint: "original",
        reason: "",
        input: expect.objectContaining({
          lines: [
            { key: "misto", quantity: 1, unitCents: 1550, note: "Sem tomate" },
          ],
        }),
      }),
    ]);
    expect(transport.write.mock.calls[0][1].operationId).toMatch(
      /^[a-f0-9]{64}$/,
    );
  });
  it("falha de conexão conserva a edição e repete o mesmo identificador", async () => {
    transport.write.mockRejectedValueOnce(new Error("connection lost"));
    render(<OrderChanges scope={scope} order={order} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    changeManualPrice("15,00");
    expect(screen.queryByLabelText("Motivo do cancelamento")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Solicitar alteração" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Não foi possível salvar",
      ),
    );
    expect(openManualPrice().value).toBe("15,00");
    fireEvent.click(
      screen.getByRole("button", { name: "Cancelar" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Solicitar alteração" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[1][1]).toEqual(
      transport.write.mock.calls[0][1],
    );
  });
  it("mudança simultânea bloqueia envio até revisão explícita", async () => {
    const current = render(<OrderChanges scope={scope} order={order} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    changeManualPrice("15,00");
    transport.read.mockImplementation((name: string) =>
      name === "catalog/list:listProducts"
        ? []
        : { ...base, fingerprint: "updated" },
    );
    current.rerender(<OrderChanges scope={scope} order={order} />);
    expect(
      (
        screen.getByRole("button", {
          name: "Solicitar alteração",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Revisar dados atuais" }),
    );
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: "Ações do item",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
    expect(openManualPrice().value).toBe("15,00");
    fireEvent.click(
      screen.getByRole("button", { name: "Cancelar" }),
    );
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: "Solicitar alteração",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
  });
  it("equipe vê solicitação; proprietário autoriza com versão, erro mantém motivo", async () => {
    const change = {
      _id: "change",
      version: 1,
      state: "pending",
      reason: "Cliente solicitou",
      requested: fact,
      previousTotalCents: 1500,
      totalCents: 0,
      cancelAll: true,
      items: [{ ...base.items[0], quantity: 0 }],
    };
    transport.read.mockReturnValue({ ...base, changes: [change] });
    const current = render(<OrderChanges scope={scope} order={order} />);
    expect(
      screen.queryByRole("button", { name: "Aprovar cancelamento" }),
    ).toBeNull();
    transport.read.mockReturnValue({
      ...base,
      changes: [change],
      canAuthorize: true,
    });
    transport.write.mockRejectedValueOnce(new ConvexError("change_conflict"));
    current.rerender(<OrderChanges scope={scope} order={order} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Aprovar cancelamento" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Revise antes de salvar",
      ),
    );
    expect(transport.write.mock.calls[0]).toEqual([
      "operations/changes:decide",
      expect.objectContaining({
        id: "change",
        expectedVersion: 1,
        approve: true,
        note: "Cliente solicitou",
      }),
    ]);
  });
  it("cancelamento total remove itens e entrega do total previsto", async () => {
    render(<OrderChanges scope={scope} order={order} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar pedido" }));
    expect(getTotal("R$ 0,00")).toBeTruthy();
    expect(screen.getByText("Valor do pedido: R$ 15,00")).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Motivo do cancelamento")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Motivo do cancelamento"), {
      target: { value: "ab" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Solicitar cancelamento" }),
    );
    expect(screen.getByRole("alert").textContent).toContain("informe o motivo");
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Fechar aviso" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(
      screen.getByRole("dialog", { name: "Solicitar cancelamento" }),
    ).toBeTruthy();
    expect(
      (screen.getByLabelText("Motivo do cancelamento") as HTMLInputElement)
        .value,
    ).toBe("ab");
    expect(screen.getByLabelText("Responsável pelo cancelamento")).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("fila pré-aceite não abre conferência financeira indisponível", () => {
    transport.read.mockImplementation((name) =>
      name === "operations/changes:list"
        ? {
            page: [
              {
                _id: "change",
                order,
                number: "#000001",
                customer: "Cliente",
                previousTotalCents: 1500,
                totalCents: 1200,
                reason: "Cliente solicitou",
              },
            ],
            isDone: true,
            continueCursor: "",
          }
        : base,
    );
    render(<OrderChangesQueue scope={scope} />);
    fireEvent.click(screen.getByRole("button", { name: /Pedido #000001/ }));
    expect(screen.queryByText("Conferência financeira")).toBeNull();
  });
});

describe("DEC-342: edição e autorização normais sem motivo", () => {
  const pendingChange = (reason = "") => ({
    _id: "change-342",
    version: 1,
    state: "pending",
    reason,
    requested: fact,
    previousTotalCents: 1500,
    totalCents: 2700,
    cancelAll: false,
    items: [{ ...base.items[0], quantity: 2 }],
  });
  it.each(["", "Justificativa antiga preservada"])(
    "autoriza edição sem campo obrigatório e conserva histórico %j",
    async (reason) => {
      const change = pendingChange(reason);
      transport.read.mockReturnValue({
        ...base,
        changes: [change],
        canAuthorize: true,
      });
      render(<OrderChanges scope={scope} order={order} />);
      expect(screen.queryByLabelText("Motivo / observação")).toBeNull();
      if (reason) expect(screen.getByText(`Motivo: ${reason}`)).toBeTruthy();
      else expect(screen.queryByText(/^Motivo:/)).toBeNull();
      expect(
        screen.getByText(
          `Atendente · ${new Date(fact.at).toLocaleString("pt-BR")}`,
        ),
      ).toBeTruthy();
      const approve = screen.getByRole("button", {
        name: "Autorizar alteração",
      });
      expect((approve as HTMLButtonElement).disabled).toBe(false);
      fireEvent.click(approve);
      await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
      expect(transport.write.mock.calls[0]).toEqual([
        "operations/changes:decide",
        expect.objectContaining({
          id: change._id,
          expectedVersion: 1,
          approve: true,
          note: "",
        }),
      ]);
    },
  );
  it("recusa revela e foca o motivo, exige texto e preserva tentativa após falha", async () => {
    transport.read.mockReturnValue({
      ...base,
      changes: [pendingChange()],
      canAuthorize: true,
    });
    render(<OrderChanges scope={scope} order={order} />);
    expect(screen.queryByLabelText("Motivo / observação")).toBeNull();
    const refuse = screen.getByRole("button", { name: "Recusar alteração" });
    fireEvent.click(refuse);
    const input = screen.getByLabelText("Motivo / observação");
    expect(document.activeElement).toBe(input);
    expect(transport.write).not.toHaveBeenCalled();
    expect((refuse as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(input, { target: { value: "ab" } });
    expect((refuse as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(input, { target: { value: "Preço não autorizado" } });
    transport.write.mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(refuse);
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect((input as HTMLInputElement).value).toBe("Preço não autorizado");
    fireEvent.click(refuse);
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[0][1]).toEqual(
      transport.write.mock.calls[1][1],
    );
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      approve: false,
      note: "Preço não autorizado",
    });
  });
});

describe("DEC-343: confirmação factual e fluxo direto", () => {
  it("DEC503 inclusão direta de pizza dupla conserva escolhas e retorna após registrar a autorização", async () => {
    const close = vi.fn();
    const pizzaInput: BagInput = {
      itemKey: "pizza-configurada",
      productKey: "pizza-calabresa",
      quantity: 2,
      optionKey: null,
      legacySizeIndex: null,
      complements: [
        { key: "adicional-flavor1-bacon", quantity: 1 },
        { key: "retirada-flavor2-cebola", quantity: 1 },
      ],
      upgradeKey: null,
      note: "Cortar em oito fatias",
      expectedUnitCents: 5250,
      pizza: {
        mode: "double",
        size: "G",
        flavorKeys: ["pizza-calabresa", "pizza-frango"],
        borderKey: "borda-catupiry",
        removed: { flavor1: ["oregano"], flavor2: ["cebola"] },
        previewComplements: [{ key: "borda-catupiry", quantity: 1 }],
      },
    };
    transport.pickerInput = pizzaInput;
    transport.read.mockImplementation((name: string) =>
      name === "catalog/list:listProducts"
        ? [
            {
              _id: "pizza-calabresa",
              documentKey: "pizza-calabresa",
              name: "Pizza Calabresa",
              saleUnit: "unidade",
            },
          ]
        : base,
    );
    render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={base as never}
        current={base as never}
        initialAction="add"
        onClose={close}
      />,
    );
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Incluir produto de teste" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(screen.queryByRole("dialog", { name: "Editar pedido" })).toBeNull();
    expect(transport.write.mock.calls[0][0]).toBe("operations/changes:save");
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      ...scope,
      order,
      expectedFingerprint: base.fingerprint,
      input: {
        lines: [
          { key: "misto", quantity: 1, unitCents: 1200, note: "Sem tomate" },
        ],
        additions: [
          { ...pizzaInput, itemKey: expect.stringMatching(/^addition:/) },
        ],
      },
    });
    expect(transport.success).not.toHaveBeenCalled();
    expect(transport.info).toHaveBeenCalledWith(
      "Solicitação registrada. Aguarda autorização.",
    );
    expect(close).toHaveBeenCalledOnce();
  });
  it("DEC503 mais abre inclusão diretamente, voltar não salva e Incluir persiste a submissão completa", async () => {
    const close = vi.fn();
    transport.read.mockImplementation((name: string) =>
      name === "catalog/list:listProducts"
        ? [{ _id: "misto", documentKey: "misto", saleUnit: "unidade" }]
        : base,
    );
    const ui = render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={base as never}
        current={base as never}
        initialAction="add"
        onClose={close}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Incluir produto de teste" }),
    ).toBeTruthy();
    expect(screen.queryByLabelText("Preço unitário")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Salvar configuração de teste" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar para o pedido" }),
    );
    expect(close).toHaveBeenCalledOnce();
    expect(transport.write).not.toHaveBeenCalled();
    ui.unmount();
    render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={base as never}
        current={base as never}
        initialAction="add"
        onClose={close}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Incluir produto de teste" }),
    );
    expect(screen.queryByLabelText("Preço unitário")).toBeNull();
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    await waitFor(() => expect(close).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[0][0]).toBe("operations/changes:save");
    expect(transport.write.mock.calls[0][1].input).toMatchObject({
      lines: [
        { key: "misto", quantity: 1, unitCents: 1200, note: "Sem tomate" },
      ],
      additions: [{ productKey: "misto", note: "Sem tomate" }],
    });
  });
  it("alteração direta mantém mudança e mostra uma única linha de autor/hora quando os fatos são iguais", () => {
    const managerFact = {
      ...fact,
      actor: { ...fact.actor, name: "Gerente teste", role: "gerente" },
    };
    const change = {
      _id: "direct-change",
      version: 2,
      state: "approved",
      requested: managerFact,
      decided: managerFact,
      decisionNote: "",
      reason: "",
      previousTotalCents: 1500,
      totalCents: 2700,
      cancelAll: false,
      items: [{ ...base.items[0], quantity: 2, note: "Observação revista" }],
    };
    transport.read.mockReturnValue({ ...base, changes: [change] });
    render(<OrderChanges scope={scope} order={order} />);
    expect(screen.getByText("Alteração aplicada")).toBeTruthy();
    expect(
      screen.getAllByText(
        `Gerente teste · ${new Date(fact.at).toLocaleString("pt-BR")}`,
      ),
    ).toHaveLength(1);
    expect(
      screen.getByText(/02 un\. Misto quente.*Observação revista/),
    ).toBeTruthy();
  });
  it.each(["note", "actor", "time"])(
    "histórico preserva decisão com fato distinto: %s",
    (difference) => {
      const decided = {
        ...fact,
        at: difference === "time" ? fact.at + 1000 : fact.at,
        actor:
          difference === "actor"
            ? {
                ...fact.actor,
                name: "Gerente",
                role: "gerente",
                operatorId: "002",
              }
            : fact.actor,
      };
      const change = {
        _id: "late-change",
        version: 2,
        state: "approved",
        requested: fact,
        decided,
        decisionNote: difference === "note" ? "Conferido" : "",
        reason: "",
        previousTotalCents: 1500,
        totalCents: 2700,
        cancelAll: false,
        items: [{ ...base.items[0], quantity: 2 }],
      };
      transport.read.mockReturnValue({ ...base, changes: [change] });
      render(<OrderChanges scope={scope} order={order} />);
      if (difference === "note")
        expect(screen.getByText(/Conferido/)).toBeTruthy();
      if (difference === "actor")
        expect(screen.getByText(/^Gerente ·/)).toBeTruthy();
      if (difference === "time")
        expect(
          screen.getByText(
            `Atendente · ${new Date(decided.at).toLocaleString("pt-BR")}`,
          ),
        ).toBeTruthy();
      expect(screen.getByText("Alteração aplicada")).toBeTruthy();
    },
  );
  const configuredInput: BagInput = {
    itemKey: "misto",
    productKey: "misto",
    quantity: 2,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "Nova observação",
    expectedUnitCents: 1200,
    pizza: null,
  };
  function mount(canSaveDirect: boolean, multiple = false) {
    const configured = {
      ...base,
      canSaveDirect,
      items: [
        { ...base.items[0], configuration: { saleUnit: "unidade" } },
        ...(multiple
          ? [{ ...base.items[0], key: "other", name: "Outro produto" }]
          : []),
      ],
    };
    transport.read.mockImplementation((name: string) =>
      name === "catalog/list:listProducts" ? [] : configured,
    );
    transport.editorInput = configuredInput;
    const close = vi.fn();
    const view = render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={configured as never}
        current={configured as never}
        onClose={close}
      />,
    );
    return { close, view, configured };
  }
  it.each([true, false])(
    "usa resultado do servidor para feedback e fecha somente após persistir: gerente=%s",
    async (direct) => {
      let resolve!: (value: {
        id: string;
        version: number;
        state: string;
      }) => void;
      transport.write.mockImplementation(
        () =>
          new Promise((done) => {
            resolve = done;
          }),
      );
      const f = mount(direct);
      expect(screen.getByTestId("configured-save-label").textContent).toBe(
        direct ? "Salvar alterações" : "Solicitar alteração",
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Salvar configuração de teste" }),
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Salvar configuração de teste" }),
      );
      expect(transport.write).toHaveBeenCalledOnce();
      expect(f.close).not.toHaveBeenCalled();
      expect(transport.success).not.toHaveBeenCalled();
      resolve({
        id: "saved",
        version: 1,
        state: direct ? "approved" : "pending",
      });
      await waitFor(() => expect(f.close).toHaveBeenCalledOnce());
      if (direct)
        expect(transport.success).toHaveBeenCalledWith("Alteração salva.");
      else
        expect(transport.info).toHaveBeenCalledWith(
          "Solicitação registrada. Aguarda autorização.",
        );
      expect(transport.write.mock.calls[0][0]).toBe("operations/changes:save");
      expect(transport.write.mock.calls[0][1].input.lines[0]).toMatchObject({
        key: "misto",
        quantity: 2,
        configurationInput: configuredInput,
      });
    },
  );
  it("falha/replay recusado conserva ficha e identificador sem falso sucesso", async () => {
    transport.write.mockRejectedValueOnce(new Error("offline"));
    const f = mount(true);
    const save = screen.getByRole("button", {
      name: "Salvar configuração de teste",
    });
    fireEvent.click(save);
    await waitFor(() => expect(transport.editorError).toHaveBeenCalledOnce());
    expect(f.close).not.toHaveBeenCalled();
    transport.write.mockResolvedValueOnce({
      id: "saved",
      version: 2,
      state: "rejected",
    });
    fireEvent.click(save);
    await waitFor(() => expect(transport.editorError).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[1][1]).toEqual(
      transport.write.mock.calls[0][1],
    );
    expect(f.close).not.toHaveBeenCalled();
    expect(transport.success).not.toHaveBeenCalled();
    expect(transport.info).not.toHaveBeenCalled();
  });
  it("DEC478 vários itens mantêm suas edições em rascunho até a confirmação final", async () => {
    mount(false, true);
    expect(screen.queryByLabelText("Quantidade")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Editar Outro produto" }),
    );
    fireEvent.change(screen.getByLabelText("Observação"), {
      target: { value: "Outra nota" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await screen.findByText("Outra nota");
    fireEvent.click(
      screen.getByRole("button", { name: "Editar Misto quente" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Salvar configuração de teste" }),
    );
    await screen.findByText("Nova observação");
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Solicitar alteração" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0][1].input.lines).toMatchObject([
      { key: "misto", configurationInput: configuredInput },
      { key: "other", note: "Outra nota" },
    ]);
  });
  it("gerente conserva solicitação de cancelamento no menu e exige motivo", () => {
    const direct = { ...base, canSaveDirect: true };
    render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={direct as never}
        current={direct as never}
        onClose={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Salvar alterações" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar pedido" }));
    expect(
      screen.getByRole("button", { name: "Solicitar cancelamento" }),
    ).toBeTruthy();
    expect(screen.getByLabelText("Motivo do cancelamento")).toBeTruthy();
    expect(screen.queryByLabelText("Preço unitário")).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it.each([false, true])(
    "resposta perdida com consulta atualizada permite somente repetir payload/nonce exatos na ficha, conteúdo alterado=%s",
    async (changed) => {
      transport.write.mockRejectedValueOnce(
        new Error("response lost after commit"),
      );
      const f = mount(true);
      fireEvent.click(
        screen.getByRole("button", { name: "Salvar configuração de teste" }),
      );
      await waitFor(() => expect(transport.editorError).toHaveBeenCalledOnce());
      const committed = { ...f.configured, fingerprint: "committed" };
      f.view.rerender(
        <OrderChangeEditor
          scope={scope}
          order={order}
          initial={f.configured as never}
          current={committed as never}
          onClose={f.close}
        />,
      );
      transport.write.mockResolvedValue({
        id: "same-change",
        version: 2,
        state: "approved",
      });
      if (changed)
        transport.editorInput = { ...configuredInput, note: "Outra intenção" };
      fireEvent.click(
        screen.getByRole("button", { name: "Salvar configuração de teste" }),
      );
      if (changed) {
        await waitFor(() =>
          expect(transport.editorError).toHaveBeenCalledTimes(2),
        );
        expect(transport.write).toHaveBeenCalledOnce();
        expect(f.close).not.toHaveBeenCalled();
      } else {
        await waitFor(() => expect(f.close).toHaveBeenCalledOnce());
        expect(transport.write).toHaveBeenCalledTimes(2);
        expect(transport.write.mock.calls[1][1]).toEqual(
          transport.write.mock.calls[0][1],
        );
      }
    },
  );
  it("resposta perdida no editor geral conserva nonce e permite replay apesar da nova consulta", async () => {
    transport.write.mockRejectedValueOnce(new Error("response lost"));
    const direct = { ...base, canSaveDirect: true },
      close = vi.fn();
    const view = render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={direct as never}
        current={direct as never}
        onClose={close}
      />,
    );
    fireEvent.change(screen.getByLabelText("Quantidade"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    view.rerender(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={direct as never}
        current={{ ...direct, fingerprint: "committed" } as never}
        onClose={close}
      />,
    );
    const retry = screen.getByRole("button", { name: "Salvar alterações" });
    expect((retry as HTMLButtonElement).disabled).toBe(false);
    transport.write.mockResolvedValue({
      id: "same-change",
      version: 2,
      state: "approved",
    });
    fireEvent.click(retry);
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[1][1]).toEqual(
      transport.write.mock.calls[0][1],
    );
  });
  it("observação/quantidade preservam preço manual sem enviar nova configuração", async () => {
    const manual = {
      ...base,
      canSaveDirect: true,
      items: [
        {
          ...base.items[0],
          unitCents: 4500,
          configuration: { saleUnit: "unidade" },
        },
      ],
    };
    transport.editorInput = configuredInput;
    transport.editorName = "Misto quente";
    transport.editorConfigurationChanged = false;
    render(
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={manual as never}
        current={manual as never}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Salvar configuração de teste" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    const [line] = transport.write.mock.calls[0][1].input.lines;
    expect(line).toEqual({
      key: "misto",
      quantity: 2,
      unitCents: 4500,
      note: "Nova observação",
    });
    expect(line.configurationInput).toBeUndefined();
  });
  it.each([true, false])(
    "DEC-346: ficha sem inclusão/cancelamento duplicados conserva voltar e salvar, gerente=%s",
    async (direct) => {
      const f = mount(direct);
      expect(screen.getByTestId("configured-save-label").textContent).toBe(
        direct ? "Salvar alterações" : "Solicitar alteração",
      );
      expect(
        screen.queryByRole("button", { name: "Adicionar produto" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", {
          name: /Cancelar pedido|Solicitar cancelamento/,
        }),
      ).toBeNull();
      expect(transport.write).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole("button", { name: "Voltar da ficha de teste" }),
      );
      expect(f.close).toHaveBeenCalledOnce();
      expect(transport.write).not.toHaveBeenCalled();
      f.view.unmount();
      const saved = mount(direct);
      transport.write.mockResolvedValue({
        id: "saved",
        version: 2,
        state: direct ? "approved" : "pending",
      });
      expect(transport.write).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole("button", { name: "Salvar configuração de teste" }),
      );
      await waitFor(() => expect(saved.close).toHaveBeenCalledOnce());
      expect(transport.write).toHaveBeenCalledOnce();
      expect(transport.write.mock.calls[0][0]).toBe("operations/changes:save");
      expect(transport.write.mock.calls[0][1]).toMatchObject({
        ...scope,
        order,
        expectedFingerprint: base.fingerprint,
        reason: "",
        input: {
          lines: [{ key: "misto", configurationInput: configuredInput }],
          additions: [],
        },
      });
      expect(transport.editorError).not.toHaveBeenCalled();
    },
  );
});
