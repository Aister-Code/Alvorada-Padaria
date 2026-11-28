// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { getFunctionName } from "convex/server";
import type { CentralNotification } from "@/convex/administration/contracts";
import type { Id } from "@/convex/_generated/dataModel";
import { AdministrativeArrivalNotice } from "./AdministrativeArrivalNotice";
import { AdministrativeArrivalProvider } from "./AdministrativeArrivalPlacement";
import { OperationalViewport } from "./OperationalViewport";
import { MainOperationalOverview } from "./MainOperationalOverview";
const fixture = vi.hoisted(() => ({
  entries: [] as CentralNotification[],
  open: vi.fn(),
  chat: vi.fn(),
  mutation: vi.fn(),
  chatFailure: false,
}));
vi.mock("@/auth/sessionCredential", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/sessionCredential")>()),
  useOperatorAccess: () => ({
    credential: "session",
    operator: { role: "gerente", units: ["matriz"] },
  }),
}));
vi.mock("@/pages/chat/NativeChatProvider", () => ({
  useNativeChat: () => ({ openChat: fixture.chat }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("./authorizationFeedback", () => ({
  createAuthorizationFeedback: () => ({
    activate: vi.fn(),
    reconcile: vi.fn(),
    dispose: vi.fn(),
    notify: vi.fn(),
  }),
  authorizationPreferences: () => ({ vibration: false, system: false }),
}));
vi.mock("convex/react", () => ({
  useMutation: () => fixture.mutation,
  useQuery: (ref: Parameters<typeof getFunctionName>[0]) => {
    if (fixture.chatFailure && getFunctionName(ref) === "chat/native:context")
      throw new Error("chat_temporarily_unavailable");
    return getFunctionName(ref) === "chat/native:context"
      ? {
          available: true,
          arrivals: [
            {
              threadId: "thread-one",
              name: "Aister · #000002",
              preview: "Pode confirmar?",
              pending: true,
            },
          ],
          orders: [],
        }
      : getFunctionName(ref) === "administration/central:notificationSnapshot"
        ? fixture.entries
        : undefined;
  },
}));
const authorization: CentralNotification = {
  key: "auth:one",
  fingerprint: "one",
  kind: "request",
  source: "message",
  title: "Desconto de R$ 12,00",
  sender: "Marina",
  area: "pedidos",
  date: "2026-10-22T12:00:00Z",
  acknowledged: false,
  requiresAuthorization: true,
  financialAuthorization: true,
  customerName: "Carla",
  orderNumber: "#000008",
};
const correction: CentralNotification = {
  key: "correction:one",
  fingerprint: "one",
  kind: "task",
  source: "correction",
  title: "Item sem identificação",
  note: "Item sem identificação",
  sender: "Rafael",
  area: "pedidos",
  date: "2026-10-22T12:00:00Z",
  acknowledged: false,
  requiresAuthorization: false,
  customerName: "Aister",
  orderNumber: "#000002",
  orderSectorLabel: "Delivery",
  responsibleSectorLabel: "Separação",
  order: {
    kind: "catalog",
    requestId: "order-one" as Id<"catalogOrderRequests">,
  },
};
beforeEach(() => {
  fixture.chatFailure = false;
  fixture.entries = [authorization, correction];
  vi.clearAllMocks();
});
afterEach(cleanup);
afterEach(() => vi.restoreAllMocks());
function setup(presentation?: "shortcut") {
  return render(
    <MemoryRouter>
      <AdministrativeArrivalProvider>
        <OperationalViewport
          notice={<AdministrativeArrivalNotice onOpen={fixture.open} />}
        >
          <MainOperationalOverview credential="session" unit="matriz" presentation={presentation} />
        </OperationalViewport>
      </AdministrativeArrivalProvider>
    </MemoryRouter>,
  );
}
it("DEC670 abre a conversa existente pelo atalho Mensagens do Caixa", () => {
  setup("shortcut");
  const shortcut = screen.getByRole("button", { name: "Mensagens" });
  expect(shortcut.textContent).toBe("Mensagens");
  fireEvent.click(shortcut);
  fireEvent.click(screen.getByRole("button", { name: /Aister · #000002/ }));
  expect(fixture.chat).toHaveBeenCalledWith(
    { audience: "operator", credential: "session", unit: "matriz" },
    { kind: "thread", threadId: "thread-one" },
  );
});
describe("DEC432: avisos canônicos visíveis sem duplicação", () => {
  it("uma falha de mensagens preserva correções e autorização sem inventar zero", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fixture.chatFailure = true;
    setup();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /^Urgente · Desconto/ }),
      ).toBeTruthy(),
    );
    const messages = screen.getByRole("button", {
      name: "Mensagens do atendimento",
    });
    expect(messages.textContent).toContain("—");
    expect(messages.hasAttribute("disabled")).toBe(true);
    expect(
      screen
        .getByRole("button", { name: "A corrigir, 1 pedido" })
        .hasAttribute("disabled"),
    ).toBe(false);
  });
  it("relocaliza uma única autorização na principal sem dar ciência ou decidir ao abrir", async () => {
    const { container } = setup();
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: /^Urgente · Desconto/ }),
      ).toHaveLength(1),
    );
    expect(
      container.querySelector("[data-authorization-arrival-slot]"),
    ).toBeNull();
    const host = container.querySelector(
      "[data-operational-notice-presentation]",
    );
    expect(host?.querySelector("[role=alert]")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /^Urgente · Desconto/ }),
    );
    expect(fixture.open).toHaveBeenCalledOnce();
    expect(fixture.mutation).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: /^Urgente · Desconto/ }),
    ).toBeTruthy();
    expect(screen.queryByText("Atendimento aberto")).toBeNull();
  });
  it("abre a correção com cliente, pedido e setor preservando histórico e tarefa", async () => {
    setup();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "A corrigir, 1 pedido" })
          .textContent,
      ).toContain("A corrigir"),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "A corrigir, 1 pedido" }),
    );
    expect(screen.getByRole("heading", { name: "A corrigir" })).toBeTruthy();
    expect(screen.getByText("Aister")).toBeTruthy();
    expect(screen.getByText(/Delivery/)).toBeTruthy();
    expect(fixture.mutation).not.toHaveBeenCalled();
  });
  it.each([false, true])(
    "preserva impedimento ativo sem duplicar a correção espelhada, tarefa=%s",
    async (withTask) => {
      const impediment: CentralNotification = {
        ...correction,
        key: "fulfillment:one",
        source: "fulfillment",
        status: "correction_pending",
        note: "Impedimento: Item sem identificação",
        conferenceReady: true,
      };
      fixture.entries = [
        authorization,
        impediment,
        ...(withTask ? [correction] : []),
      ];
      setup();
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "A corrigir, 1 pedido" })
            .textContent,
        ).toContain("1"),
      );
      const button = screen.getByRole("button", {
        name: "A corrigir, 1 pedido",
      });
      expect(button.textContent).not.toContain("2");
      expect(button.hasAttribute("disabled")).toBe(false);
      expect(fixture.mutation).not.toHaveBeenCalled();
    },
  );
  it("mensagens contam conversas pendentes e abrem o chat existente", () => {
    setup();
    fireEvent.click(
      screen.getByRole("button", { name: "Mensagens do atendimento" }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Aister · #000002/ }));
    expect(fixture.chat).toHaveBeenCalledWith(
      { audience: "operator", credential: "session", unit: "matriz" },
      { kind: "thread", threadId: "thread-one" },
    );
    expect(fixture.mutation).not.toHaveBeenCalled();
  });
});

it("DEC535 Mensagens abre diretamente a conversa no módulo sem modal intermediário", () => {
  render(
    <MainOperationalOverview
      credential="session"
      unit="matriz"
      presentation="contents"
    />,
  );
  expect(
    screen.queryByRole("button", { name: "Mensagens do atendimento" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Aister · #000002/ }));
  expect(fixture.chat).toHaveBeenCalledWith(
    { audience: "operator", credential: "session", unit: "matriz" },
    { kind: "thread", threadId: "thread-one" },
  );
  expect(fixture.mutation).not.toHaveBeenCalled();
});
