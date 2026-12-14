// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import { AccountsPanel } from "./AccountsPanel";
import { AccountingReport } from "./AccountingReport";
import { summarizeAccounting } from "@/convex/operations/accountingContracts";
import type { ReportEntry } from "@/convex/operations/accountingContracts";
const transport = vi.hoisted(() => ({
  read: vi.fn(),
  pages: vi.fn(),
  write: vi.fn(),
  more: vi.fn(),
  nonce: 0,
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    transport.read(getFunctionName(ref), args),
  usePaginatedQuery: (
    ref: Parameters<typeof getFunctionName>[0],
    args: unknown,
  ) => transport.pages(getFunctionName(ref), args),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => String(++transport.nonce).padStart(64, "0"),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    title,
    children,
    footer,
  }: {
    title: string;
    children: ReactNode;
    footer: ReactNode;
  }) => (
    <section role="dialog" aria-label={title}>
      {children}
      {footer}
    </section>
  ),
}));
const scope = { credential: "a".repeat(64), unit: "matriz" };
const account = {
  _id: "account",
  code: "001",
  name: "Receitas de vendas",
  kind: "revenue",
  active: true,
  version: 3,
};
const row: ReportEntry = {
  key: "sale",
  at: Date.now(),
  unit: "matriz",
  origin: "counter",
  kind: "sale",
  cents: 1200,
  classified: false,
  lines: [
    {
      key: "unknown",
      category: "Não classificado",
      sector: null,
      accountKey: "sales",
      cents: 1200,
    },
  ],
};
beforeEach(() => {
  vi.clearAllMocks();
  transport.nonce = 0;
  transport.read.mockReturnValue({
    canEdit: true,
    rows: [],
    initialAvailable: true,
  });
  transport.pages.mockImplementation(
    (name: string, args: { stream?: string }) => ({
      results:
        name.endsWith(":reportPage") && args.stream === "sales" ? [row] : [],
      status: "Exhausted",
      loadMore: transport.more,
    }),
  );
  transport.write.mockResolvedValue({ saved: true });
});
afterEach(cleanup);
describe("DEC-281 — Contas no Caixa", () => {
  it("mostra as oito contas aprovadas sem criar dados ao abrir", () => {
    render(<AccountsPanel scope={scope} />);
    expect(screen.getByText("008 · A receber — Cielo")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Criar plano inicial" }).className,
    ).toContain("min-h-11");
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("a criação explícita usa somente a mutation aprovada", async () => {
    render(<AccountsPanel scope={scope} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Criar plano inicial" }),
    );
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Salvar",
      }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0]).toEqual([
      "operations/accounting:saveAccount",
      { ...scope, action: "initialize", operationId: "1".padStart(64, "0") },
    ]);
  });
  it("Caixa vê o plano/histórico, sem edição nem inicialização", () => {
    transport.read.mockReturnValue({
      canEdit: false,
      rows: [account],
      initialAvailable: false,
    });
    render(<AccountsPanel scope={scope} />);
    expect(screen.getByRole("button", { name: "Histórico" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Editar conta / })).toBeNull();
    expect(screen.queryByRole("button", { name: "Nova conta" })).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("mantém os campos após falha e reutiliza a mesma operação ao tentar novamente", async () => {
    transport.read.mockReturnValue({
      canEdit: true,
      rows: [account],
      initialAvailable: false,
    });
    transport.write.mockRejectedValue(new Error("network"));
    render(<AccountsPanel scope={scope} />);
    fireEvent.click(screen.getByRole("button", { name: /^Editar conta / }));
    fireEvent.change(screen.getByLabelText("Nome *"), {
      target: { value: "Receitas atualizadas" },
    });
    fireEvent.change(screen.getByLabelText("Motivo *"), {
      target: { value: "Organização aprovada" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        "Não foi possível salvar. Tente novamente.",
      ),
    );
    expect((screen.getByLabelText("Nome *") as HTMLInputElement).value).toBe(
      "Receitas atualizadas",
    );
    expect(
      (screen.getByLabelText("Natureza *") as HTMLSelectElement).disabled,
    ).toBe(true);
    const first = transport.write.mock.calls[0][1];
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[1][1]).toEqual(first);
    expect(first).toMatchObject({
      id: "account",
      expectedVersion: 3,
      reason: "Organização aprovada",
    });
  });
  it("conflito impede sobrescrever versão de outra aba", async () => {
    transport.read.mockReturnValue({
      canEdit: true,
      rows: [account],
      initialAvailable: false,
    });
    transport.write.mockRejectedValue(new ConvexError("account_conflict"));
    render(<AccountsPanel scope={scope} />);
    fireEvent.click(screen.getByRole("button", { name: /^Editar conta / }));
    fireEvent.change(screen.getByLabelText("Motivo *"), {
      target: { value: "Alteração justificada" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Conta atualizada",
      ),
    );
    expect(
      (screen.getByRole("button", { name: "Salvar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
});
describe("DEC-281 — relatórios sem totais parciais", () => {
  it("agrupa valores assinados e não trata reclassificação como outra venda", () => {
    const other: ReportEntry = {
      ...row,
      key: "reclass",
      kind: "reclassification",
      cents: 0,
      lines: [
        { ...row.lines[0], cents: -1200 },
        { ...row.lines[0], key: "lanches", category: "Lanches", cents: 1200 },
      ],
    };
    const data = summarizeAccounting([row, other]);
    expect(data.total).toBe(1200);
    expect(data.categories).toEqual([
      { name: "Não classificado", cents: 0 },
      { name: "Lanches", cents: 1200 },
    ]);
    expect(summarizeAccounting([row, other], "delivery").total).toBe(0);
    expect(summarizeAccounting([row, other], "all", "lanches").total).toBe(
      1200,
    );
  });
  it("carrega todas as páginas antes de exibir total e não ativa conciliação", () => {
    transport.pages.mockReturnValue({
      results: [row],
      status: "CanLoadMore",
      loadMore: transport.more,
    });
    render(<AccountingReport scope={scope} allowedUnits={["matriz"]} />);
    expect(screen.getByRole("status").textContent).toBe(
      "Calculando relatório...",
    );
    expect(screen.queryByText(/Vendas e ajustes/)).toBeNull();
    expect(transport.more).toHaveBeenCalledWith(100);
    expect(
      screen.getByText("Taxas e crédito bancário: não conciliados."),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("filtra origem e unidade autorizada sem reescrever históricos", () => {
    render(
      <AccountingReport scope={scope} allowedUnits={["matriz", "filial-1"]} />,
    );
    expect(screen.getByText(/Vendas e ajustes · R\$/).textContent).toContain(
      "12,00",
    );
    fireEvent.change(screen.getByLabelText("Origem"), {
      target: { value: "delivery" },
    });
    expect(screen.getByText(/Vendas e ajustes · R\$/).textContent).toContain(
      "0,00",
    );
    fireEvent.change(screen.getByLabelText("Unidade"), {
      target: { value: "filial-1" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Atualizar relatório" }),
    );
    expect(
      transport.pages.mock.calls.some(([, args]) => args.unit === "filial-1"),
    ).toBe(true);
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("não oferece unidade fora da sessão e impede período invertido", () => {
    render(<AccountingReport scope={scope} allowedUnits={["matriz"]} />);
    expect(screen.queryByRole("option", { name: "Filial" })).toBeNull();
    fireEvent.change(screen.getByLabelText("De"), {
      target: { value: "2026-10-08" },
    });
    fireEvent.change(screen.getByLabelText("Até"), {
      target: { value: "2026-10-07" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Atualizar relatório" }),
    );
    expect(screen.getByRole("alert").textContent).toBe("Confira o período.");
  });
});
