// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { ReactNode } from "react";
import {
  defaultCreditPlans,
  creditPlanSignature,
} from "@/convex/clients/creditModel";
import { ClientCreditTerms } from "./ClientCreditTerms";
const state = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  write: vi.fn(),
  notice: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : state.data[getFunctionName(ref)],
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      state.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => "b".repeat(64),
}));
vi.mock("@/components/providers/operationToast", () => ({
  toast: {
    success: (...args: unknown[]) => state.notice(...args),
    error: (...args: unknown[]) => state.notice(...args),
  },
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    open,
    title,
    children,
    busy,
    onClose,
  }: {
    open: boolean;
    title: string;
    children: ReactNode;
    busy?: boolean;
    onClose: () => void;
  }) =>
    open ? (
      <section role="dialog" aria-label={title}>
        <button disabled={busy} onClick={onClose}>
          Voltar
        </button>
        {children}
      </section>
    ) : null,
}));
const scope = {
    credential: "a".repeat(64),
    unit: "matriz",
    mode: "atendimento" as const,
  },
  order = { kind: "presencial" as const, pedidoId: "order" as never };
const data = () => ({
  clientId: "client",
  name: "Cliente de teste",
  version: 3,
  fingerprint: "snapshot",
  baseTotalCents: 12000,
  totalCents: 12000,
  receivedCents: 0,
  serviceStartAt: null,
  credit: null,
  review: null,
  plans: defaultCreditPlans,
  contracts: [],
  canConfigure: true,
  canGrant: true,
  canCloseConsumption: false,
  cancelled: false,
});
beforeEach(() => {
  vi.clearAllMocks();
  state.data = {
    "clients/credit:order": data(),
    "clients/credit:settings": {
      version: 0,
      plans: defaultCreditPlans,
      canConfigure: true,
      client: { id: "client", name: "Cliente de teste" },
      accounts: [{ id: "revenue", name: "Juros", code: "R-1" }],
    },
  };
  state.write.mockResolvedValue(1);
});
afterEach(cleanup);
describe("DEC544 conditions consent", () => {
  it("previews 30/60 with no interest and only grants on explicit confirmation", async () => {
    render(<ClientCreditTerms scope={scope} order={order} initialOpen />);
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "2 parcelas · 30 e 60 dias · Sem juros",
      }),
    );
    expect(screen.getAllByText("R$ 60,00", { exact: false })).toHaveLength(2);
    expect(state.write).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Aplicar condição ao pedido" }),
    );
    await waitFor(() =>
      expect(state.write).toHaveBeenCalledWith(
        "clients/credit:grant",
        expect.objectContaining({
          key: "2x",
          expectedVersion: 3,
          fingerprint: "snapshot",
          planFingerprint: creditPlanSignature(defaultCreditPlans[2]),
        }),
      ),
    );
  });
  it("requires monthly rate, calculation and revenue account before saving interest", async () => {
    render(<ClientCreditTerms scope={scope} order={order} initialOpen />);
    fireEvent.click(
      screen.getByRole("button", {
        name: "Configurar prazos e juros deste cliente",
      }),
    );
    const two = within(screen.getByRole("group", { name: "2 parcelas" }));
    fireEvent.click(
      two.getByRole("checkbox", { name: "Cobrar juros mensais" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Salvar condições" }));
    expect(state.write).not.toHaveBeenCalled();
    fireEvent.change(two.getByLabelText("Taxa mensal (%)"), {
      target: { value: "2,00" },
    });
    fireEvent.change(two.getByLabelText("Cálculo"), {
      target: { value: "simple" },
    });
    fireEvent.change(two.getByLabelText("Conta de receita dos juros"), {
      target: { value: "revenue" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar condições" }));
    await waitFor(() =>
      expect(state.write).toHaveBeenCalledWith(
        "clients/credit:saveSettings",
        expect.objectContaining({
          expectedVersion: 0,
          plans: expect.arrayContaining([
            expect.objectContaining({
              key: "2x",
              offsets: [30, 60],
              monthlyRateBps: 200,
              calculation: "simple",
              interestAccountId: "revenue",
            }),
          ]),
        }),
      ),
    );
  });
  it("does not offer manager settings to unauthorized operators", () => {
    state.data["clients/credit:order"] = { ...data(), canConfigure: false };
    render(<ClientCreditTerms scope={scope} order={order} initialOpen />);
    expect(
      screen.queryByRole("button", {
        name: "Configurar prazos e juros deste cliente",
      }),
    ).toBeNull();
  });
});
