// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import NovoPedidoModal from "./_components/NovoPedidoModal";
import type { ClientSummary } from "@/pages/clientes/clientRequests";
const client = {
  _id: "general",
  code: 1,
  name: "Consumidor final",
  kind: "general",
  complete: true,
} as ClientSummary;
vi.mock("@/pages/clientes/CustomerPicker", () => ({
  default: ({ onChange }: { onChange: (client: ClientSummary) => void }) => (
    <button onClick={() => onChange(client)}>0001 · Consumidor final</button>
  ),
}));
afterEach(cleanup);
describe("seleção de cliente no novo atendimento", () => {
  it("inicia com o código escolhido e exige contato identificado no delivery", () => {
    const confirm = vi.fn();
    render(
      <NovoPedidoModal
        unit="matriz"
        onConfirm={confirm}
        onClose={() => undefined}
      />,
    );
    const button = screen.getByRole("button", {
      name: "Abrir pedido",
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(
      screen.getByRole("button", { name: "0001 · Consumidor final" }),
    );
    fireEvent.click(button);
    expect(confirm).toHaveBeenCalledWith(
      "balcao",
      "consumo_local",
      undefined,
      client,
    );
    fireEvent.change(screen.getAllByRole("combobox")[1], {
      target: { value: "delivery" },
    });
    expect(button.disabled).toBe(true);
  });
  it("gravação bloqueia confirmação e fechamento por Escape", () => {
    const confirm = vi.fn(),
      close = vi.fn();
    render(
      <NovoPedidoModal
        unit="matriz"
        loading
        onConfirm={confirm}
        onClose={close}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "0001 · Consumidor final" }),
    );
    const button = screen.getByRole("button", {
      name: "Salvando...",
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(confirm).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });
  it("rótulos identificam seletores e Escape permite cancelar antes de gravar", () => {
    const close = vi.fn();
    render(
      <NovoPedidoModal unit="matriz" onConfirm={vi.fn()} onClose={close} />,
    );
    expect(
      (screen.getByLabelText("Canal de Origem") as HTMLSelectElement).value,
    ).toBe("balcao");
    expect(
      (screen.getByLabelText("Modalidade") as HTMLSelectElement).value,
    ).toBe("consumo_local");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(close).toHaveBeenCalledOnce();
  });
});
