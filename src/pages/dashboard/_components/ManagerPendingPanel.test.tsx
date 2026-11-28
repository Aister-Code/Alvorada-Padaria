// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { ManagerPendingCard, ManagerPendingPanel } from "./ManagerPendingPanel";
const query = vi.hoisted(() => vi.fn());
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    query(getFunctionName(ref), args);
    return undefined;
  },
}));
afterEach(() => {
  cleanup();
  query.mockClear();
});
const props = {
  unit: "matriz",
  expanded: true,
  onToggle: vi.fn(),
  view: "grid" as const,
  onOpenCancellations: vi.fn(),
  onOpenRefunds: vi.fn(),
  onOpenOther: vi.fn(),
};
describe("DEC-CATALOGO-365 — Pendências do painel", () => {
  it.each([false, true])(
    "preserva três destinos e acompanhamento próprio sem somar o mesmo assunto duas vezes (noite=%s)",
    (night) => {
      render(
        <div className={night ? "dark" : undefined}>
          <ManagerPendingCard
            {...props}
            data={{
              count: 6,
              administrativeCount: 1,
              first: null,
              groups: { cancellations: 2, refunds: 1, other: 3 },
            }}
            ownRequests={<button>Minhas solicitações</button>}
          />
        </div>,
      );
      expect(
        document.querySelector("[data-manager-sector-total]")?.textContent,
      ).toBeUndefined();
      expect(
        screen.getByRole("button", { name: "Abrir pendências administrativas" })
          .textContent,
      ).toContain("1");
      for (const [name, callback] of [
        ["Abrir cancelamentos", props.onOpenCancellations],
        ["Abrir devoluções", props.onOpenRefunds],
        ["Abrir pendências administrativas", props.onOpenOther],
      ] as const) {
        fireEvent.click(screen.getByRole("button", { name }));
        expect(callback).toHaveBeenCalled();
      }
      expect(
        screen.getByRole("button", { name: "Minhas solicitações" }),
      ).toBeTruthy();
    },
  );
  it("não oferece rotas exclusivas da Matriz em outra unidade nem inventa zero durante leitura", () => {
    render(
      <ManagerPendingPanel {...props} credential="ficticio" unit="filial-1" />,
    );
    expect(
      document.querySelector("[data-manager-sector-total]")?.textContent,
    ).toBeUndefined();
    expect(
      screen.getByRole("button", { name: "Abrir pendências administrativas" })
        .textContent,
    ).toContain("—");
    expect(
      screen.queryByRole("button", { name: "Abrir cancelamentos" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Abrir devoluções" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Abrir pendências administrativas" }),
    ).toBeTruthy();
    expect(query).toHaveBeenCalledExactlyOnceWith(
      "administration/central:summary",
      {
        credential: "ficticio",
        unit: "filial-1",
        includePresentationCounts: true,
      },
    );
  });
});
