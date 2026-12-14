// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getFunctionName, type FunctionReference } from "convex/server";
import { OperatorContext } from "@/auth/sessionCredential";
import { GuideMenu, GuideWaiting, OperationalGuideProvider, guideStep } from "./OperationalGuide";

const api = vi.hoisted(() => ({ units: ["matriz"] as string[], write: vi.fn(), enabled: true }));
vi.mock("convex/react", () => ({
  useQuery: (reference: FunctionReference<"query">, args: unknown) =>
    args === "skip" ? undefined : getFunctionName(reference).endsWith(":mine") ? api.units :
      [{ id: "boss", code: "1", name: "Ruth", self: true, enabled: api.enabled }],
  useMutation: () => api.write,
}));

beforeEach(() => {
  api.units = ["matriz"];
  api.enabled = true;
  api.write.mockReset();
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(() =>
    ({ length: 1 }) as DOMRectList);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function tree(role: string, body: React.ReactNode) {
  return <MemoryRouter><OperatorContext.Provider value={{
    credential: "a".repeat(64),
    operator: { name: "Ruth", operatorId: "1", role, units: ["matriz"] },
    ready: true, login: vi.fn(), logout: vi.fn(),
  }}>
    <OperationalGuideProvider scopeKey="prontos">{body}</OperationalGuideProvider>
  </OperatorContext.Provider></MemoryRouter>;
}

it("DEC695 avança só para controles disponíveis, restritos à mesma ficha e unidade", async () => {
  const scene = (checked: boolean, waiting: boolean) => tree("gerente", <>
    <article data-operational-order-card data-operational-guide-active="true" aria-label="Pedido 000007">
      {waiting && <GuideWaiting unit="matriz" responsible="Operador 01 · Preparo"
        action="A sequência depende de preparar novamente o Alvorada Burguer." />}
      <button data-operational-guide-step="1" data-operational-guide-unit="filial">Outra unidade</button>
      <button data-operational-guide-step="2" aria-disabled="true">Bloqueado</button>
      <button data-operational-guide-step={checked ? undefined : 10}>Conferir item</button>
      <button data-operational-guide-step={40}>Liberar para entrega</button>
      <article data-operational-order-card>
        <button data-operational-guide-step={3}>Outra ficha</button>
        <GuideWaiting unit="matriz" responsible="Outro setor" action="Pendência de outra ficha." />
      </article>
    </article>
  </>);
  const { rerender } = render(scene(false, false));
  const guide = () => document.querySelector("[data-operational-guide-pulse]");
  await waitFor(() => expect(guide()).toBe(screen.getByRole("button", { name: "Conferir item" })));
  rerender(scene(true, false));
  await waitFor(() => expect(guide()).toBe(screen.getByRole("button", { name: "Liberar para entrega" })));
  rerender(scene(true, true));
  const waitingNotice = screen.getByText("A sequência depende de preparar novamente o Alvorada Burguer.").closest("[role='status']");
  expect(waitingNotice?.textContent).toContain("Operador 01 · Preparo");
  await waitFor(() => expect(guide()).toBe(waitingNotice));
  rerender(scene(true, false));
  await waitFor(() => expect(guide()).toBe(screen.getByRole("button", { name: "Liberar para entrega" })));
  api.units = [];
  rerender(scene(false, false));
  expect(screen.queryByRole("status")).toBeNull();
  expect(guideStep(screen.getByRole("article", { name: "Pedido 000007" }), [], "matriz")).toBeNull();
});

it("DEC695 destaca Enviar para Prontos na primeira ficha recolhida visível com a ação disponível", async () => {
  let scrolled = false;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const first = this.textContent === "Enviar pedido 000007";
    return new DOMRect(12, first === scrolled ? 200 : window.innerHeight + 20, 130, 44);
  });
  const scene = (menuOpen: boolean, blocked = false) => tree("atendente", <>
    <button data-operational-menu-trigger aria-expanded={menuOpen}>Menu</button>
    {["000007", "000008"].map((number) => <article key={number} data-operational-order-card>
      <button data-operational-guide-step={20} data-operational-guide-ambient
        aria-disabled={blocked} data-operational-guide-unit="matriz">Enviar pedido {number}</button>
    </article>)}
  </>);

  const { rerender } = render(scene(false));
  const pulse = () => document.querySelector("[data-operational-guide-pulse]");
  await waitFor(() => expect(pulse()).toBe(screen.getByRole("button", { name: "Enviar pedido 000008" })));
  scrolled = true;
  fireEvent.scroll(document);
  await waitFor(() => expect(pulse()).toBe(screen.getByRole("button", { name: "Enviar pedido 000007" })));
  rerender(scene(true));
  await waitFor(() => expect(pulse()).toBeNull());
  rerender(scene(false));
  await waitFor(() => expect(pulse()).toBe(screen.getByRole("button", { name: "Enviar pedido 000007" })));
  rerender(scene(false, true));
  await waitFor(() => expect(pulse()).toBeNull());
  api.units = ["filial"];
  rerender(scene(false));
  expect(pulse()).toBeNull();
});

