// @vitest-environment jsdom
import { fireEvent, render, screen, within, cleanup } from "@testing-library/react";
import { useState } from "react";
import { Bike, Store } from "lucide-react";
import { getFunctionName } from "convex/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OperationalHomeCards, OperationalSectorPanels } from "./OperationalHomeCards";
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
      : { balcao: 15, open: 9, preparing: 6, ready: 0 };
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
  return <div data-testid="fila-delivery">
    <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>Pedido 000007</button>
  </div>;
}

function Workspace({ canUseCounter = true, onOpen = vi.fn() }: {
  canUseCounter?: boolean;
  onOpen?: OperationalHomeWorkspace["onOpenOption"];
}) {
  const [selected, onSelect] = useState<OperationalHomeWorkspace["selected"]>();
  const workspace: OperationalHomeWorkspace = {
    selected, disabled: false, onSelect, onOpenOption: onOpen,
    sectors: [
      { page: "delivery", label: "Delivery", icon: Bike },
      ...(canUseCounter ? [{ page: "presencial" as const, label: "Balcão", icon: Store }] : []),
    ],
    panels: { delivery: <Sheet />, presencial: <p>Fila do balcão</p> },
  };
  const scope = { credential: "sessao-teste", unit: "matriz" };
  return <>
    <div hidden={Boolean(selected)}><OperationalHomeCards scope={scope} workspace={workspace} /></div>
    <OperationalSectorPanels workspace={workspace} scope={scope} visible={Boolean(selected)} />
    {selected && <button onClick={() => onSelect(undefined)}>Voltar ao Início</button>}
  </>;
}

beforeEach(() => { fixture.revision = "balcao-v1"; });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.removeItem(operatorPreferencesKey("guia-teste"));
});

