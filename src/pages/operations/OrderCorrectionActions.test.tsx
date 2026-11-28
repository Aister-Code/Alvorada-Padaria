// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { OrderConferencePrimary } from "./OrderConferenceBoard";

const transport = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
  nonce: 0,
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
}));
vi.mock("@/pages/clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => String(++transport.nonce).padStart(64, "0"),
}));
vi.mock("@/pages/catalog/page", () => ({
  CatalogReadingSurface: ({
    children,
  }: {
    children: import("react").ReactNode;
  }) => <div>{children}</div>,
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button aria-label="Fechar" onClick={onClose}>
      Fechar
    </button>
  ),
}));
const actor = {
  operatorId: "actor",
  name: "Operador exemplo",
  role: "gerente",
};
const issue = {
  id: "issue",
  itemKey: "item",
  itemName: "Misto",
  target: "cozinha",
  station: "tradicionais",
  reason: "Preparo incorreto",
  reported: { actor, at: 1 },
  requiresReturn: true,
  ready: false,
  visible: true,
  canAuthorize: false,
  canCorrect: false,
  returnFingerprint: "r".repeat(64),
  returnLabel: null as string | null,
  blockedReturn: null,
  status: "Aguardando autorização da gerência",
  label: "Preparo na cozinha · Tradicionais",
  corrected: null as null | {
    fact: { actor: typeof actor; at: number };
    fingerprint: string;
  },
};
const initial = {
  id: "conference",
  number: "Pedido #000006",
  version: 2,
  order: { kind: "catalog", requestId: "request" },
  reviewFingerprint: "f".repeat(64),
  state: "pending",
  destination: "delivery",
  cancelled: false,
  changed: false,
  canAct: true,
  canServe: false,
  confirmed: null as null | { actor: typeof actor; at: number },
  released: null,
  impediment: "Preparo incorreto",
  needsReconference: true,
  correctionsPending: true,
  corrections: [issue],
  problemItems: [
    {
      key: "item",
      name: "Misto",
      sector: "cozinha",
      label: "Preparo na cozinha",
    },
  ],
  items: [
    {
      key: "item",
      name: "Misto",
      quantity: 1,
      prepared: true,
      details: [],
      sector: "cozinha",
    },
  ],
};
let row: typeof initial;
const view = () => (
  <OrderConferencePrimary
    credential={"a".repeat(64)}
    unit="matriz"
    order={row.order as never}
    includeService
  />
);
beforeEach(() => {
  vi.clearAllMocks();
  transport.nonce = 0;
  row = structuredClone(initial);
  transport.read.mockImplementation(() => row);
  transport.write.mockResolvedValue({ version: 3 });
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});
describe("DEC386: setor, Corrigido e nova conferência", () => {
  it.each([false, true])(
    "DEC403: identifica motivo em áudio na correção e confirmação, noite=%s",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      row.corrections[0] = { ...issue, reason: "", canCorrect: true };
      render(view());
      expect(screen.getByText("Misto · Motivo em áudio")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Conferir itens" }));
      expect(screen.getByText("Motivo em áudio")).toBeTruthy();
      expect(
        screen.getByRole("checkbox", { name: "Conferir Misto" }),
      ).toBeTruthy();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it("DEC397 autorização mostra a etapa física e o responsável diferentes", () => {
    row.corrections[0] = {
      ...issue,
      canAuthorize: true,
      returnLabel: "Separação dos itens",
    };
    render(view());
    fireEvent.click(screen.getByRole("button", { name: "Autorizar retorno" }));
    expect(
      screen.getByText("Setor responsável: Preparo na cozinha · Tradicionais"),
    ).toBeTruthy();
    expect(
      screen.getByText("Retornar etapa de preparo? Separação dos itens"),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("conferidor acompanha o impedimento sem botão de corrigir ou liberar", () => {
    render(view());
    expect(screen.getByRole("status").textContent).toContain(
      "Aguardando autorização",
    );
    expect(screen.queryByRole("button", { name: "Conferir itens" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Conferir novamente" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Encaminhar à entrega" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("posto autorizado confirma Corrigido uma vez e aguarda a conferência", async () => {
    row.canAct = false;
    row.corrections[0] = {
      ...issue,
      requiresReturn: false,
      canCorrect: true,
      status: "A corrigir",
    };
    const mounted = render(view());
    fireEvent.click(screen.getByRole("button", { name: "Conferir itens" }));
    const dialog = screen.getByRole("dialog", { name: "Conferir correção" });
    expect(dialog).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: "Conferir Misto" }));
    const yes = screen.getByRole("button", { name: "Finalizar correção" });
    fireEvent.click(yes);
    fireEvent.click(yes);
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0][0]).toBe(
      "operations/fulfillment:correctionChange",
    );
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      action: "correct",
      correctionId: "issue",
      expectedVersion: 2,
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    row = {
      ...row,
      version: 3,
      correctionsPending: false,
      corrections: [
        {
          ...row.corrections[0],
          ready: true,
          canCorrect: false,
          status: "Aguardando nova conferência",
          corrected: { fact: { actor, at: 2 }, fingerprint: "source" },
        },
      ],
    };
    mounted.rerender(view());
    expect(screen.queryByText(/Corrigido por Operador exemplo/)).toBeNull();
    expect(screen.getByText("Aguardando nova conferência")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
  it("gerência autoriza pelo comando próprio; atualização durante confirmação impede envio", () => {
    row.corrections[0].canAuthorize = true;
    const mounted = render(view());
    fireEvent.click(screen.getByRole("button", { name: "Autorizar retorno" }));
    expect(
      screen.getByRole("dialog", { name: "Autorizar retorno?" }),
    ).toBeTruthy();
    row = { ...row, version: 3 };
    mounted.rerender(view());
    expect(screen.getByRole("alert").textContent).toContain(
      "Pedido atualizado",
    );
    fireEvent.click(screen.getByRole("button", { name: "Autorizar retorno" }));
    expect(transport.write).not.toHaveBeenCalled();
  });
  it.each(
    ["delivery", "counter", "table"].flatMap((destination) =>
      [false, true].map((night) => ({ destination, night })),
    ),
  )(
    "nova conferência para $destination noite=$night",
    async ({ destination, night }) => {
      document.documentElement.classList.toggle("dark", night);
      row.destination = destination;
      row.correctionsPending = false;
      row.corrections[0] = {
        ...issue,
        ready: true,
        status: "Aguardando nova conferência",
        corrected: { fact: { actor, at: 2 }, fingerprint: "source" },
      };
      const mounted = render(view());
      openCheckedConference("Conferir novamente");
      fireEvent.click(
        screen.getByRole("button", { name: "Confirmar conferência" }),
      );
      await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
      expect(transport.write.mock.calls[0][0]).toBe(
        "operations/fulfillment:change",
      );
      expect(transport.write.mock.calls[0][1].action).toBe("confirm");
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      row = {
        ...row,
        version: 3,
        corrections: [],
        needsReconference: false,
        confirmed: { actor, at: 3 },
        impediment: "",
      };
      mounted.rerender(view());
      expect(
        screen.getByRole("button", {
          name:
            destination === "delivery"
              ? "Liberar para entrega"
              : destination === "counter"
                ? "Liberar para retirada"
                : "Liberar para servir",
        }),
      ).toBeTruthy();
      expect(transport.write).toHaveBeenCalledTimes(1);
    },
  );
  it("erro conserva o diálogo e a chave da tentativa; fechar não grava", async () => {
    row.corrections[0] = { ...issue, requiresReturn: false, canCorrect: true };
    transport.write.mockRejectedValue(new Error("offline"));
    render(view());
    fireEvent.click(screen.getByRole("button", { name: "Conferir itens" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Conferir Misto" }));
    fireEvent.click(screen.getByRole("button", { name: "Finalizar correção" }));
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Finalizar correção" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[1][1].operationId).toBe(
      transport.write.mock.calls[0][1].operationId,
    );
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(transport.write).toHaveBeenCalledTimes(2);
  });
});

function openCheckedConference(name: string) {
  if (
    row.destination === "delivery" &&
    ["Conferir pedido", "Conferir novamente"].includes(name)
  )
    name = "Conferir para entrega";
  fireEvent.click(screen.getByRole("button", { name }));
  screen.getAllByRole("checkbox").forEach((square) => {
    if (square.getAttribute("aria-checked") !== "true") fireEvent.click(square);
  });
}
