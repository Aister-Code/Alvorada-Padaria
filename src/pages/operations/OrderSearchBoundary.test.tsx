// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useContext, useState } from "react";
import { OrderSearchBoundary } from "./OrderSearchBoundary";
import { OperationalOrderSearch } from "../catalog/_components/OperationalOrderSearch";
import { OrderSearchVisibilityContext } from "./OrderSearchContext";
const calls = vi.hoisted(() => ({
  close: vi.fn(),
  localChange: vi.fn(),
  mounted: vi.fn(),
}));
vi.mock("./OrderSearchResults", () => ({
  OrderSearchResults: ({
    search,
    onChange,
    onClose,
    onOpen,
  }: {
    search: string;
    onChange: (s: string) => void;
    onClose: () => void;
    onOpen: (x: unknown) => void;
  }) => (
    <section aria-label="Resultados da pesquisa">
      <OperationalOrderSearch
        value={search}
        onChange={onChange}
        onClose={onClose}
        arrivalSlot={false}
      />
      <button
        onClick={() =>
          onOpen({
            key: "test",
            order: { kind: "presencial", pedidoId: "order" },
          })
        }
      >
        Aister · Prontos
      </button>
    </section>
  ),
}));
vi.mock("./OrderSearchDestination", () => ({
  OrderSearchDestination: ({ onBack }: { onBack: () => void }) => (
    <section aria-label="Prontos">
      <button onClick={onBack}>Voltar à pesquisa</button>
    </section>
  ),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function Origin({ permanent = false }: { permanent?: boolean }) {
  const visible = useContext(OrderSearchVisibilityContext);
  const [queue, setQueue] = useState("Abertos");
  const [open, setOpen] = useState(true);
  return (
    <section aria-label="Origem" data-visible={visible}>
      <button onClick={() => setQueue("Em preparo")}>{queue}</button>
      {open && (
        <OperationalOrderSearch
          value=""
          onChange={calls.localChange}
          arrivalSlot={false}
          onClose={
            permanent
              ? undefined
              : () => {
                  calls.close();
                  setOpen(false);
                }
          }
        />
      )}
      <div data-testid="scroll-origin" style={{ overflow: "auto", height: 50 }}>
        <div style={{ height: 500 }}>Lista original</div>
      </div>
    </section>
  );
}
const scope = {
  credential: "a",
  unit: "matriz",
  context: "balcao" as const,
  mode: "atendimento" as const,
};
it("preserva fila, DOM, rolagem e termo entre resultados e destino; fecha sem alterar a origem", async () => {
  render(
    <OrderSearchBoundary scope={scope} title="Balcão">
      <Origin />
    </OrderSearchBoundary>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Abertos" }));
  const original = screen.getByRole("region", { name: "Origem" });
  const scrolling = screen.getByTestId("scroll-origin");
  scrolling.scrollTop = 150;
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "aiter" },
  });
  expect(calls.localChange).not.toHaveBeenCalled();
  expect(screen.queryByRole("region", { name: "Origem" })).toBeNull();
  expect(original.getAttribute("data-visible")).toBe("false");
  fireEvent.click(screen.getByRole("button", { name: "Aister · Prontos" }));
  expect(
    screen.queryByRole("region", { name: "Resultados da pesquisa" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Voltar à pesquisa" }));
  expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe(
    "aiter",
  );
  fireEvent.click(screen.getByRole("button", { name: "Limpar pesquisa" }));
  expect(screen.getByRole("region", { name: "Origem" })).toBe(original);
  expect(screen.getByRole("button", { name: "Em preparo" })).toBeTruthy();
  expect(scrolling.scrollTop).toBe(150);
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole("searchbox")),
  );
  expect(calls.close).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Fechar pesquisa" }));
  expect(calls.close).toHaveBeenCalledOnce();
  expect(screen.queryByRole("searchbox")).toBeNull();
});
it("a consulta permanente não ganha um botão de fechar quando retorna vazia", () => {
  render(
    <OrderSearchBoundary scope={scope} title="Mesas">
      <Origin permanent />
    </OrderSearchBoundary>,
  );
  expect(screen.queryByRole("button", { name: "Fechar pesquisa" })).toBeNull();
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "aiter" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Limpar pesquisa" }));
  expect(screen.queryByRole("button", { name: "Fechar pesquisa" })).toBeNull();
  expect(calls.localChange).not.toHaveBeenCalled();
});
