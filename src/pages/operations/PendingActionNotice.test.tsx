// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { pendingCheckbox, pendingOrderControl, usePendingActionNotice } from "./PendingActionNotice";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Example({ responsible }: { responsible?: string }) {
  const notice = usePendingActionNotice();
  return <>
    <article data-operational-order-card>
      <label><input type="checkbox" />Outro pedido</label>
    </article>
    <article data-operational-order-card>
      <label><input type="checkbox" defaultChecked />Item conferido</label>
      <label hidden><input type="checkbox" />Item oculto</label>
      <label><input type="checkbox" />Item pendente</label>
      <button type="button" onClick={(event) => {
        const anchor = event.currentTarget;
        notice.show("Confira o item para avançar.", responsible ? undefined : () => pendingOrderControl(anchor, pendingCheckbox), responsible);
      }}>Avançar</button>
      {notice.node}
    </article>
  </>;
}

it.each(["OK", "Fechar"])("DEC687 leva ao item pendente com %s", async (name) => {
  render(<Example />);
  fireEvent.click(screen.getByRole("button", { name: "Avançar" }));
  const notice = within(screen.getByRole("dialog", { name: "Pendência" }));
  const message = notice.getByRole("alert");
  expect(message.textContent).toBe("Confira o item para avançar.");
  expect(message.hasAttribute("data-pending-action-notice")).toBe(true);
  fireEvent.click(notice.getByRole("button", { name: name === "Fechar" ? /Fechar/ : name }));
  const item = screen.getByRole<HTMLInputElement>("checkbox", { name: "Item pendente" });
  await waitFor(() => expect(document.activeElement).toBe(item));
  expect(item.checked).toBe(false);
});

it("DEC687 informa a pessoa responsável e restaura o controle de origem", async () => {
  render(<Example responsible="Gerência" />);
  const action = screen.getByRole("button", { name: "Avançar" });
  action.focus();
  fireEvent.click(action);
  const notice = within(screen.getByRole("dialog", { name: "Pendência" }));
  expect(notice.getByText("Responsável · Gerência")).toBeTruthy();
  fireEvent.click(notice.getByRole("button", { name: "OK" }));
  await waitFor(() => expect(document.activeElement).toBe(action));
});

it("DEC689 acompanha o centro da área visível quando ela muda", () => {
  const viewport = Object.assign(new EventTarget(), { offsetTop: 12, height: 780 });
  vi.stubGlobal("visualViewport", viewport);
  render(<Example />);
  fireEvent.click(screen.getByRole("button", { name: "Avançar" }));
  const dialog = screen.getByRole("dialog", { name: "Pendência" });
  expect(dialog.style.getPropertyValue("--pending-viewport-center")).toBe("402px");
  viewport.offsetTop = 24;
  viewport.height = 420;
  act(() => { viewport.dispatchEvent(new Event("resize")); });
  expect(dialog.style.getPropertyValue("--pending-viewport-center")).toBe("234px");
});
