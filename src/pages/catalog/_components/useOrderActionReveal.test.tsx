// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  revealOrderPrimaryAction,
  scheduleOrderActionReveal,
  revealSearchedOrderCard,
  captureOrderItemRemoval,
} from "./useOrderActionReveal";

let now: number, frames: Map<number, FrameRequestCallback>, sequence: number;
let viewport: { height: number; offsetTop: number };
function rect(top: number, height: number, width = 360) {
  return {
    top,
    bottom: top + height,
    left: 0,
    right: width,
    width,
    height,
    x: 0,
    y: top,
    toJSON: () => ({}),
  } as DOMRect;
}
function fixture(buttonTop = 680) {
  document.body.innerHTML =
    '<main style="overflow-y:auto"><article><div data-order-card-total>Total</div><div data-order-card-primary-action><button>Confirmar pedido</button></div></article></main><footer data-operational-stage-footer>Filas</footer>';
  const parent = document.querySelector("main")!,
    card = document.querySelector("article")!,
    button = document.querySelector("button")!,
    total = document.querySelector("[data-order-card-total]")!,
    footer = document.querySelector("footer")!;
  Object.defineProperties(parent, {
    clientHeight: { value: 600 },
    scrollHeight: { value: 1600 },
  });
  vi.spyOn(parent, "getBoundingClientRect").mockImplementation(() =>
    rect(100, 600),
  );
  vi.spyOn(button, "getBoundingClientRect").mockImplementation(() =>
    rect(buttonTop - parent.scrollTop, 48),
  );
  vi.spyOn(total, "getBoundingClientRect").mockImplementation(() =>
    rect(buttonTop - 50 - parent.scrollTop, 30),
  );
  vi.spyOn(footer, "getBoundingClientRect").mockImplementation(() =>
    rect(690, 110),
  );
  const scroll = vi.fn(({ top }: { top: number }) => {
    parent.scrollTop += top;
  });
  Object.defineProperty(parent, "scrollBy", {
    configurable: true,
    value: scroll,
  });
  return { parent, card, button, total, footer, scroll };
}
function flush(count = 1, ms = 100) {
  for (let i = 0; i < count; i++) {
    now += ms;
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach((fn) => fn(now));
  }
}
beforeEach(() => {
  now = 0;
  sequence = 0;
  frames = new Map();
  viewport = { height: 800, offsetTop: 0 };
  Object.defineProperty(window, "visualViewport", {
    configurable: true,
    value: viewport,
  });
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    frames.set(++sequence, fn);
    return sequence;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
});

