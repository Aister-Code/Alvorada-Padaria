// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ConvexError } from "convex/values";
import { getFunctionName } from "convex/server";
import { OperatorContext } from "@/auth/sessionCredential";
import { OrderPaymentDetails } from "./OrderPaymentDetails";
import { PaymentControl } from "./PaymentControl";
import { OperationalOrderFacts } from "../catalog/_components/OperationalOrderFacts";
const state = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn(), query: vi.fn(), drafts: new Map<string, { id: string; value: unknown }>() }));
vi.mock("@/lib/localDrafts", () => ({
  readLocalDraft: async (scope: unknown) => state.drafts.get(JSON.stringify(scope)),
  writeLocalDraft: async (scope: unknown, record: { id: string; value: unknown }) => { state.drafts.set(JSON.stringify(scope), structuredClone(record)); },
  removeLocalDraft: async (scope: unknown, id: string) => state.drafts.get(JSON.stringify(scope))?.id === id && state.drafts.delete(JSON.stringify(scope)),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : state.read(getFunctionName(ref), args),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      state.write(getFunctionName(ref), args),
    query: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      state.query(getFunctionName(ref), args),
  }),
  clientRequestId: () => "f".repeat(64),
}));
vi.mock("../catalog/page", () => ({
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button type="button" aria-label="Fechar painel" onClick={onClose}>
      ×
    </button>
  ),
  CatalogReadingSurface: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
beforeEach(() => {
  vi.clearAllMocks();
  state.write.mockReset();
  state.query.mockReset();
  state.write.mockResolvedValue({ version: 1 });
  window.matchMedia = vi.fn().mockReturnValue({
    matches: true,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
});
afterEach(() => { cleanup(); state.drafts.clear(); vi.unstubAllGlobals(); });
const scope = {
  credential: "c".repeat(64),
  unit: "matriz",
  mode: "atendimento" as const,
};
const order = { kind: "catalog" as const, requestId: "fixture" as never };
const serviceData = () => ({
  totalCents: 6000,
  balanceCents: 0,
  ready: true,
  delivery: false,
  table: false,
  cancelled: false,
  physicalConfirmed: false,
  preference: "pix",
  expectedCashCents: 0,
  equipment: { configured: false, rows: [] },
  record: {
    version: 7,
    state: "pending",
    receipt: { method: "pix", amountCents: 6000 },
  },
});
function showService(
  props: {
    serviceOnly?: boolean;
    showService?: boolean;
    onServiceConfirmed?: () => void;
  } = { serviceOnly: true },
) {
  return render(
    <OperatorContext.Provider
      value={{
        credential: scope.credential,
        ready: true,
        operator: {
          operatorId: "01",
          name: "Atendente",
          role: "atendente",
          units: ["matriz"],
        },
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <PaymentControl
        scope={scope}
        order={order}
        showProgress={false}
        showHistory={false}
        {...props}
      />
    </OperatorContext.Provider>,
  );
}
it.each([false, true])(
  "DEC474 retirada primária usa apenas a operação física canônica, noite=%s",
  async (night) => {
    document.documentElement.classList.toggle("dark", night);
    state.read.mockReturnValue(serviceData());
    const confirmed = vi.fn();
    showService({ serviceOnly: true, onServiceConfirmed: confirmed });
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Confirmar retirada" }));
    await waitFor(() => expect(confirmed).toHaveBeenCalledTimes(1));
    expect(state.write.mock.calls[0]).toEqual([
      "operations/finance:change",
      {
        ...scope,
        order,
        action: "serve",
        expectedVersion: 7,
        operationId: "f".repeat(64),
      },
    ]);
    document.documentElement.classList.remove("dark");
  },
);
it.each([
  { ready: false },
  { delivery: true },
  { table: true },
  { cancelled: true },
  { physicalConfirmed: true },
  { comanda: { state: "aberta" } },
  { record: { version: 7, served: {} } },
])(
  "DEC474 não oferece retirada física fora da elegibilidade: %j",
  (override) => {
    state.read.mockReturnValue({ ...serviceData(), ...override });
    showService();
    expect(
      screen.queryByRole("button", { name: "Confirmar retirada" }),
    ).toBeNull();
    expect(state.write).not.toHaveBeenCalled();
  },
);
it("DEC474 pagamento conserva as ações financeiras sem duplicar retirada", () => {
  state.read.mockReturnValue({
    ...serviceData(),
    record: null,
    balanceCents: 6000,
  });
  showService({ showService: false });
  expect(
    screen.queryByRole("button", { name: "Confirmar retirada / atendimento" }),
  ).toBeNull();
  expect(
    screen.getByRole("button", { name: "Registrar pagamento" }),
  ).toBeTruthy();
});
it("DEC-ERP-717 recupera tentativa após recarregar e consulta o servidor sem cobrar de novo", async () => {
  vi.stubGlobal("indexedDB", {});
  state.read.mockReturnValue({ ...serviceData(), record: null, balanceCents: 6000 });
  state.write.mockRejectedValueOnce(new Error("Resposta perdida"));
  const first = showService({ showService: false });
  const register = await screen.findByRole("button", { name: "Registrar pagamento" });
  fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), { target: { value: "60,00" } });
  fireEvent.click(register);
  await waitFor(() => expect(state.write).toHaveBeenCalledOnce());
  const operationId = state.write.mock.calls[0][1].operationId;
  await screen.findByRole("button", { name: "Tentar novamente" });
  first.unmount();
  state.query.mockResolvedValueOnce({ version: 1 });
  showService({ showService: false });
  fireEvent.click(await screen.findByRole("button", { name: "Tentar novamente" }));
  await screen.findByText("Confirmado no servidor");
  expect(state.query).toHaveBeenCalledWith("operations/finance:paymentAttemptStatus", { ...scope, order, operationId });
  expect(state.write).toHaveBeenCalledOnce();
  expect(state.drafts.size).toBe(0);
});
it("DEC474 retirada em voo não duplica nem considera falha uma entrega confirmada", async () => {
  state.read.mockReturnValue(serviceData());
  let reject!: (e: Error) => void;
  state.write.mockImplementationOnce(
    () =>
      new Promise((_resolve, fail) => {
        reject = fail;
      }),
  );
  const confirmed = vi.fn();
  showService({ serviceOnly: true, onServiceConfirmed: confirmed });
  const button = screen.getByRole("button", { name: "Confirmar retirada" });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(state.write).toHaveBeenCalledTimes(1);
  reject(new Error("offline"));
  await screen.findByRole("alert");
  expect(confirmed).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Confirmar retirada" }));
  await waitFor(() => expect(confirmed).toHaveBeenCalledTimes(1));
  expect(state.write.mock.calls[1][1].operationId).toBe(
    state.write.mock.calls[0][1].operationId,
  );
});
it("DEC474 revogação de autorização impede continuar retirada", async () => {
  state.read.mockReturnValue(serviceData());
  state.write.mockRejectedValue(new ConvexError("client_forbidden"));
  showService();
  fireEvent.click(screen.getByRole("button", { name: "Confirmar retirada" }));
  await screen.findByRole("alert");
  expect(
    screen.queryByRole("button", { name: "Confirmar retirada" }),
  ).toBeNull();
});
it.each([false, true])(
  "DEC444 não repete confirmação de atendimento já entregue, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    state.read.mockReturnValue({
      order,
      totalCents: 3100,
      balanceCents: 3100,
      record: null,
      preference: "cash",
      ready: true,
      delivery: false,
      table: false,
      cancelled: false,
      physicalConfirmed: true,
      expectedCashCents: 0,
      comanda: { state: "fechamento", version: 1, released: null },
      equipment: { configured: false, rows: [] },
    });
    render(
      <OperatorContext.Provider
        value={{
          credential: scope.credential,
          ready: true,
          operator: {
            operatorId: "01",
            name: "Caixa",
            role: "caixa",
            units: ["matriz"],
          },
          login: vi.fn(),
          logout: vi.fn(),
        }}
      >
        <PaymentControl
          scope={{ ...scope, mode: "caixa" }}
          order={order}
          showProgress={false}
          showHistory={false}
        />
      </OperatorContext.Provider>,
    );
    expect(
      screen.queryByRole("button", { name: "Confirmar atendimento" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Registrar pagamento" }),
    ).toBeTruthy();
    expect(state.write).not.toHaveBeenCalled();
    document.documentElement.classList.remove("dark");
  },
);
function openSavedPayment(
  portions = false,
  collectionAt: "delivery" | "counter" | "table" = "delivery",
) {
  state.read.mockReturnValue({
    fulfillment: collectionAt === "delivery" ? "delivery" : "pickup",
    collectionAt,
    canEdit: true,
    canReceive: false,
    fingerprint: "saved-v0",
    totalCents: 2700,
    discountCents: 0,
    preference: portions
      ? {
          method: "cash",
          cashChange: "exact",
          cashTenderCents: null,
          portions: [
            { method: "cash", amountCents: 1000 },
            { method: "pix", amountCents: 1700 },
          ],
        }
      : { method: "pix", cashChange: null, cashTenderCents: null },
  });
  render(
    <OperatorContext.Provider
      value={{
        credential: scope.credential,
        ready: true,
        operator: {
          operatorId: "01",
          name: "Gerente",
          role: "gerente",
          units: ["matriz"],
        },
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <OrderPaymentDetails scope={scope} order={order} />
    </OperatorContext.Provider>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Alterar forma de pagamento" }),
  );
}
it.each([false, true])(
  "Cancelar fecha sem gravar e reabre a divisão salva, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    openSavedPayment(true);
    fireEvent.change(screen.getByLabelText("Valor (R$)"), {
      target: { value: "2000" },
    });
    expect(
      (screen.getByLabelText("Restante (R$)") as HTMLInputElement).value,
    ).toBe("7,00");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByLabelText("Valor (R$)")).toBeNull();
    expect(state.write).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Alterar forma de pagamento" }),
    );
    expect(
      (screen.getByLabelText("Valor (R$)") as HTMLInputElement).value,
    ).toBe("10,00");
    expect(
      (screen.getByLabelText("Restante (R$)") as HTMLInputElement).value,
    ).toBe("17,00");
    expect(
      screen
        .getByRole("combobox", { name: "Forma 1" })
        .getAttribute("disabled"),
    ).toBeNull();
    document.documentElement.classList.remove("dark");
  },
);
it("não envia duas gravações nem permite Cancelar durante envio", async () => {
  let finish!: () => void;
  state.write.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = () => resolve({ version: 1 });
      }),
  );
  openSavedPayment();
  const save = screen.getByRole("button", { name: "Salvar pagamento" });
  fireEvent.click(save);
  fireEvent.click(save);
  expect(state.write).toHaveBeenCalledTimes(1);
  expect(
    (screen.getByRole("button", { name: "Cancelar" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  finish();
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "Cancelar" })).toBeNull(),
  );
});
it("mantém edição indisponível quando o servidor não autoriza", () => {
  state.read.mockReturnValue({ canEdit: false, canReceive: false });
  render(
    <OperatorContext.Provider
      value={{
        credential: scope.credential,
        ready: true,
        operator: {
          operatorId: "01",
          name: "Gerente",
          role: "gerente",
          units: ["matriz"],
        },
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <OrderPaymentDetails scope={scope} order={order} />
    </OperatorContext.Provider>,
  );
  expect(
    screen.queryByRole("button", { name: "Alterar forma de pagamento" }),
  ).toBeNull();
  expect(state.write).not.toHaveBeenCalled();
});
it("preserva Na mesa onde o resumo ainda não apresenta o local", () => {
  openSavedPayment(false, "table");
  expect(screen.getByText("Na mesa")).toBeTruthy();
  expect(screen.queryByText("Na entrega")).toBeNull();
});

it.each([false, true])(
  "lápis do resumo abre a edição com os detalhes recolhidos, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    state.read.mockReturnValue({
      fulfillment: "delivery",
      collectionAt: "delivery",
      canEdit: true,
      canReceive: false,
      fingerprint: "saved-v0",
      totalCents: 2700,
      discountCents: 0,
      preference: { method: "pix", cashChange: null, cashTenderCents: null },
    });
    render(
      <OperatorContext.Provider
        value={{
          credential: scope.credential,
          ready: true,
          operator: {
            operatorId: "fixture",
            name: "Exemplo",
            role: "atendente",
            units: ["matriz"],
          },
          login: vi.fn(),
          logout: vi.fn(),
        }}
      >
        <OperationalOrderFacts
          facts={{
            payment: {
              method: "pix",
              collectionAt: "delivery",
              cashChange: null,
              cashTenderCents: null,
              changeCents: null,
            },
          }}
          paymentControl={<OrderPaymentDetails scope={scope} order={order} />}
        />
      </OperatorContext.Provider>,
    );
    const details = screen.getByRole("button", { name: "Pagamento" });
    const edit = screen.getByRole("button", {
      name: "Alterar forma de pagamento",
    });
    expect(details.getAttribute("aria-expanded")).toBe("false");
    expect(edit.textContent).toBe("");
    fireEvent.click(edit);
    expect(
      screen.getByRole("dialog", { name: "Alterar forma de pagamento" }),
    ).toBeTruthy();
    expect(details.getAttribute("aria-expanded")).toBe("false");
    expect(
      screen.getByRole("button", { name: "Salvar pagamento" }).textContent,
    ).toBe("Salvar pagamento");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(state.write).not.toHaveBeenCalled();
    document.documentElement.classList.remove("dark");
  },
);
it.each([false, true])(
  "escolha dividida usa saldo automático e não confirma recebimento, noite=%s",
  async (night) => {
    document.documentElement.classList.toggle("dark", night);
    state.read.mockReturnValue({
      fulfillment: "delivery",
      collectionAt: "delivery",
      canEdit: true,
      canReceive: false,
      fingerprint: "v0",
      totalCents: 5300,
      discountCents: 0,
      preference: { method: "pix", cashChange: null, cashTenderCents: null },
    });
    const credential = "c".repeat(64),
      scope = { credential, unit: "matriz", mode: "atendimento" as const },
      order = { kind: "catalog" as const, requestId: "fixture" as never };
    render(
      <OperatorContext.Provider
        value={{
          credential,
          ready: true,
          operator: {
            operatorId: "01",
            name: "Gerente",
            role: "gerente",
            units: ["matriz"],
          },
          login: vi.fn(),
          logout: vi.fn(),
        }}
      >
        <OrderPaymentDetails scope={scope} order={order} />
      </OperatorContext.Provider>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Alterar forma de pagamento" }),
    );
    expect(screen.queryByText("Na entrega")).toBeNull();
    expect(screen.queryByText("No balcão")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Dividir pagamento" }));
    fireEvent.change(screen.getByLabelText("Valor (R$)"), {
      target: { value: "20,00" },
    });
    expect(
      (screen.getByLabelText("Restante (R$)") as HTMLInputElement).value,
    ).toBe("33,00");
    fireEvent.click(screen.getByRole("button", { name: "Salvar pagamento" }));
    await waitFor(() => expect(state.write).toHaveBeenCalledTimes(1));
    expect(state.write.mock.calls[0]).toEqual([
      "operations/orderPayment:save",
      expect.objectContaining({
        preference: {
          method: "pix",
          cashChange: null,
          cashTenderCents: null,
          portions: [
            { method: "pix", amountCents: 2000 },
            { method: "credit", amountCents: 3300 },
          ],
        },
      }),
    ]);
    expect(
      state.read.mock.calls.some(
        ([name]) => name === "operations/finance:detail",
      ),
    ).toBe(false);
    document.documentElement.classList.remove("dark");
  },
);
