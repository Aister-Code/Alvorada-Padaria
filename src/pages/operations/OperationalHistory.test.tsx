// @vitest-environment jsdom
import { StrictMode, useState } from "react";
import { createPortal } from "react-dom";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ChronologicalHistory,
  HistoryGroup,
  HistoryPortalBridge,
  HistoryPortalHost,
  HistoryRecord,
  newestHistoryFirst,
  historyTimestamp,
} from "./OperationalHistory";
afterEach(cleanup);
const rows = () =>
  screen
    .getByRole("list", { name: "Histórico do pedido" })
    .querySelectorAll(":scope > li");
const recordText = (row: Element) =>
  row.querySelector("[data-history-content]")?.textContent;

describe("DEC510 common operational history", () => {
  it("sorts recorded times and versions without mutating or fabricating timestamps", () => {
    const source = [
      { at: 10, sequence: 1 },
      { at: 30, sequence: 2 },
      { at: 30, sequence: 3 },
      { at: null },
      { at: NaN },
      { at: 20 },
    ];
    expect(newestHistoryFirst(source)).toEqual([
      source[2],
      source[1],
      source[5],
      source[0],
      source[3],
      source[4],
    ]);
    expect(source[0]).toEqual({ at: 10, sequence: 1 });
    expect(historyTimestamp("2026-10-30T16:50:00.000Z")).toBe(
      Date.UTC(2026, 9, 30, 16, 50),
    );
    for (const absent of [undefined, null, "invalid", Infinity])
      expect(historyTimestamp(absent)).toBeNull();
    expect(historyTimestamp(0)).toBe(0);
  });
  it("merges mixed readers by time in DOM order, without losing actions or duplicating facts", () => {
    const action = vi.fn();
    function History({ additional = false }: { additional?: boolean }) {
      return (
        <StrictMode>
          <ChronologicalHistory>
            <HistoryRecord eventKey="created" at={1}>
              Pedido aberto
            </HistoryRecord>
            <ChronologicalHistory>
              <HistoryRecord eventKey="partial" at={3}>
                <button onClick={action}>Pagamento parcial</button>
              </HistoryRecord>
              <HistoryRecord eventKey="edit" at={4}>
                Item alterado
              </HistoryRecord>
              {additional && (
                <HistoryRecord eventKey="supplement" at={5}>
                  Complemento recebido
                </HistoryRecord>
              )}
            </ChronologicalHistory>
            <HistoryRecord eventKey="partial" at={3}>
              <button onClick={action}>Pagamento parcial</button>
            </HistoryRecord>
            <HistoryRecord eventKey="undated" at={null}>
              Registro antigo
            </HistoryRecord>
          </ChronologicalHistory>
        </StrictMode>
      );
    }
    const view = render(<History />);
    expect([...rows()].map(recordText)).toEqual([
      "Item alterado",
      "Pagamento parcial",
      "Pedido aberto",
      "Registro antigo",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Pagamento parcial" }));
    expect(action).toHaveBeenCalledOnce();
    view.rerender(<History additional />);
    expect(recordText(rows()[0])).toBe("Complemento recebido");
    expect(screen.getAllByRole("list")).toHaveLength(1);
  });
  it("keeps an already loaded duplicate when another reader unmounts and merges older pages below", () => {
    function History({ second }: { second: boolean }) {
      const [older, setOlder] = useState(false);
      return (
        <ChronologicalHistory>
          <HistoryRecord eventKey="same" at={2}>
            Recebido
          </HistoryRecord>
          {second && (
            <HistoryRecord eventKey="same" at={2}>
              Recebido
            </HistoryRecord>
          )}
          {older && (
            <HistoryRecord eventKey="old" at={1}>
              Pedido aberto
            </HistoryRecord>
          )}
          <button onClick={() => setOlder(true)}>Mais registros</button>
        </ChronologicalHistory>
      );
    }
    const view = render(<History second />);
    expect(rows()).toHaveLength(1);
    view.rerender(<History second={false} />);
    fireEvent.click(screen.getByText("Mais registros"));
    expect([...rows()].map(recordText)).toEqual(["Recebido", "Pedido aberto"]);
  });
  it("bridges the existing menu history portal into the same chronological feed", () => {
    function PortalHistory() {
      const [host, setHost] = useState<HTMLDivElement | null>(null);
      return (
        <>
          <ChronologicalHistory>
            <HistoryRecord eventKey="receipt" at={2}>
              Pagamento
            </HistoryRecord>
            <HistoryPortalHost onHost={setHost} />
          </ChronologicalHistory>
          {host &&
            createPortal(
              <HistoryPortalBridge host={host}>
                <HistoryRecord eventKey="return" at={3}>
                  Retorno de preparo
                </HistoryRecord>
              </HistoryPortalBridge>,
              host,
            )}
        </>
      );
    }
    render(<PortalHistory />);
    expect([...rows()].map(recordText)).toEqual([
      "Retorno de preparo",
      "Pagamento",
    ]);
  });
  it("sorts a standalone source and preserves the original row semantics", () => {
    render(
      <HistoryGroup as="ol" aria-label="Impressões">
        <HistoryRecord as="li" eventKey="old" at={1}>
          Primeira impressão
        </HistoryRecord>
        <HistoryRecord as="li" eventKey="new" at={2}>
          Reimpressão
        </HistoryRecord>
      </HistoryGroup>,
    );
    expect(
      screen.getAllByRole("listitem").map((row) => row.textContent),
    ).toEqual(["Reimpressão", "Primeira impressão"]);
  });
  it("groups factual days, keeps undated last and exposes original details and tools", () => {
    const click = vi.fn();
    const { container } = render(
      <ChronologicalHistory>
        <HistoryRecord tools at={null} eventKey="search">
          <button>Pesquisar histórico geral</button>
        </HistoryRecord>
        <HistoryRecord
          at={Date.UTC(2026, 9, 30, 15)}
          eventKey="older"
          summary="Pagamento recebido"
          actor="Ruth"
        >
          <button onClick={click}>Conferir recibo</button>
        </HistoryRecord>
        <HistoryRecord at={Date.UTC(2026, 9, 31, 2)} eventKey="newer">
          Item alterado
        </HistoryRecord>
        <HistoryRecord at={null} eventKey="legacy">
          Registro legado
        </HistoryRecord>
      </ChronologicalHistory>,
    );
    expect(
      [...container.querySelectorAll("[data-history-day]")].map(
        (e) => e.textContent,
      ),
    ).toEqual(["30 de outubro de 2026", "Data não informada"]);
    expect(rows()).toHaveLength(3);
    expect(
      screen
        .getByRole("button", { name: "Pesquisar histórico geral" })
        .closest("li"),
    ).toBeNull();
    fireEvent.click(screen.getByText("Pagamento recebido"));
    fireEvent.click(screen.getByRole("button", { name: "Conferir recibo" }));
    expect(click).toHaveBeenCalledOnce();
    expect(container.querySelector("summary")?.textContent).toContain("Ruth");
  });
});