describe("DEC494 chegada à ficha encontrada", () => {
  function searched(buttonTop = 1300, height = 500) {
    const f = fixture(buttonTop);
    vi.spyOn(f.card, "getBoundingClientRect").mockImplementation(() =>
      rect(900 - f.parent.scrollTop, height),
    );
    return f;
  }
  it("revela toda a ficha que cabe, acima do rodapé, sem alterar foco", () => {
    const f = searched();
    f.button.focus();
    expect(revealSearchedOrderCard(f.card)).toBe(true);
    expect(f.card.getBoundingClientRect().top).toBeGreaterThanOrEqual(112);
    expect(f.card.getBoundingClientRect().top).toBe(112);
    expect(document.activeElement).toBe(f.button);
    expect(revealSearchedOrderCard(f.card)).toBe(false);
    expect(f.scroll).toHaveBeenCalledOnce();
  });
  it("DEC501 ficha longa começa pelo cliente, sem priorizar o CTA", () => {
    const f = searched(1600, 800);
    revealSearchedOrderCard(f.card);
    expect(f.card.getBoundingClientRect().top).toBe(112);
    expect(f.button.getBoundingClientRect().bottom).toBeGreaterThan(678);
  });
  it("histórico sem CTA também revela a ficha", () => {
    const f = searched();
    f.button.remove();
    expect(revealSearchedOrderCard(f.card)).toBe(true);
    expect(f.card.getBoundingClientRect().top).toBe(112);
  });
  it("só sinaliza chegada após alinhar e estabilizar, uma vez", () => {
    const f = searched(),
      aligned = vi.fn();
    const cancel = scheduleOrderActionReveal(() => f.card, 800, {
      target: "card",
      onAligned: aligned,
    });
    flush(4);
    expect(f.scroll).toHaveBeenCalledOnce();
    expect(aligned).not.toHaveBeenCalled();
    flush(6);
    expect(aligned).toHaveBeenCalledOnce();
    flush(8);
    expect(aligned).toHaveBeenCalledOnce();
    cancel();
  });
  it("aguarda o carregamento e respeita a intervenção do operador", () => {
    const f = searched(),
      aligned = vi.fn(),
      loading = document.createElement("p");
    loading.setAttribute("role", "status");
    f.card.append(loading);
    vi.spyOn(loading, "getBoundingClientRect").mockImplementation(() =>
      rect(1000, 20),
    );
    scheduleOrderActionReveal(() => f.card, 800, {
      target: "card",
      onAligned: aligned,
    });
    flush(5);
    expect(f.scroll).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("wheel"));
    loading.remove();
    flush(8);
    expect(f.scroll).not.toHaveBeenCalled();
    expect(aligned).not.toHaveBeenCalled();
  });
  it("um campo da pesquisa já oculto por inert não bloqueia a chegada", () => {
    const f = searched(),
      hidden = document.createElement("div");
    hidden.setAttribute("inert", "");
    hidden.innerHTML = "<input>";
    document.body.append(hidden);
    const input = hidden.querySelector("input")!;
    vi.spyOn(input, "getBoundingClientRect").mockImplementation(() =>
      rect(20, 30),
    );
    input.focus();
    scheduleOrderActionReveal(() => f.card, 800, { target: "card" });
    flush(5);
    expect(f.scroll).toHaveBeenCalledOnce();
  });
});
afterEach(() => {
  document.body.innerHTML = "";
  flush();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("DEC484 revelar ação após salvar", () => {
  it("move apenas o necessário acima do rodapé, incluindo o total quando cabe", () => {
    const f = fixture();
    f.button.focus();
    expect(revealOrderPrimaryAction(f.card)).toBe(true);
    expect(f.scroll).toHaveBeenCalledWith({ top: 50, behavior: "auto" });
    expect(f.button.getBoundingClientRect().bottom).toBe(678);
    expect(f.total.getBoundingClientRect().top).toBeGreaterThan(112);
    expect(document.activeElement).toBe(f.button);
  });
  it("preserva a posição se o CTA já está totalmente visível", () => {
    const f = fixture(500);
    expect(revealOrderPrimaryAction(f.card)).toBe(false);
    expect(f.scroll).not.toHaveBeenCalled();
  });
  it("revela o total encoberto mesmo quando o botão já está visível", () => {
    const f = fixture(215);
    f.parent.scrollTop = 100;
    expect(revealOrderPrimaryAction(f.card)).toBe(true);
    expect(f.scroll).toHaveBeenCalledWith({ top: -47, behavior: "auto" });
    expect(f.total.getBoundingClientRect().top).toBe(112);
    expect(f.button.getBoundingClientRect().bottom).toBeLessThanOrEqual(678);
  });
  it("usa o total mais próximo da ação em vez de outro valor anterior", () => {
    const f = fixture(600);
    f.parent.scrollTop = 100;
    const earlier = document.createElement("div");
    earlier.setAttribute("data-order-card-total", "");
    f.card.prepend(earlier);
    vi.spyOn(earlier, "getBoundingClientRect").mockReturnValue(rect(50, 30));
    expect(revealOrderPrimaryAction(f.card)).toBe(false);
    expect(f.scroll).not.toHaveBeenCalled();
  });
  it("prioriza o CTA quando o conjunto com o total excede a área útil", () => {
    const f = fixture();
    vi.mocked(f.total.getBoundingClientRect).mockImplementation(() =>
      rect(100 - f.parent.scrollTop, 30),
    );
    expect(revealOrderPrimaryAction(f.card)).toBe(true);
    expect(f.scroll).toHaveBeenCalledWith({ top: 50, behavior: "auto" });
    expect(f.button.getBoundingClientRect().bottom).toBe(678);
  });
  it("considera área menor do viewport e a faixa superior do contêiner", () => {
    viewport.height = 600;
    viewport.offsetTop = 40;
    const f = fixture();
    revealOrderPrimaryAction(f.card);
    expect(f.scroll).toHaveBeenCalledWith({ top: 100, behavior: "auto" });
  });
  it("não move sem ação principal disponível nem em outra ficha", () => {
    const f = fixture();
    f.button.disabled = true;
    expect(revealOrderPrimaryAction(f.card)).toBe(false);
    f.button.disabled = false;
    expect(revealOrderPrimaryAction(document.createElement("article"))).toBe(
      false,
    );
    expect(f.scroll).not.toHaveBeenCalled();
  });
  it("espera fechar a edição e estabilizar o layout antes de revelar", () => {
    const f = fixture(),
      dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    document.body.append(dialog);
    vi.spyOn(dialog, "getBoundingClientRect").mockReturnValue(rect(50, 500));
    const cancel = scheduleOrderActionReveal(() => f.card, 800);
    flush(5);
    expect(f.scroll).not.toHaveBeenCalled();
    dialog.remove();
    flush(4);
    expect(f.scroll).toHaveBeenCalledOnce();
    cancel();
  });
  it("não bloqueia a ficha que pertence a uma tela operacional em diálogo", () => {
    const f = fixture();
    f.parent.setAttribute("role", "dialog");
    scheduleOrderActionReveal(() => f.card);
    flush(4);
    expect(f.scroll).toHaveBeenCalledOnce();
  });
  it("aguarda o teclado recolher e usa a altura final", () => {
    const f = fixture();
    viewport.height = 480;
    scheduleOrderActionReveal(() => f.card, 800);
    flush(5);
    expect(f.scroll).not.toHaveBeenCalled();
    viewport.height = 800;
    flush(4);
    expect(f.scroll).toHaveBeenCalledWith({ top: 50, behavior: "auto" });
  });
  it("aguarda a ação carregada e a geometria final dos itens", () => {
    const f = fixture();
    f.button.disabled = true;
    scheduleOrderActionReveal(() => f.card);
    flush(4);
    expect(f.scroll).not.toHaveBeenCalled();
    f.button.disabled = false;
    flush(2);
    vi.mocked(f.button.getBoundingClientRect).mockImplementation(() =>
      rect(750 - f.parent.scrollTop, 48),
    );
    flush(4);
    expect(f.scroll).toHaveBeenCalledWith({ top: 120, behavior: "auto" });
  });
  it("considera os itens atualizados depois da resposta HTTP, sem repetir movimento", () => {
    const f = fixture(500);
    scheduleOrderActionReveal(() => f.card);
    flush(5);
    expect(f.scroll).not.toHaveBeenCalled();
    vi.mocked(f.button.getBoundingClientRect).mockImplementation(() =>
      rect(750 - f.parent.scrollTop, 48),
    );
    vi.mocked(f.total.getBoundingClientRect).mockImplementation(() =>
      rect(700 - f.parent.scrollTop, 30),
    );
    flush(4);
    expect(f.scroll).toHaveBeenCalledWith({ top: 120, behavior: "auto" });
    flush(5);
    expect(f.scroll).toHaveBeenCalledOnce();
    flush(30);
    expect(frames.size).toBe(0);
  });
  it.each(["wheel", "touchstart", "keydown", "pointerdown"])(
    "respeita nova interação do operador: %s",
    (type) => {
      const f = fixture();
      scheduleOrderActionReveal(() => f.card);
      flush();
      window.dispatchEvent(new Event(type));
      flush(6);
      expect(f.scroll).not.toHaveBeenCalled();
      expect(frames.size).toBe(0);
    },
  );
  it("cancela na desmontagem e não deixa uma rolagem tardia", () => {
    const f = fixture();
    scheduleOrderActionReveal(() => f.card);
    f.card.remove();
    flush(5);
    expect(f.scroll).not.toHaveBeenCalled();
    expect(frames.size).toBe(0);
  });
  it("encerra sem mover se o diálogo continua aberto ou a ação desaparece", () => {
    const f = fixture();
    f.button.remove();
    scheduleOrderActionReveal(() => f.card);
    flush(32);
    expect(frames.size).toBe(0);
    expect(f.scroll).not.toHaveBeenCalled();
  });
});

describe("DEC501 contexto após remover", () => {
  function items() {
    const f = fixture(1000);
    f.parent.scrollTop = 100;
    const rows = ["first", "second", "last"].map((key, index) => {
      const node = document.createElement("div");
      node.dataset.orderItemKey = key;
      f.card.append(node);
      let top = 400 + index * 80;
      vi.spyOn(node, "getBoundingClientRect").mockImplementation(() =>
        rect(top - f.parent.scrollTop, 60),
      );
      return {
        node,
        move: (value: number) => {
          top = value;
        },
      };
    });
    return { ...f, rows };
  }
  it("reposiciona o próximo sobrevivente no trecho do removido após a janela fechar", () => {
    const f = items();
    const target = captureOrderItemRemoval(f.card, "first", [
      "second",
      "last",
    ])!;
    expect(target).toEqual({ itemKey: "second", top: 300 });
    f.rows[0].node.remove();
    f.rows[1].move(420);
    const feedback = document.createElement("p");
    feedback.setAttribute("role", "status");
    f.card.append(feedback);
    vi.spyOn(feedback, "getBoundingClientRect").mockReturnValue(rect(150, 30));
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    document.body.append(dialog);
    vi.spyOn(dialog, "getBoundingClientRect").mockReturnValue(rect(50, 500));
    scheduleOrderActionReveal(() => f.card, 800, { target });
    flush(5);
    expect(f.scroll).not.toHaveBeenCalled();
    dialog.remove();
    flush(8);
    expect(f.rows[1].node.getBoundingClientRect().top).toBe(300);
    expect(f.scroll).toHaveBeenCalledOnce();
    expect(f.button.getBoundingClientRect().bottom).toBeGreaterThan(678);
  });
  it("mantém o anterior quando não há próximo e ignora itens já retirados na revisão", () => {
    const f = items();
    const target = captureOrderItemRemoval(f.card, "last", ["first"])!;
    expect(target).toEqual({ itemKey: "first", top: 300 });
    f.rows[2].node.remove();
    scheduleOrderActionReveal(() => f.card, 800, { target });
    flush(8);
    expect(f.scroll).not.toHaveBeenCalled();
  });
  it("uma ficha compacta ou sem item sobrevivente não recebe rolagem tardia", () => {
    const f = items();
    expect(captureOrderItemRemoval(f.card, "missing", ["first"])).toBeNull();
    expect(captureOrderItemRemoval(f.card, "first", [])).toBeNull();
  });
});
