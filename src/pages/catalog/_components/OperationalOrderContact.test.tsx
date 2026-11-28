// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { OperationalOrderContact } from "./OperationalOrderContact";
import { OrderSummaryCard, OperationalOrderHeading } from "./OrderSummaryCard";
import {
  ReceptionQueuePresentation,
  TableQueuePresentation,
} from "./OrderQueueLayout";
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
const state = vi.hoisted(() => ({
  read: vi.fn(),
  writes: vi.fn(),
  openChat: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    state.read(getFunctionName(ref), args),
  useMutation: () => state.writes,
}));
vi.mock("@/pages/chat/NativeChatProvider", () => ({
  useNativeChat: () => ({ openChat: state.openChat }),
}));
const props = {
  credential: "a".repeat(64),
  unit: "matriz",
  order: { kind: "presencial" as const, pedidoId: "pedido-338" as never },
  protocol: "#338001",
};
const conversation = {
  threadId: null,
  name: "Ana",
  target: { kind: "order", order: props.order },
  status: null,
  version: 0,
  lastSeq: 0,
  lastIncomingSeq: 0,
  lastReadSeq: 0,
  unreadCount: 0,
  pending: false,
};
beforeEach(() => {
  vi.clearAllMocks();
  state.read.mockReturnValue(conversation);
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
  localStorage.clear();
});

describe("DEC539 telefone WhatsApp expandido e conversa interna independente", () => {
  function card(kind: string, phone: string | undefined) {
    return (
      <OrderSummaryCard
        compact
        operational
        counterSheet={kind === "counter"}
        revealDetails
        title="Pedido #338001"
        protocol="338001"
        heading={<OperationalOrderHeading name="Ana" timestamp={Date.now()} />}
        facts={{ itemSummary: "", basketNumbers: [], phone }}
        tools={<OperationalOrderContact {...props} />}
        footerAction={<button>Concluir preparo</button>}
        orderItems={<p>Item autorizado</p>}
      />
    );
  }
  it.each(["counter", "table", "reception", "operational"])(
    "mostra WhatsApp do número autorizado uma vez no cabeçalho, sem enviar ou alterar conversa interna, em %s",
    (kind) => {
      localStorage.setItem("alvorada_order_queue_view", "grid");
      localStorage.setItem("alvorada_table_queue_view", "grid");
      const body = card(kind, "69992720689");
      const view = render(
        kind === "table" ? (
          <TableQueuePresentation enabled>{body}</TableQueuePresentation>
        ) : kind === "reception" ? (
          <ReceptionQueuePresentation enabled>
            {body}
          </ReceptionQueuePresentation>
        ) : (
          body
        ),
      );
      const button = screen.getByRole("link", {
        name: "Abrir WhatsApp do cliente: 69992720689",
      });
      const line = button.closest("[data-order-card-header-phone]")!;
      expect(line).toBeTruthy();
      expect(button.textContent).toContain("69992720689");
      const meta = view.container.querySelector("[data-order-card-meta]")!;
      expect(
        line.compareDocumentPosition(meta) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        view.container.querySelector("[data-order-card-primary-action]")
          ?.textContent,
      ).not.toContain("69992720689");
      expect(view.container.querySelectorAll('a[href^="tel:"]')).toHaveLength(
        0,
      );
      expect(button.getAttribute("href")).toBe("https://wa.me/5569992720689");
      expect(button.getAttribute("href")).not.toContain("text=");
      expect(button.getAttribute("target")).toBe("_blank");
      expect(button.getAttribute("rel")).toContain("noopener");
      expect(screen.getAllByText("69992720689")).toHaveLength(1);
      expect(state.openChat).not.toHaveBeenCalled();
      expect(state.writes).not.toHaveBeenCalled();
    },
  );
  it("telefone autorizado oferece WhatsApp sem criar uma conversa interna", () => {
    state.read.mockReturnValue(null);
    const view = render(card("counter", "69992720689"));
    expect(
      screen.getByText("69992720689").closest("[data-order-card-header-phone]"),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Conversar/ })).toBeNull();
    expect(
      screen.getByRole("link", { name: /Abrir WhatsApp/ }).getAttribute("href"),
    ).toBe("https://wa.me/5569992720689");
    expect(view.container.querySelector('a[href^="tel:"]')).toBeNull();
    expect(state.openChat).not.toHaveBeenCalled();
    expect(state.writes).not.toHaveBeenCalled();
  });
  it("ao recolher mantém o chat interno por ícone e ao expandir volta ao link explícito de WhatsApp", () => {
    localStorage.setItem("alvorada_order_queue_view", "grid");
    const view = render(card("counter", "69992720689"));
    fireEvent.click(
      screen.getByRole("button", { name: "Recolher pedido #338001" }),
    );
    expect(
      view.container.querySelector("[data-order-card-header-phone]"),
    ).toBeNull();
    const compact = screen.getByRole("button", {
      name: "Conversar com Ana — #338001",
    });
    expect(compact.textContent).toBe("");
    fireEvent.click(
      screen.getByRole("button", { name: "Expandir pedido #338001" }),
    );
    expect(
      screen.getByRole("link", {
        name: "Abrir WhatsApp do cliente: 69992720689",
      }).textContent,
    ).toBe("69992720689");
    expect(state.writes).not.toHaveBeenCalled();
  });
  it("sem telefone mantém a conversa por ícone e não cria uma linha vazia", () => {
    const view = render(card("counter", undefined));
    expect(
      view.container.querySelector("[data-order-card-header-phone]"),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Conversar com Ana — #338001" }),
    ).toBeTruthy();
  });
  it("número inválido não vira destino WhatsApp", () => {
    render(card("counter", "Não informado"));
    expect(screen.queryByRole("link", { name: /WhatsApp/ })).toBeNull();
    expect(
      screen.getByRole("button", { name: /Conversar com Ana/ }),
    ).toBeTruthy();
    expect(state.writes).not.toHaveBeenCalled();
  });
});

