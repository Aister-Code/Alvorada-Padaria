// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { OperatorContext } from "@/auth/sessionCredential";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { WhatsAppAuthorizedAction } from "./WhatsAppAuthorizedAction";

const fixture = vi.hoisted(() => ({
  context: undefined as
    | undefined
    | {
        available: boolean;
        unreadCount: number;
        arrivals: never[];
        orders: never[];
      },
  query: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    fixture.query(getFunctionName(ref), args);
    return fixture.context;
  },
}));
beforeEach(() => {
  fixture.context = {
    available: true,
    unreadCount: 0,
    arrivals: [],
    orders: [],
  };
  fixture.query.mockReset();
});
afterEach(cleanup);

function setup(
  phone?: string | null,
  unit = "matriz",
  credential: string | null = "a".repeat(64),
) {
  const navigate = vi.fn();
  const tree = () => (
    <OperatorContext.Provider
      value={{
        ready: true,
        credential,
        operator: {
          operatorId: "test",
          name: "Colaboradora",
          role: "atendente",
          units: [unit],
        },
        login: vi.fn(),
        logout: async () => {},
      }}
    >
      <OperationalNavigationContext.Provider
        value={{ page: "delivery", navigate }}
      >
        <WhatsAppAuthorizedAction unit={unit} phone={phone} />
      </OperationalNavigationContext.Provider>
    </OperatorContext.Provider>
  );
  const view = render(tree());
  return { navigate, tree, ...view };
}

describe("DEC-CATALOGO-338: atalho de conversas nativas autorizado", () => {
  it("aguarda o servidor e omite o atalho quando não há permissão", () => {
    fixture.context = undefined;
    const view = setup();
    expect(view.container.querySelector("button,a")).toBeNull();
    fixture.context = {
      available: false,
      unreadCount: 0,
      arrivals: [],
      orders: [],
    };
    view.rerender(view.tree());
    expect(view.container.querySelector("button,a")).toBeNull();
  });
  it("não consulta nem mostra atalho sem credencial ou provider", () => {
    const missing = setup(undefined, "matriz", null);
    expect(missing.container.querySelector("button,a")).toBeNull();
    expect(fixture.query).not.toHaveBeenCalled();
    cleanup();
    const withoutProvider = render(<WhatsAppAuthorizedAction unit="matriz" />);
    expect(withoutProvider.container.querySelector("button,a")).toBeNull();
    expect(fixture.query).not.toHaveBeenCalled();
  });
  it.each([320, 1280])(
    "abre a inbox interna na largura %ipx, sem telefone ativo nem link externo",
    (width) => {
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        value: width,
      });
      const { navigate, container } = setup(undefined, "filial");
      const button = screen.getByRole("button", { name: "Abrir conversas" });
      expect(button.className).toContain("h-11 w-11");
      expect(button.querySelector(".lucide-message-circle")).toBeTruthy();
      fireEvent.click(button);
      expect(navigate).toHaveBeenCalledWith("whatsapp");
      expect(fixture.query).toHaveBeenCalledWith("chat/native:context", {
        scope: {
          audience: "operator",
          credential: "a".repeat(64),
          unit: "filial",
        },
      });
      expect(
        fixture.query.mock.calls.every(
          ([name]) => name === "chat/native:context",
        ),
      ).toBe(true);
      expect(container.querySelector("a")).toBeNull();
    },
  );
  it("telefone fornecido continua abrindo conversas internas sem produzir link WhatsApp", () => {
    const { navigate, container } = setup("+55 (69) 99999-0000");
    fireEvent.click(screen.getByRole("button", { name: "Abrir conversas" }));
    expect(navigate).toHaveBeenCalledWith("whatsapp");
    expect(container.querySelector("a")).toBeNull();
  });
  it("remove o atalho quando a autorização é revogada", () => {
    const view = setup();
    expect(
      screen.getByRole("button", { name: "Abrir conversas" }),
    ).toBeTruthy();
    fixture.context = {
      available: false,
      unreadCount: 0,
      arrivals: [],
      orders: [],
    };
    view.rerender(view.tree());
    expect(
      screen.queryByRole("button", { name: "Abrir conversas" }),
    ).toBeNull();
    expect(view.navigate).not.toHaveBeenCalled();
  });
  it("mantém o atalho inativo quando a navegação interna não está disponível", () => {
    render(
      <OperatorContext.Provider
        value={{
          ready: true,
          credential: "a".repeat(64),
          operator: {
            operatorId: "test",
            name: "Colaboradora",
            role: "atendente",
            units: ["matriz"],
          },
          login: vi.fn(),
          logout: async () => {},
        }}
      >
        <WhatsAppAuthorizedAction unit="matriz" />
      </OperatorContext.Provider>,
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Abrir conversas",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });
});
