// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { prepareOrderCompletionTransition } from "./orderCompletionTransition";
function card(id: string, order = id) {
  const c = document.createElement("article");
  c.dataset.orderFeedbackCard = id;
  c.dataset.orderFeedbackOrderKey = order;
  c.innerHTML = `<span data-order-feedback-number>#${id}</span><button>Concluir</button>`;
  c.getBoundingClientRect = () => ({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    bottom: 100,
    right: 100,
    width: 100,
    height: 100,
    toJSON: () => ({}),
  });
  return c;
}
function fixture() {
  const scope = document.createElement("div");
  scope.dataset.orderQueueLayout = "grid";
  scope.dataset.orderFeedbackContext = "preparing";
  const a = card("1"),
    b = card("2"),
    c = card("3");
  scope.append(a, b, c);
  document.body.append(scope);
  return { scope, a, b, c, button: a.querySelector("button")! };
}
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.runAllTimers();
  document.body.replaceChildren();
  vi.useRealTimers();
});
describe("DEC367: transição e identificação por pedido", () => {
  it("mostra saída inerte verde e destaca somente o número do substituto uma vez", async () => {
    const f = fixture(),
      change = prepareOrderCompletionTransition(f.button);
    change.finish({ orderKey: "1", protocol: "0001", ready: true });
    expect(f.a.inert).toBe(true);
    expect(
      document
        .querySelector(".order-completion-ghost")
        ?.getAttribute("aria-hidden"),
    ).toBe("true");
    f.a.remove();
    await vi.advanceTimersByTimeAsync(360);
    expect(
      f.b
        .querySelector("[data-order-feedback-number]")
        ?.getAttribute("data-order-feedback-pulse"),
    ).toBe("double");
    expect(f.c.querySelector("[data-order-feedback-pulse]")).toBeNull();
    change.finish({ orderKey: "1", protocol: "0001", ready: true });
    await vi.advanceTimersByTimeAsync(1400);
    expect(document.querySelector("[data-order-feedback-pulse]")).toBeNull();
    expect(document.querySelector(".order-completion-ghost")).toBeNull();
  });
  it.each(["layout", "context"])(
    "não pulsa depois de trocar %s",
    async (type) => {
      const f = fixture(),
        change = prepareOrderCompletionTransition(f.button);
      change.finish({ orderKey: "1", protocol: "1", ready: true });
      f.a.remove();
      if (type === "layout") f.scope.dataset.orderQueueLayout = "list";
      else f.scope.dataset.orderFeedbackContext = "another-page";
      await vi.advanceTimersByTimeAsync(500);
      expect(document.querySelector("[data-order-feedback-pulse]")).toBeNull();
    },
  );
  it("não sinaliza por atualização comum, falha ou conclusão parcial do pedido", async () => {
    const f = fixture();
    prepareOrderCompletionTransition(f.button);
    f.a.remove();
    f.b.textContent = "Outro horário";
    await vi.advanceTimersByTimeAsync(2000);
    expect(
      document.querySelector(
        ".order-completion-ghost,[data-order-feedback-pulse]",
      ),
    ).toBeNull();
    const g = fixture();
    prepareOrderCompletionTransition(g.button).finish({
      orderKey: "1",
      protocol: "1",
      ready: false,
    });
    g.a.remove();
    await vi.advanceTimersByTimeAsync(400);
    expect(document.querySelector("[data-order-feedback-pulse]")).toBeNull();
  });
  it("mantém número sem reordenar a fila e aceita reposição de uma única posição", async () => {
    const f = fixture();
    f.b.remove();
    f.c.remove();
    const change = prepareOrderCompletionTransition(f.button);
    f.a.remove();
    const next = card("4");
    f.scope.append(next);
    change.finish({ orderKey: "1", protocol: "1", ready: true });
    await vi.advanceTimersByTimeAsync(360);
    expect(next.querySelector("[data-order-feedback-pulse]")?.textContent).toBe(
      "#4",
    );
    expect(f.scope.firstChild).toBe(next);
  });
  it("não confunde outro item do mesmo pedido com um pedido novo", async () => {
    const f = fixture();
    f.a.dataset.productionFeedbackCard = "";
    f.b.dataset.orderFeedbackOrderKey = "1";
    const change = prepareOrderCompletionTransition(f.button);
    f.a.remove();
    change.finish({ orderKey: "1", protocol: "1", ready: false });
    await vi.advanceTimersByTimeAsync(400);
    expect(document.querySelector("[data-order-feedback-pulse]")).toBeNull();
  });
});