it.each([false, true])(
  "DEC-360 mantém alerta de conversa no resumo e ao expandir/recolher, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const component = () => (
      <OrderSummaryCard
        compact
        operational
        title="Pedido #338001"
        protocol="338001"
        heading={<OperationalOrderHeading name="Ana" />}
        tools={<OperationalOrderContact {...props} />}
      />
    );
    const view = render(component());
    expect(
      view.container.querySelector("[data-native-contact-pending]"),
    ).toBeNull();
    state.read.mockReturnValue({
      ...conversation,
      pending: true,
      status: "pending",
      unreadCount: 1,
    });
    view.rerender(component());
    expect(
      view.container.querySelector("[data-native-contact-pending]"),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));
    fireEvent.click(screen.getByRole("button", { name: /Recolher pedido/ }));
    expect(
      view.container.querySelector("[data-native-contact-pending]"),
    ).toBeTruthy();
    expect(state.openChat).not.toHaveBeenCalled();
    expect(state.writes).not.toHaveBeenCalled();
    state.read.mockReturnValue({
      ...conversation,
      pending: false,
      status: "done",
      unreadCount: 0,
    });
    view.rerender(component());
    expect(
      view.container.querySelector("[data-native-contact-pending]"),
    ).toBeNull();
  },
);
describe("DEC-338 chat nativo por pedido", () => {
  it.each(["grid", "list"])(
    "DEC-380 conversa única entre impressão e cancelamento em %s, abrir mantém alerta",
    (view) => {
      localStorage.setItem("alvorada_order_queue_view", view);
      state.read.mockReturnValue({
        ...conversation,
        pending: true,
        status: "pending",
        unreadCount: 1,
      });
      const result = render(
        <OrderSummaryCard
          compact
          operational
          title="Pedido #338001"
          protocol="338001"
          heading={<OperationalOrderHeading name="Ana" />}
          tools={
            <>
              <button>Imprimir</button>
              <OperationalOrderContact {...props} />
            </>
          }
          actions={<button>Cancelar</button>}
        />,
      );
      const chat = screen.getByRole("button", { name: /Conversar com Ana/ }),
        host = result.container.querySelector("[data-order-card-contact-host]");
      expect(host?.contains(chat)).toBe(true);
      expect(host?.previousElementSibling?.textContent).toBe("Imprimir");
      expect(host?.nextElementSibling?.textContent).toBe("Cancelar");
      expect(
        result.container
          .querySelector("[data-order-card-tools]")
          ?.contains(chat),
      ).toBe(true);
      fireEvent.click(chat);
      expect(state.openChat).toHaveBeenCalledOnce();
      expect(state.writes).not.toHaveBeenCalled();
      expect(
        result.container.querySelectorAll("[data-native-contact-pending]"),
      ).toHaveLength(1);
      localStorage.clear();
    },
  );
  it("abre o ERP com a referência autorizada, sem link externo, envio, leitura ou alteração de estado", () => {
    render(<OperationalOrderContact {...props} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Conversar com Ana — #338001" }),
    );
    expect(state.read).toHaveBeenCalledWith("chat/native:conversation", {
      scope: {
        audience: "operator",
        credential: props.credential,
        unit: props.unit,
      },
      target: { kind: "order", order: props.order },
    });
    expect(state.openChat).toHaveBeenCalledWith(
      { audience: "operator", credential: props.credential, unit: props.unit },
      { kind: "order", order: props.order },
    );
    expect(screen.queryByRole("link")).toBeNull();
    expect(document.body.innerHTML).not.toContain("wa.me");
    expect(state.writes).not.toHaveBeenCalled();
  });
  it("não oferece ponte para pedido sem contexto comprovado ou acesso autorizado", () => {
    state.read.mockReturnValue(null);
    render(<OperationalOrderContact {...props} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(state.openChat).not.toHaveBeenCalled();
  });
  it("DEC383: atendimento lido mantém a cor azul e nova mensagem conserva sinal próprio", () => {
    state.read.mockReturnValue({
      ...conversation,
      threadId: "thread",
      pending: true,
      status: "active",
      unreadCount: 0,
      responsibleName: "Ruth",
    });
    const view = render(<OperationalOrderContact {...props} />);
    expect(
      view.container.querySelector("[data-native-contact-pending]"),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button"));
    expect(
      view.container.querySelector("[data-native-contact-pending]"),
    ).toBeNull();
    expect(state.writes).not.toHaveBeenCalled();
    state.read.mockReturnValue({
      ...conversation,
      threadId: "thread",
      status: "done",
      pending: false,
    });
    view.rerender(<OperationalOrderContact {...props} />);
    expect(
      view.container.querySelector("[data-native-contact-pending]"),
    ).toBeNull();
    state.read.mockReturnValue({
      ...conversation,
      threadId: "thread",
      status: "pending",
      unreadCount: 1,
      pending: true,
    });
    view.rerender(<OperationalOrderContact {...props} />);
    expect(
      view.container.querySelector("[data-native-contact-pending]"),
    ).not.toBeNull();
    expect(screen.getByRole("button").getAttribute("aria-label")).toContain(
      "A responder",
    );
    expect(state.writes).not.toHaveBeenCalled();
  });
  it("resumo neutro permanece limpo; o estado real abre o mesmo chat para assumir ou concluir", () => {
    const view = render(
      <OperationalOrderContact {...props} presentation="status" />,
    );
    expect(screen.queryByRole("button")).toBeNull();
    state.read.mockReturnValue({
      ...conversation,
      status: "active",
      pending: true,
      responsibleName: "Ruth",
    });
    view.rerender(<OperationalOrderContact {...props} presentation="status" />);
    expect(screen.getByText("Ruth")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: /Conversa do pedido.*Em atendimento/,
      }),
    );
    expect(state.openChat).toHaveBeenCalledOnce();
    expect(state.writes).not.toHaveBeenCalled();
    expect(screen.queryByText(/manual|WhatsApp/)).toBeNull();
  });
  it("não depende de telefone ou número WhatsApp ativo; conserva a unidade da conversa", () => {
    render(<OperationalOrderContact {...props} unit="filial" />);
    fireEvent.click(screen.getByRole("button"));
    expect(state.openChat).toHaveBeenCalledWith(
      expect.objectContaining({ unit: "filial" }),
      { kind: "order", order: props.order },
    );
  });
});
