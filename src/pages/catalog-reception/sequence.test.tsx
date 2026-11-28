// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { getFunctionName } from "convex/server";
import { OperatorContext } from "@/auth/sessionCredential";
import Page from "./page";
const query = vi.hoisted(() => vi.fn());
const manualContacts = vi.hoisted(() => ({
  orders: [] as Array<{
    orderKey: string;
    status: "pending" | "active";
    deliveryQueue?: string;
  }>,
}));
vi.mock("../catalog/_components/useManualOrderContacts", () => ({
  useManualOrderContacts: () => manualContacts,
}));
const notices = vi.hoisted(() => ({
  data: { queues: [{ value: "separacao", available: true, unread: false }] },
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(ref);
    if (name === "production/stations:access") return { manager: true, stations: [] };
    if (name === "operations/manualChannels:read") return { share: true, catalogUrl: "/cardapio" };
    if (name === "catalog/tracking:operatorDashboard") return query(ref, args);
    return undefined;
  },
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/pages/dashboard/_lib/useOperationalQueueNotices", () => ({
  useOperationalQueueNotices: () => ({ data: notices.data }),
  useQueueRowsViewed: vi.fn(),
}));
vi.mock("@/pages/dashboard/_components/WhatsAppAuthorizedAction", () => ({
  WhatsAppAuthorizedAction: () => null,
}));
vi.mock("../catalog/page", () => ({
  CatalogReadingSurface: ({ children }: { children: ReactNode }) => children,
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button type="button" aria-label="Fechar" onClick={onClose}>
      ×
    </button>
  ),
}));
vi.mock("../catalog/_components/OrderTracking", () => ({
  TrackingBoundary: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("../whatsapp/CatalogReceptionPanel", () => ({
  CatalogReceptionPanel: ({
    view,
    title,
    embedded,
    queue,
    includePdvInitial,
  }: {
    view?: string;
    title: string;
    embedded?: boolean;
    queue?: string;
    includePdvInitial?: boolean;
  }) => (
    <div
      data-testid="queue"
      data-view={view ?? "received"}
      data-queue={queue}
      data-pdv-initial={String(includePdvInitial)}
      data-embedded={String(embedded)}
    >
      {title}
    </div>
  ),
}));
vi.mock("../production/CatalogWorkPanel", () => ({
  CatalogWorkPanel: () => <p>Fila do setor</p>,
}));
vi.mock("../operations/DispatchPanel", () => ({
  DispatchPanel: () => <p>Etapas da entrega</p>,
}));
beforeEach(() => {
  manualContacts.orders = [];
  notices.data = {
    queues: [{ value: "separacao", available: true, unread: false }],
  };
});
afterEach(cleanup);
function view(initialStage?: "accepted" | "preparing") {
  query.mockReturnValue({
    received: 3,
    accepted: 2,
    preparing: 3,
    started: 1,
    ready: 4,
    delivery: 2,
    separation: 1,
    latest: null,
  });
  return render(
    <OperatorContext.Provider
      value={{
        credential: "a".repeat(64),
        operator: {
          name: "Ruth",
          operatorId: "001",
          role: "proprietaria",
          units: ["matriz"],
        },
        ready: true,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <Page onBack={vi.fn()} initialStage={initialStage} />
    </OperatorContext.Provider>,
  );
}
function openQueues() {
  fireEvent.click(
    screen.getByRole("button", { name: "Escolher fila de Delivery" }),
  );
  return screen.getByRole("dialog", { name: "Etapas de Delivery" });
}
function chooseQueue(name: string) {
  fireEvent.click(within(openQueues()).getByRole("button", { name }));
}
describe("DEC-CATALOGO-331: etapas, setor e consultas no título seletor", () => {
  it("DEC599 mantém Acerto na sequência e as consultas e o setor em grupos próprios", () => {
    view();
    expect(screen.queryByRole("navigation", { name: "Delivery" })).toBeNull();
    expect(
      screen.queryByRole("navigation", { name: "Consultas e setores" }),
    ).toBeNull();
    expect(screen.getByTestId("queue").getAttribute("data-embedded")).toBe(
      "true",
    );
    const picker = openQueues();
    const steps = within(picker).getByRole("region", { name: "Etapas" });
    expect(
      within(steps)
        .getAllByRole("button")
        .filter((b) => b.hasAttribute("aria-pressed"))
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Recebidos", "Em preparo", "Prontos", "Entrega", "Acerto", "Concluídos"]);
    expect(
      within(within(picker).getByRole("region", { name: "Setor" }))
        .getAllByRole("button")
        .filter((b) => b.hasAttribute("aria-pressed"))
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Separação"]);
    expect(
      within(within(picker).getByRole("region", { name: "Consultas" }))
        .getAllByRole("button")
        .filter((b) => b.hasAttribute("aria-pressed"))
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Todos", "Histórico"]);
    expect(within(steps).queryByRole("button", { name: "Aceitos" })).toBeNull();
    expect(
      within(steps).getByRole("button", { name: "Em preparo" }).textContent,
    ).toContain("3");
    fireEvent.click(within(steps).getByRole("button", { name: "Em preparo" }));
    expect(
      screen.queryByRole("dialog", { name: "Etapas de Delivery" }),
    ).toBeNull();
    expect(screen.getByTestId("queue").getAttribute("data-view")).toBe(
      "preparing",
    );
    expect(
      within(openQueues())
        .getAllByRole("button")
        .filter((b) => b.getAttribute("aria-pressed") === "true"),
    ).toHaveLength(1);
  });
  it.each(["accepted", "preparing"] as const)(
    "atalho do resumo %s abre o estado exato",
    (stage) => {
      view(stage);
      expect(screen.getByTestId("queue").getAttribute("data-view")).toBe(
        "preparing",
      );
    },
  );
  it("Todos e Histórico continuam consultáveis sem entrar nas etapas de produção", () => {
    view();
    chooseQueue("Todos");
    expect(screen.getByTestId("queue").getAttribute("data-view")).toBe("all");
    chooseQueue("Histórico");
    expect(screen.getByTestId("queue").getAttribute("data-view")).toBe(
      "history",
    );
    chooseQueue("Separação");
    expect(screen.getByText("Fila do setor")).toBeTruthy();
  });
  it("não oferece Separação quando o setor não está autorizado", () => {
    notices.data = {
      queues: [{ value: "separacao", available: false, unread: false }],
    };
    view();
    const picker = within(openQueues());
    expect(picker.queryByRole("region", { name: "Setor" })).toBeNull();
    expect(picker.queryByRole("button", { name: "Separação" })).toBeNull();
    expect(
      picker
        .getByRole("button", { name: "Recebidos" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
});

describe("DEC-CATALOGO-335: conversas pendentes no seletor", () => {
  it("mantém o sinal de conversas em Todos ao alternar filas, sem apagar avisos de pedidos", () => {
    view();
    manualContacts.orders = [
      { orderKey: "catalog:one", status: "pending", deliveryQueue: "received" },
      { orderKey: "catalog:two", status: "active", deliveryQueue: "preparing" },
      { orderKey: "presencial:three", status: "pending" },
    ];
    notices.data = {
      queues: [{ value: "separacao", available: true, unread: true }],
    };
    chooseQueue("Em preparo");
    const picker = within(openQueues());
    const all = picker.getByRole("button", { name: "Todos · 2 a responder" });
    expect(all.textContent).toContain("2 a responder");
    expect(all.textContent).toContain("Novo");
    expect(
      picker.getByRole("button", { name: "Recebidos" }).textContent,
    ).toContain("Novo");
    const accepted = picker.getByRole("button", { name: "Em preparo" });
    expect(accepted.textContent).toContain("Novo");
    expect(accepted.textContent).toContain("3");
    expect(
      picker.getByRole("button", { name: "Separação" }).textContent,
    ).toContain("Novo");
    fireEvent.click(all);
    expect(manualContacts.orders).toHaveLength(3);
    expect(
      screen.getByRole("button", { name: "Escolher fila de Delivery" })
        .textContent,
    ).toContain("Todos");
  });
});

it("DEC434 — Recebidos permite continuar com o Delivery do PDV", () => {
  view();
  expect(screen.getByTestId("queue").getAttribute("data-pdv-initial")).toBe(
    "true",
  );
});
