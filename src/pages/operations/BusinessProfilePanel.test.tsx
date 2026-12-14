// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConvexError } from "convex/values";
import { getFunctionName } from "convex/server";
import { BusinessProfileEditor } from "./BusinessProfilePanel";
const transport = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
  print: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (_ref: unknown, args: unknown) =>
    args === "skip" ? undefined : transport.read(),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: transport.write }),
  clientRequestId: () => "request-001",
}));
vi.mock("./receiptPrinting", async (original) => ({
  ...(await original<typeof import("./receiptPrinting")>()),
  openReceiptWindow: transport.print,
}));
const scope = { credential: "a".repeat(64), unit: "matriz" };
const identity = {
  legalName: "Empresa fictícia Ltda",
  tradeName: "Padaria fictícia",
  cnpj: "11222333000181",
  stateRegistration: "",
  address: {
    street: "Rua fictícia",
    number: "10",
    complement: "",
    neighborhood: "Centro",
    city: "Cidade fictícia",
    state: "RO",
    postalCode: "76900000",
  },
};
const data = {
  manager: true,
  identity,
  version: 1,
  printer: { model: "Elgin i9", connection: "USB", paperWidthMm: 80 },
  updatedAt: null,
};
beforeEach(() => {
  vi.clearAllMocks();
  transport.write.mockResolvedValue({ version: 2, identity });
  transport.read.mockReturnValue([]);
});
afterEach(cleanup);
describe("DEC-322 — Empresa e impressão", () => {
  it("não inventa dados e aponta erro diretamente no campo", () => {
    render(
      <BusinessProfileEditor
        scope={scope}
        data={{ ...data, identity: null, version: 0 }}
      />,
    );
    expect(
      (
        screen.getByRole("textbox", {
          name: "Razão social",
        }) as HTMLInputElement
      ).value,
    ).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Salvar dados" }));
    expect(transport.write).not.toHaveBeenCalled();
    expect(
      screen
        .getByRole("textbox", { name: "Razão social" })
        .getAttribute("aria-invalid"),
    ).toBe("true");
  });
  it("caixa consulta campos somente leitura sem botão de salvar", () => {
    render(
      <BusinessProfileEditor
        scope={scope}
        data={{ ...data, manager: false }}
      />,
    );
    expect(
      (
        screen.getByRole("textbox", {
          name: "Razão social",
        }) as HTMLInputElement
      ).readOnly,
    ).toBe(true);
    expect(screen.queryByRole("button", { name: "Salvar dados" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Histórico" })).toBeNull();
  });
  it("conserva versão no início da edição e não sobrescreve atualização concorrente", async () => {
    const view = render(<BusinessProfileEditor scope={scope} data={data} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Nome fantasia" }), {
      target: { value: "Nome editado" },
    });
    view.rerender(
      <BusinessProfileEditor
        scope={scope}
        data={{
          ...data,
          version: 2,
          identity: { ...identity, tradeName: "Nome concorrente" },
        }}
      />,
    );
    transport.write.mockRejectedValue(new ConvexError("business_conflict"));
    fireEvent.click(screen.getByRole("button", { name: "Salvar dados" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalled());
    expect(transport.write.mock.calls[0][1].expectedVersion).toBe(1);
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar edição" }));
    expect(
      (
        screen.getByRole("textbox", {
          name: "Nome fantasia",
        }) as HTMLInputElement
      ).value,
    ).toBe("Nome concorrente");
  });
  it("um teste de impressão usa a fila sem gravar comprovante ou dados empresariais", async () => {
    transport.read.mockReturnValue({
      manager: true,
      station: {
        id: "station524",
        label: "Caixa · Elgin i9",
        printerName: "Elgin i9",
        copies: 1,
        version: 1,
        enabled: true,
        online: false,
        ready: false,
        lastSeenAt: null,
      },
    });
    transport.write.mockResolvedValue({ jobId: "job524" });
    render(<BusinessProfileEditor scope={scope} data={data} />);
    fireEvent.click(screen.getByRole("button", { name: "Testar impressão" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(getFunctionName(transport.write.mock.calls[0][0])).toBe(
      "operations/attendancePrints:test",
    );
    expect(transport.write.mock.calls[0][1]).toEqual({
      ...scope,
      requestId: "request-001",
    });
    expect(transport.print).not.toHaveBeenCalled();
  });
  it("mantém os dados confirmados enquanto a consulta ao vivo se atualiza", async () => {
    const saved = { ...identity, tradeName: "Novo nome confirmado" };
    transport.write.mockResolvedValue({ version: 2, identity: saved });
    render(<BusinessProfileEditor scope={scope} data={data} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Nome fantasia" }), {
      target: { value: saved.tradeName },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar dados" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Cancelar edição" }),
      ).toBeNull(),
    );
    expect(
      (
        screen.getByRole("textbox", {
          name: "Nome fantasia",
        }) as HTMLInputElement
      ).value,
    ).toBe(saved.tradeName);
  });
});