it.each([
  { position: "no topo da única ficha", previous: false, following: false, inBody: false, block: "nearest" },
  { position: "no topo da primeira ficha", previous: false, following: true, inBody: false, block: "nearest" },
  { position: "no topo da segunda ficha", previous: true, following: false, inBody: false, block: "center" },
  { position: "abaixo do cabeçalho da primeira ficha", previous: false, following: true, inBody: true, block: "center" },
])("DEC697 posiciona o aviso $position", async ({ previous, following, inBody, block }) => {
  const scene = (menuOpen: boolean) => tree("atendente", <>
    <button data-operational-menu-trigger aria-expanded={menuOpen}>Menu</button>
    <div data-order-queue-layout="list">
      {previous && <div><article data-operational-order-card>Pedido anterior</article></div>}
      <div><article data-operational-order-card data-operational-guide-active="true">
        {inBody && <header data-order-card-header>Pedido 000007</header>}
        <p data-operational-guide-blocker role="status">Aguarde a liberação do Caixa.</p>
        <button data-operational-guide-step={40}>Liberar para entrega</button>
      </article></div>
      {following && <div><article data-operational-order-card>Pedido seguinte</article></div>}
    </div>
  </>);
  const { rerender } = render(scene(false));
  const notice = screen.getByRole("status");
  const scroll = vi.fn();
  Object.defineProperty(notice, "scrollIntoView", { value: scroll });
  await waitFor(() => expect(notice.hasAttribute("data-operational-guide-pulse")).toBe(true));
  expect(scroll).toHaveBeenCalledWith({ block, inline: "nearest", behavior: "instant" });
  rerender(scene(true));
  await waitFor(() => expect(notice.hasAttribute("data-operational-guide-pulse")).toBe(false));
  rerender(scene(false));
  await waitFor(() => expect(notice.hasAttribute("data-operational-guide-pulse")).toBe(true));
  expect(scroll).toHaveBeenCalledTimes(1);
});

it("DEC697 destaca o aviso central de pendência apenas na unidade com o Guia ativo", async () => {
  const scene = (unit: string) => tree("atendente", (
    <section role="dialog" data-operational-guide-unit={unit}>
      <p role="alert" data-pending-action-notice="true">Confira o item antes de concluir.</p>
      <button data-operational-guide-step={10}>OK</button>
    </section>
  ));
  const { rerender } = render(scene("filial"));
  const notice = screen.getByRole("alert");
  const scroll = vi.fn();
  Object.defineProperty(notice, "scrollIntoView", { value: scroll });
  expect(guideStep(screen.getByRole("dialog"), api.units, "matriz")).toBeNull();
  rerender(scene("matriz"));
  await waitFor(() => expect(notice.hasAttribute("data-operational-guide-pulse")).toBe(true));
  expect(scroll).not.toHaveBeenCalled();
  api.units = [];
  rerender(scene("matriz"));
  await waitFor(() => expect(notice.hasAttribute("data-operational-guide-pulse")).toBe(false));
});

it("DEC695 mostra a chave à gerência e exibe a configuração no acesso da equipe", async () => {
  const mounted = render(tree("gerente", <GuideMenu unit="matriz" />));
  fireEvent.click(screen.getByRole("button", { name: "Guia passo a passo" }));
  fireEvent.click(screen.getByRole("switch", { name: "Guia passo a passo" }));
  await waitFor(() => expect(api.write).toHaveBeenCalledWith({
    credential: "a".repeat(64), unit: "matriz", target: "boss", enabled: false,
  }));
  mounted.rerender(tree("atendente", <GuideMenu unit="matriz" />));
  expect(screen.queryByRole("switch")).toBeNull();
  expect(screen.getByText("Guia ativado para seu acesso na unidade.")).toBeTruthy();
});
