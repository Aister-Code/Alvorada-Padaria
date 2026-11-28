// @vitest-environment jsdom
import { useEffect } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { CentralNotification } from "@/convex/administration/contracts";
import {
  AdministrativeArrivalProvider,
  AdministrativeOrderAttention,
  usePublishAdministrativeAttention,
} from "./AdministrativeArrivalPlacement";
vi.mock("../../operations/DineInInbox", () => ({
  DineInInboxProvider: ({ children }: { children: React.ReactNode }) =>
    children,
}));
const entry: CentralNotification = {
  key: "correction:530",
  fingerprint: "530",
  source: "correction",
  title: "Correção",
  area: "catalogo",
  sender: "Equipe",
  kind: "issue",
  date: "2026-11-01T12:00:00Z",
  acknowledged: false,
  order: { kind: "catalog", requestId: "530" as never },
  note: "Teste",
  correctionReason: "Teste",
  orderSectorLabel: "Delivery",
  responsibleSectorLabel: "Separação dos itens · Separação",
};
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});
it.each([false, true])(
  "DEC530 correção inline mantém somente título e ação autorizada, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const open = vi.fn(),
      history = vi.fn();
    function Publish() {
      const publish = usePublishAdministrativeAttention();
      useEffect(
        () =>
          publish?.({
            credential: "a".repeat(64),
            unit: "matriz",
            entries: [entry],
            open,
            history,
          }),
        [publish],
      );
      return <AdministrativeOrderAttention identity="catalog:530" />;
    }
    render(
      <AdministrativeArrivalProvider>
        <Publish />
      </AdministrativeArrivalProvider>,
    );
    const block = screen.getByRole("group", { name: "Correção pendente" });
    expect(within(block).getByText("A corrigir")).toBeTruthy();
    expect(within(block).getAllByRole("button")).toHaveLength(1);
    expect(block.textContent).not.toMatch(/Delivery|Separação|Teste|Histórico/);
    expect(block.className).toContain("border-y");
    fireEvent.click(
      within(block).getByRole("button", { name: "Abrir correção" }),
    );
    expect(open).toHaveBeenCalledExactlyOnceWith(entry);
    expect(history).not.toHaveBeenCalled();
  },
);
it("DEC530 não cria comunicação sem snapshot autorizado", () => {
  render(
    <AdministrativeArrivalProvider>
      <AdministrativeOrderAttention identity="catalog:530" />
    </AdministrativeArrivalProvider>,
  );
  expect(screen.queryByRole("status")).toBeNull();
});