describe("Cartões operacionais do Início", () => {
  it("conta só pedidos em aberto e reabre a ficha na mesma posição", () => {
    render(<Workspace />);
    const delivery = screen.getByRole("button", { name: "Abrir Delivery" });
    expect(delivery.getAttribute("aria-description")).toContain("11 pedidos em aberto");
    expect(screen.queryByRole("button", { name: "Pedido 000007" })).toBeNull();
    fireEvent.click(delivery);
    fireEvent.click(screen.getByRole("button", { name: "Pedido 000007" }));
    const queue = screen.getByTestId("fila-delivery");
    queue.scrollTop = 160;
    fireEvent.scroll(queue);
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao Início" }));
    expect(screen.queryByRole("button", { name: "Pedido 000007" })).toBeNull();
    queue.scrollTop = 0;
    fireEvent.click(delivery);
    expect(screen.getByRole("button", { name: "Pedido 000007", expanded: true })).toBeTruthy();
    expect(queue.scrollTop).toBe(160);
  });

  it("abre a etapa solicitada e mostra os pedidos que aguardam preparo no total do Balcão", () => {
    const open = vi.fn();
    render(<Workspace onOpen={open} />);
    const card = screen.getByRole("button", { name: "Abrir Balcão" });
    expect(card.querySelector(".home-sector-heading-row .home-sector-total")?.textContent?.trim()).toBe("15");
    expect(within(card).getByText("Aguardando")).toBeTruthy();
    expect(card.getAttribute("aria-description")).toBe("15 pedidos em andamento. Aguardando preparo 9. Em preparo 6. Prontos 0");
    expect([...card.querySelectorAll(".home-sector-summary .home-sector-count")].map((count) => count.textContent))
      .toEqual(["9", "6", "0"]);
    fireEvent.click(card);
    const counter = within(screen.getByRole("navigation", { name: "Opções de Balcão" }));
    const inProgress = counter.getByRole("button", { name: "Em andamento" });
    expect(inProgress.getAttribute("aria-description")).toBe("15, 9 aguardando preparo");
    expect(within(inProgress).getByText("9 aguardando preparo")).toBeTruthy();
    fireEvent.click(counter.getByRole("button", { name: /Prontos/ }));
    expect(open).toHaveBeenCalledWith("presencial", "ready");
  });

  it("destaca atualização com o mesmo total e encerra o destaque ao entrar", () => {
    const { rerender } = render(<Workspace />);
    const counter = screen.getByRole("button", { name: "Abrir Balcão" });
    fireEvent.click(counter);
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao Início" }));
    expect(counter.closest("section")?.hasAttribute("data-novelty")).toBe(false);
    fixture.revision = "balcao-v2";
    rerender(<Workspace />);
    expect(counter.closest("section")?.hasAttribute("data-novelty")).toBe(true);
    expect(counter.querySelector(".home-sector-heading-row .home-sector-novelty-dot")).toBeTruthy();
    fireEvent.click(counter);
    expect(counter.closest("section")?.hasAttribute("data-novelty")).toBe(false);
    expect(counter.querySelector(".home-sector-novelty-dot")).toBeNull();
  });

  it("mostra apenas os setores autorizados recebidos da navegação", () => {
    render(<Workspace canUseCounter={false} />);
    expect(screen.queryByRole("button", { name: "Abrir Balcão" })).toBeNull();
    expect(screen.getByRole("button", { name: "Abrir Delivery" })).toBeTruthy();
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
  const dialog = screen.getByRole("dialog", { name: "Guia do Delivery" });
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

it("abre outro guia dentro do painel e interrompe a leitura ao trocar de aba", () => {
  const speak = vi.fn();
  const cancel = vi.fn();
  vi.stubGlobal("speechSynthesis", { speak, cancel });
  vi.stubGlobal("SpeechSynthesisUtterance", class {
    constructor(readonly text: string) {}
  });
  const operator = { operatorId: "guia-teste", name: "Guia", role: "gerente", units: ["matriz"] };
  const access = { credential: "sessao-teste", ready: true, operator, login: vi.fn(), logout: vi.fn() };
  render(<MemoryRouter><OperatorContext.Provider value={access}>
    <OperatorAppearanceProvider><OperationalPageGuide title="Início" unit="matriz" /></OperatorAppearanceProvider>
  </OperatorContext.Provider></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Guia da Página" }));
  const dialog = within(screen.getByRole("dialog", { name: "Guia do Início" }));
  fireEvent.click(dialog.getByRole("button", { name: /Ouvir.*Cabeçalho e busca/ }));
  expect(speak).toHaveBeenCalledWith(expect.objectContaining({ lang: "pt-BR", text: expect.stringContaining("Perfil e turno") }));
  fireEvent.keyDown(dialog.getByRole("tab", { name: "Lista Geral" }), { key: "Enter" });
  expect(cancel).toHaveBeenCalledTimes(2);
  const list = within(dialog.getByRole("tabpanel", { name: "Lista Geral" }));
  expect(list.getByRole("button", { name: /^Gestão/ })).toBeTruthy();
  expect(list.getByText("Atalho no rodapé do Início")).toBeTruthy();
  expect(list.getByRole("button", { name: /^Equipamentos do turno/ })).toBeTruthy();
  expect(list.queryByRole("button", { name: /Administração Técnica/ })).toBeNull();
  fireEvent.click(list.getByRole("button", { name: /Balcão/ }));
  const counterGuide = within(screen.getByRole("dialog", { name: "Guia do Balcão" }));
  expect(counterGuide.getByRole("tab", { name: "Guia desta tela", selected: true })).toBeTruthy();
  expect(counterGuide.getByText(/Em andamento reúne os pedidos/)).toBeTruthy();
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  fireEvent.click(screen.getByRole("button", { name: "Guia da Página" }));
  expect(screen.getByRole("dialog", { name: "Guia do Início" })).toBeTruthy();
});

it.each([
  ["atendente", "Início", ["Início", "Checklists do turno", "Centro de Atenção", "Agenda", "Delivery", "Balcão", "Mesas", "PDV", "Estoque", "Clientes", "Separação e conferência"]],
  ["delivery", "Minhas entregas", ["Agenda", "Minhas entregas"]],
])("filtra a Lista Geral conforme o perfil %s", (role, title, expected) => {
  const operator = { operatorId: "guia-teste", name: "Guia", role, units: ["matriz"] };
  const access = { credential: "sessao-teste", ready: true, operator, login: vi.fn(), logout: vi.fn() };
  render(<MemoryRouter><OperatorContext.Provider value={access}>
    <OperatorAppearanceProvider><OperationalPageGuide title={title} unit="matriz" /></OperatorAppearanceProvider>
  </OperatorContext.Provider></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Guia da Página" }));
  fireEvent.keyDown(screen.getByRole("tab", { name: "Lista Geral" }), { key: "Enter" });
  const list = within(screen.getByRole("tabpanel", { name: "Lista Geral" }));
  expect(list.getAllByRole("button").map((button) => button.querySelector("strong")?.textContent)).toEqual(expected);
});
