// @vitest-environment jsdom
import { fireEvent, render, screen, within, cleanup } from "@testing-library/react";
import { useState } from "react";
import { Bike, Store } from "lucide-react";
import { getFunctionName } from "convex/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OperationalHomeCards } from "./OperationalHomeCards";
import type { OperationalHomeWorkspace } from "./OperationalHome";
import { OperationalPageGuide, PageGuidePreference } from "./OperationalPageGuide";
import { OperatorAppearanceProvider, operatorPreferencesKey } from "@/components/providers/operatorAppearance";
import { OperatorContext } from "@/auth/sessionCredential";

const fixture = vi.hoisted(() => ({ revision: "balcao-v1" }));
vi.mock("convex/react", async (original) => ({
  ...await original<typeof import("convex/react")>(),
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: { context?: string } | "skip") => {
    if (args === "skip") return undefined;
    const name = getFunctionName(ref);
    if (name === "catalog/tracking:operatorDashboard")
      return { received: 0, preparing: 0, ready: 1, completed: 2 };
    if (name !== "operations/queueNotices:snapshot") return undefined;
    const counts = args.context === "delivery"
      ? { received: 0, preparing: 0, ready: 1, delivery: 3, returning: 2, settlement: 5, completed: 2 }
      : { balcao: 3, open: 1, preparing: 1, ready: 1 };
    return {
      queues: Object.entries(counts).map(([value, count]) => ({
        value, count, available: true, unread: false,
        revision: args.context === "presencial" ? fixture.revision : value,
      })),
    };
  },
}));

function Sheet() {
  const [expanded, setExpanded] = useState(false);
  return <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>Pedido 000007</button>;
}

function Workspace({ canUseCounter = true, onOpen = vi.fn() }: {
  canUseCounter?: boolean;
  onOpen?: OperationalHomeWorkspace["onOpenOption"];
}) {
  const [selected, onSelect] = useState<OperationalHomeWorkspace["selected"]>("delivery");
  const [closed, setClosed] = useState(false);
  return <OperationalHomeCards scope={{ credential: "sessao-teste", unit: "matriz" }}
    deliveryCollapsed={closed} toggleDelivery={() => setClosed((previous) => !previous)}
    workspace={{
      selected, disabled: false, onSelect, onOpenOption: onOpen,
      sectors: [
        { page: "delivery", label: "Delivery", icon: Bike },
        ...(canUseCounter ? [{ page: "presencial" as const, label: "Balcão", icon: Store }] : []),
      ],
      panels: { delivery: <Sheet />, presencial: <p>Fila do balcão</p> },
    }} />;
}

beforeEach(() => { fixture.revision = "balcao-v1"; });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.removeItem(operatorPreferencesKey("guia-teste"));
});

describe("Cartões operacionais do Início", () => {
  it("conta pedidos em andamento sem incluir Concluídos e mantém a ficha ao recolher", () => {
    render(<Workspace />);
    const delivery = screen.getByRole("button", { name: /^Delivery$/ });
    expect(delivery.getAttribute("aria-description")).toBe("11 pedidos em aberto");
    fireEvent.click(screen.getByRole("button", { name: "Pedido 000007" }));
    fireEvent.click(screen.getByRole("button", { name: "Recolher Delivery" }));
    expect(screen.queryByRole("button", { name: "Pedido 000007" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Expandir Delivery" }));
    expect(screen.getByRole("button", { name: "Pedido 000007", expanded: true })).toBeTruthy();
  });

  it("abre a etapa solicitada e exibe Abertos como parte do total real do Balcão", () => {
    const open = vi.fn();
    render(<Workspace onOpen={open} />);
    const counter = within(screen.getByRole("navigation", { name: "Opções de Balcão" }));
    expect(counter.getByRole("button", { name: "Todos do balcão" }).getAttribute("aria-description")).toBe("3, 1 aberto");
    fireEvent.click(counter.getByRole("button", { name: /Prontos/ }));
    expect(open).toHaveBeenCalledWith("presencial", "ready");
  });

  it("destaca atualização com o mesmo total e encerra o destaque ao entrar", () => {
    const { rerender } = render(<Workspace />);
    const counter = screen.getByRole("button", { name: "Balcão" });
    fireEvent.click(counter);
    fireEvent.click(screen.getByRole("button", { name: "Delivery" }));
    expect(counter.closest("section")?.hasAttribute("data-novelty")).toBe(false);
    fixture.revision = "balcao-v2";
    rerender(<Workspace />);
    expect(counter.closest("section")?.hasAttribute("data-novelty")).toBe(true);
    fireEvent.click(counter);
    expect(counter.closest("section")?.hasAttribute("data-novelty")).toBe(false);
  });

  it("mostra apenas os setores autorizados recebidos da navegação", () => {
    render(<Workspace canUseCounter={false} />);
    expect(screen.queryByRole("button", { name: "Balcão" })).toBeNull();
    expect(screen.getByRole("button", { name: "Delivery" })).toBeTruthy();
  });
});

it("lê a seção em português e aplica a preferência do Guia em outra tela", () => {
  const speak = vi.fn();
  const cancel = vi.fn();
  vi.stubGlobal("speechSynthesis", { speak, cancel });
  vi.stubGlobal("SpeechSynthesisUtterance", class {
    constructor(readonly text: string) {}
  });
  const operator = { operatorId: "guia-teste", name: "Guia", role: "gerente", units: ["matriz"] };
  const access = { credential: "sessao-teste", ready: true, operator, login: vi.fn(), logout: vi.fn() };
  const wrap = (title: string) => <MemoryRouter><OperatorContext.Provider value={access}>
    <OperatorAppearanceProvider>
      <OperationalPageGuide title={title} />
      <PageGuidePreference />
    </OperatorAppearanceProvider>
  </OperatorContext.Provider></MemoryRouter>;
  const { rerender } = render(wrap("Delivery"));
  fireEvent.click(screen.getByRole("button", { name: "Guia da Página" }));
  const dialog = screen.getByRole("dialog", { name: /Guia da Página/ });
  fireEvent.click(within(dialog).getByRole("button", { name: /Ouvir.*Topo e filtros/ }));
  expect(speak).toHaveBeenCalledWith(expect.objectContaining({
    lang: "pt-BR", text: expect.stringContaining("pedidos em aberto"),
  }));
  fireEvent.click(within(dialog).getByRole("button", { name: /Parar áudio/ }));
  expect(cancel).toHaveBeenCalledTimes(2);
  fireEvent.keyDown(dialog, { key: "Escape" });
  fireEvent.click(screen.getByRole("switch", { name: /Exibir Guia da Página/ }));
  rerender(wrap("Caixa"));
  expect(screen.queryByRole("button", { name: "Guia da Página" })).toBeNull();
  expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("false");
});
