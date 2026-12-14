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
import { CourierAssignment } from "./CourierAssignment";
import type { ReactNode } from "react";
const state = vi.hoisted(() => ({
  people: [
    { id: "a", name: "Ana" },
    { id: "b", name: "Bia" },
  ],
  version: 2,
  read: vi.fn(),
  write: vi.fn(),
  show: vi.fn(),
  nonce: 0,
}));
vi.mock("@/auth/sessionCredential", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/sessionCredential")>()),
  useOperatorAccess: () => ({ operator: { role: "gerente" } }),
}));
vi.mock("convex/react", () => ({
  useQuery: (_ref: unknown, args: unknown) => {
    state.read(args);
    return {
      configured: true,
      version: state.version,
      people: state.people,
    };
  },
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (_ref: unknown, args: unknown) => state.write(args),
  }),
  clientRequestId: () => String(++state.nonce).padStart(64, "0"),
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({
    clear: vi.fn(),
    show: state.show,
    node: null,
  }),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    open,
    title,
    children,
  }: {
    open: boolean;
    title: string;
    children: ReactNode;
  }) =>
    open ? (
      <section role="dialog" aria-label={title}>
        {children}
      </section>
    ) : null,
}));
const props = {
  scope: { credential: "session", unit: "matriz" },
  order: { kind: "presencial" as const, pedidoId: "pedido" as never },
};
it("DEC691 pré-seleciona o único no seletor de Prontos e volta à escolha se outro ficar disponível", () => {
  state.people = [{ id: "a", name: "Ana" }];
  const view = render(<CourierAssignment {...props} presentation="selector" />);
  fireEvent.click(screen.getByRole("button", { name: "Entregador pré-selecionado · Ana" }));
  expect(screen.getByText(/confirmada ao liberar/)).toBeTruthy();
  expect(state.write).not.toHaveBeenCalled();
  state.people.push({ id: "b", name: "Bia" });
  view.rerender(<CourierAssignment {...props} presentation="selector" />);
  expect(screen.getByRole("button", { name: "Escolher entregador" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Bia" })).toBeTruthy();
  expect(state.write).not.toHaveBeenCalled();
});
it("DEC625 reúne motinha, nome e seleção em um controle sem gravar ao abrir", async () => {
  render(<CourierAssignment {...props} currentName="Ana" currentId={"a" as never} version={4} presentation="selector" />);
  const selector = screen.getByRole("button", { name: "Alterar entregador · Ana" });
  expect(selector.querySelector(".lucide-motorbike")).toBeTruthy();
  expect(screen.getAllByText("Ana", { exact: true })).toHaveLength(1);
  fireEvent.click(selector);
  expect(state.write).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Ana" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Bia" }));
  await waitFor(() => expect(state.write).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    action: "assign", courierId: "b", expectedVersion: 4, expectedScheduleVersion: 2,
  })));
});
it("DEC625 mantém a identidade sem permitir selecionar quando o controle está bloqueado", () => {
  render(<CourierAssignment {...props} currentName="Ana" presentation="selector" disabled />);
  const selector = screen.getByRole("button", { name: "Alterar entregador · Ana" });
  expect(selector.hasAttribute("disabled")).toBe(true);
  fireEvent.click(selector);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(state.write).not.toHaveBeenCalled();
});
beforeEach(() => {
  state.people = [
    { id: "a", name: "Ana" },
    { id: "b", name: "Bia" },
  ];
  state.version = 2;
  state.nonce = 0;
  state.read.mockClear();
  state.write.mockReset().mockResolvedValue({});
  state.show.mockClear();
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});
it("DEC392 mantém o editor acessível quando o nome já aparece no resumo", () => {
  render(
    <CourierAssignment {...props} currentName="Ana" presentation="icon" />,
  );
  expect(screen.queryByText("Ana", { exact: true })).toBeNull();
  expect(
    screen.getByRole("button", { name: "Alterar entregador · Ana" }).className,
  ).not.toContain("bg-[#e8eddf]");
  fireEvent.click(
    screen.getByRole("button", { name: "Alterar entregador · Ana" }),
  );
  expect(
    screen.getByRole("dialog", { name: "Escolher entregador" }),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Bia" })).toBeTruthy();
  expect(state.write).not.toHaveBeenCalled();
});
it.each([false, true])(
  "lista direta de nomes e gravação única, noite=%s",
  async (night) => {
    document.documentElement.classList.toggle("dark", night);
    render(<CourierAssignment {...props} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Escolher entregador" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Escolher entregador" }),
    ).toBeTruthy();
    expect(state.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Bia" }));
    await waitFor(() =>
      expect(state.show).toHaveBeenCalledWith({
        kind: "success",
        message: "Entregador escolhido.",
      }),
    );
    expect(state.write).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        action: "assign",
        courierId: "b",
        expectedScheduleVersion: 2,
        expectedVersion: 0,
      }),
    );
  },
);
it("um único entregador não abre outra tela e repetição após falha conserva a operação", async () => {
  state.people = [{ id: "a", name: "Ana" }];
  state.write.mockRejectedValueOnce(new Error("lost"));
  const view = render(<CourierAssignment {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Escolher entregador" }));
  await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
  const first = state.write.mock.calls[0][0];
  state.version = 3;
  view.rerender(<CourierAssignment {...props} version={1} />);
  fireEvent.click(screen.getByRole("button", { name: "Escolher entregador" }));
  await waitFor(() => expect(state.write).toHaveBeenCalledTimes(2));
  expect(state.write.mock.calls[1][0]).toEqual(first);
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("agenda alterada exige nova escolha em vez de designar silenciosamente", async () => {
  state.people = [{ id: "a", name: "Ana" }];
  state.write.mockRejectedValueOnce(
    new ConvexError("dispatch_schedule_changed"),
  );
  render(<CourierAssignment {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Escolher entregador" }));
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain(
      "Período ou pedido alterado",
    ),
  );
  expect(state.show).not.toHaveBeenCalled();
});
it("DEC-CATALOGO-382: consulta e designação respeitam os contratos com escopo de fila", async () => {
  state.people = [{ id: "a", name: "Ana" }];
  const queueScope = {
    ...props.scope,
    mode: "atendimento" as const,
    context: "delivery" as const,
  };
  render(<CourierAssignment {...props} scope={queueScope} />);
  expect(state.read).toHaveBeenCalledWith({
    ...props.scope,
    refreshMinute: expect.any(Number),
  });
  fireEvent.click(screen.getByRole("button", { name: "Escolher entregador" }));
  await waitFor(() =>
    expect(state.write).toHaveBeenCalledExactlyOnceWith({
      ...props.scope,
      mode: "atendimento",
      order: props.order,
      action: "assign",
      courierId: "a",
      expectedVersion: 0,
      expectedScheduleVersion: 2,
      operationId: expect.stringMatching(/^[a-f0-9]{64}$/),
    }),
  );
});
