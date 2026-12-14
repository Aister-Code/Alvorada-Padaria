// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { ReactNode } from "react";
import { OperatorContext } from "@/auth/sessionCredential";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { OrderSectionActions } from "./OrderSectionActions";
const transport = vi.hoisted(() => ({ read: vi.fn(), editor: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("../catalog/page", () => ({
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button aria-label="Fechar painel" onClick={onClose}>
      ×
    </button>
  ),
}));
vi.mock("../dashboard/_components/OperationalReadingSurface", () => ({
  OperationalReadingSurface: ({ children }: { children: ReactNode }) =>
    children,
}));
vi.mock("./OrderChanges", () => ({
  OrderChangeEditor: (props: {
    initialAction?: string;
    onClose: () => void;
    order: unknown;
  }) => {
    transport.editor(props);
    return (
      <div
        role="dialog"
        aria-label={
          props.initialAction === "add"
            ? "Inclusão existente"
            : "Edição existente"
        }
      >
        <button onClick={props.onClose}>Voltar</button>
      </div>
    );
  },
  OrderChangeHistory: () => null,
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    open,
    title,
    children,
    onClose,
  }: {
    open: boolean;
    title: string;
    children: ReactNode;
    onClose: () => void;
  }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {children}
        <button onClick={onClose}>Voltar</button>
      </div>
    ) : null,
}));
const scope = {
  credential: "a".repeat(64),
  unit: "matriz",
  mode: "atendimento" as const,
};
const order = { kind: "catalog" as const, requestId: "order" as never };
let cancelled = false;
beforeEach(() => {
  vi.clearAllMocks();
  cancelled = false;
  transport.read.mockImplementation((name: string) =>
    name === "operations/returns:availability"
      ? {
          commercialOrder: order,
          canApply: false,
          targets: [],
          fingerprint: "source",
        }
      : name === "operations/changes:detail"
        ? { cancelled, items: [], changes: [], fingerprint: "source" }
        : undefined,
  );
});
afterEach(cleanup);
function asRole(role: string, children: ReactNode) {
  return (
    <OperatorContext.Provider
      value={{
        operator: {
          operatorId: "001",
          name: "Perfil",
          role,
          units: ["matriz"],
        },
        credential: scope.credential,
        ready: true,
        login: vi.fn(),
        logout: async () => {},
      }}
    >
      {children}
    </OperatorContext.Provider>
  );
}
describe("DEC-344: ferramentas da linha Pedido usam editor e autorização existentes", () => {
  it.each(["Adicionar produto", "Editar pedido"])(
    "%s consulta somente no clique e não expande Pedido",
    (label) => {
      render(
        <InlineOrderSection
          title="Pedido"
          summary="1 item"
          actions={<OrderSectionActions scope={scope} order={order} />}
        >
          <p>Itens expandidos</p>
        </InlineOrderSection>,
      );
      expect(transport.read).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: label }));
      expect(
        screen.getByRole("dialog", {
          name:
            label === "Adicionar produto"
              ? "Inclusão existente"
              : "Edição existente",
        }),
      ).toBeTruthy();
      expect(transport.read).toHaveBeenCalledWith(
        "operations/returns:availability",
        { ...scope, order },
      );
      expect(transport.read).toHaveBeenCalledWith("operations/changes:detail", {
        ...scope,
        order,
      });
      expect(transport.editor.mock.calls.at(-1)![0]).toMatchObject({
        initialAction: label === "Adicionar produto" ? "add" : "edit",
        order,
      });
      expect(screen.queryByText("Itens expandidos")).toBeNull();
      expect(
        screen
          .getByRole("button", { name: "Pedido 1 item" })
          .getAttribute("aria-expanded"),
      ).toBe("false");
      for (const button of screen.getAllByRole("button"))
        expect(button.querySelector("button")).toBeNull();
    },
  );
  it.each(["producao", "separacao"] as const)(
    "%s conserva atalhos somente para gerente/proprietário e resolve pedido factual",
    (mode) => {
      const ui = render(
        asRole(
          "producao",
          <OrderSectionActions
            scope={{ ...scope, mode }}
            order={{ kind: "catalogWork", orderId: "work" as never }}
          />,
        ),
      );
      expect(
        screen.queryByRole("button", { name: "Editar pedido" }),
      ).toBeNull();
      expect(transport.read).not.toHaveBeenCalled();
      ui.rerender(
        asRole(
          "gerente",
          <OrderSectionActions
            scope={{ ...scope, mode }}
            order={{ kind: "catalogWork", orderId: "work" as never }}
          />,
        ),
      );
      fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
      expect(transport.read).toHaveBeenCalledWith("operations/changes:detail", {
        ...scope,
        order,
      });
      expect(transport.editor.mock.calls.at(-1)![0].order).toEqual(order);
    },
  );
  it("conferência sem ações comerciais e unidade distinta não ganham controles nem leituras", () => {
    const ui = render(
      <OrderSectionActions
        scope={scope}
        order={order}
        commercialActions={false}
      />,
    );
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    ui.rerender(
      <OrderSectionActions scope={{ ...scope, unit: "outra" }} order={order} />,
    );
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(transport.read).not.toHaveBeenCalled();
  });
  it("pedido cancelado e referência comercial ausente bloqueiam editor sem fabricar ordem", () => {
    cancelled = true;
    const ui = render(<OrderSectionActions scope={scope} order={order} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    expect(screen.getByRole("alert").textContent).toBe("Pedido cancelado");
    expect(transport.editor).not.toHaveBeenCalled();
    ui.unmount();
    transport.read.mockImplementation((name: string) =>
      name === "operations/returns:availability"
        ? { commercialOrder: null }
        : undefined,
    );
    render(
      asRole(
        "gerente",
        <OrderSectionActions
          scope={{ ...scope, mode: "producao" }}
          order={{ kind: "catalogWork", orderId: "unknown" as never }}
        />,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    expect(screen.getByRole("alert").textContent).toContain(
      "Acesso não autorizado",
    );
    expect(transport.editor).not.toHaveBeenCalled();
  });
  it("atalhos desabilitados não consultam nem abrem editor", () => {
    render(<OrderSectionActions scope={scope} order={order} disabled />);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar produto" }));
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    expect(transport.read).not.toHaveBeenCalled();
    expect(transport.editor).not.toHaveBeenCalled();
  });
});
