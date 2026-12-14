// @vitest-environment jsdom
import { StrictMode, useState, type ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdministrativeReadBoundary } from "./AdministrativeReadBoundary";
let failing = true;
const read = vi.fn();
function Reader({ name }: { name: string }) {
  read(name);
  if (failing) throw new Error("private_read_failed");
  return <p>{name}</p>;
}
function HealthyReader() {
  const [count, setCount] = useState(0);
  return (
    <button onClick={() => setCount(count + 1)}>
      Ciências preservadas · {count}
    </button>
  );
}
let diagnostic: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  failing = true;
  read.mockReset();
  diagnostic = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  diagnostic.mockRestore();
});
describe("DEC-339 recuperação canônica", () => {
  it("permite apresentar a mesma recuperação no escopo ativo e retenta o grupo sem remontar leitores saudáveis", () => {
    const renderRecovery = vi.fn((recovery: ReactNode) =>
      recovery ? (
        <section aria-label="Recuperação no escopo ativo">{recovery}</section>
      ) : null,
    );
    render(
      <>
        <AdministrativeReadBoundary
          scopeKey="active-slot"
          renderRecovery={renderRecovery}
        >
          <Reader name="Primeiro snapshot" />
        </AdministrativeReadBoundary>
        <AdministrativeReadBoundary
          scopeKey="active-slot"
          renderRecovery={renderRecovery}
        >
          <Reader name="Segundo snapshot" />
        </AdministrativeReadBoundary>
        <AdministrativeReadBoundary scopeKey="active-slot">
          <HealthyReader />
        </AdministrativeReadBoundary>
      </>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Ciências preservadas · 0" }),
    );
    expect(
      screen.getAllByRole("button", { name: "Tentar novamente" }),
    ).toHaveLength(1);
    expect(
      screen
        .getByRole("button", { name: "Tentar novamente" })
        .closest("section")
        ?.getAttribute("aria-label"),
    ).toBe("Recuperação no escopo ativo");
    expect(screen.queryByRole("complementary")).toBeNull();
    failing = false;
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(screen.getByText("Primeiro snapshot")).toBeTruthy();
    expect(screen.getByText("Segundo snapshot")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Tentar novamente" }),
    ).toBeNull();
    expect(renderRecovery).toHaveBeenLastCalledWith(null);
    expect(
      screen.getByRole("button", { name: "Ciências preservadas · 1" }),
    ).toBeTruthy();
  });
  it("StrictMode preserva a superfície de recuperação e a retentativa", () => {
    render(
      <StrictMode>
        <AdministrativeReadBoundary scopeKey="strict">
          <Reader name="Recuperado" />
        </AdministrativeReadBoundary>
      </StrictMode>,
    );
    expect(
      screen.getByRole("button", { name: "Tentar novamente" }),
    ).toBeTruthy();
    failing = false;
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(screen.getByText("Recuperado")).toBeTruthy();
  });
  it("deduplica a falha, retenta todos os leitores afetados e preserva o restante do ERP", () => {
    render(
      <>
        <input aria-label="Pedido" defaultValue="Sem cebola" />
        <AdministrativeReadBoundary scopeKey="scope">
          <Reader name="Resumo superior" />
        </AdministrativeReadBoundary>
        <AdministrativeReadBoundary scopeKey="scope">
          <Reader name="Resumo do cabeçalho" />
        </AdministrativeReadBoundary>
        <AdministrativeReadBoundary scopeKey="scope">
          <HealthyReader />
        </AdministrativeReadBoundary>
      </>,
    );
    expect(
      screen.getAllByText("Não foi possível consultar os novos avisos."),
    ).toHaveLength(1);
    fireEvent.click(
      screen.getByRole("button", { name: "Ciências preservadas · 0" }),
    );
    const input = screen.getByRole("textbox", {
      name: "Pedido",
    }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Sem cebola, cestinha 8" } });
    failing = false;
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(screen.getByText("Resumo superior")).toBeTruthy();
    expect(screen.getByText("Resumo do cabeçalho")).toBeTruthy();
    expect(
      screen.queryByText("Não foi possível consultar os novos avisos."),
    ).toBeNull();
    expect(input.value).toBe("Sem cebola, cestinha 8");
    expect(
      screen.getByRole("button", { name: "Ciências preservadas · 1" }),
    ).toBeTruthy();
  });
  it("troca de sessão/unidade descarta a falha anterior e consulta o novo escopo", () => {
    const view = render(
      <AdministrativeReadBoundary scopeKey="session:matriz">
        <Reader name="Matriz" />
      </AdministrativeReadBoundary>,
    );
    expect(
      screen.getByRole("button", { name: "Tentar novamente" }),
    ).toBeTruthy();
    failing = false;
    view.rerender(
      <AdministrativeReadBoundary scopeKey="another:filial">
        <Reader name="Filial" />
      </AdministrativeReadBoundary>,
    );
    expect(screen.getByText("Filial")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Tentar novamente" }),
    ).toBeNull();
  });
  it("ocultar uma falha e voltar não conserva o erro nem remonta um leitor saudável", () => {
    const view = render(
      <AdministrativeReadBoundary scopeKey="visibility">
        <Reader name="Avisos" />
      </AdministrativeReadBoundary>,
    );
    view.rerender(
      <AdministrativeReadBoundary scopeKey="visibility" hidden>
        <Reader name="Avisos" />
      </AdministrativeReadBoundary>,
    );
    expect(screen.queryByRole("complementary")).toBeNull();
    failing = false;
    view.rerender(
      <AdministrativeReadBoundary scopeKey="visibility">
        <Reader name="Avisos" />
      </AdministrativeReadBoundary>,
    );
    expect(screen.getByText("Avisos")).toBeTruthy();
    view.rerender(
      <AdministrativeReadBoundary scopeKey="healthy">
        <HealthyReader />
      </AdministrativeReadBoundary>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Ciências preservadas · 0" }),
    );
    view.rerender(
      <AdministrativeReadBoundary scopeKey="healthy" hidden>
        <HealthyReader />
      </AdministrativeReadBoundary>,
    );
    view.rerender(
      <AdministrativeReadBoundary scopeKey="healthy">
        <HealthyReader />
      </AdministrativeReadBoundary>,
    );
    expect(
      screen.getByRole("button", { name: "Ciências preservadas · 1" }),
    ).toBeTruthy();
  });
});
