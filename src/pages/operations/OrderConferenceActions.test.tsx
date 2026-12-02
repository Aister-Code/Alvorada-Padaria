// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render as renderWithTestingLibrary,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import type { ReactNode } from "react";
import { OperatorContext } from "@/auth/sessionCredential";
import { OrderConferencePrimary } from "./OrderConferenceBoard";
import type { CorrectionRecipientOption } from "@/convex/operations/correctionRouting";

const transport = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
  nonce: 0,
}));
vi.mock("../chat/ChatMedia", () => ({
  ChatMedia: ({ file }: { file: File }) => <p>Prévia: {file.name}</p>,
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
  name: "Conferidor fictício",
  role: "gerente",
};
function ConferenceSession({ children }: { children: ReactNode }) {
  return (
    <OperatorContext.Provider value={{
      operator: { ...actor, units: ["matriz"] },
      credential: "b".repeat(64),
      ready: true,
      login: vi.fn(),
      logout: vi.fn(),
    }}>
      {children}
    </OperatorContext.Provider>
  );
}
function render(children: ReactNode) {
  return renderWithTestingLibrary(children, { wrapper: ConferenceSession });
}
const initial = {
  id: "conference",
  number: "Pedido #000006",
  label: "Cliente fictício",
  version: 1,
  order: { kind: "catalog" as const, requestId: "request" },
  reviewFingerprint: "a".repeat(64),
  state: "pending",
  destination: "delivery",
  courierRequired: false,
  canAssignCourier: true,
  deliveryIssue: null as string | null,
  canResolveDeliveryIssue: true,
  courier: null as null | {
    name: string;
    version: number;
    valid: boolean;
    assigned?: boolean;
  },
  cancelled: false,
  changed: false,
  canAct: true,
  canServe: false,
  confirmed: null as null | { actor: typeof actor; at: number },
  released: null as null | { actor: typeof actor; at: number },
  impediment: "",
  problemItems: [
    {
      key: "item",
      name: "Misto",
      sector: "cozinha",
      station: null,
      label: "Preparo na cozinha",
      recipientOptions: [
        {
          id: "cook",
          name: "Cozinheiro",
          role: "producao",
          target: "cozinha",
          station: "pizzas",
          label: "Pizzas",
          originalId: "cook",
          originalName: "Cozinheiro",
          requiresReturn: true,
        },
      ] as CorrectionRecipientOption[],
      targets: [
        {
          value: "cozinha",
          label: "Preparo na cozinha",
          requiresStation: false,
        },
        {
          value: "atendimento",
          label: "Separação dos itens",
          requiresStation: false,
        },
        { value: "separacao", label: "Conferência", requiresStation: false },
      ],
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
    credential={"b".repeat(64)}
    unit="matriz"
    order={row.order as never}
    includeService
  />
);
beforeEach(() => {
  vi.clearAllMocks();
  transport.nonce = 0;
  row = structuredClone(initial);
  transport.read.mockImplementation((name) =>
    name === "operations/cashHandoff:detail"
      ? null
      : name === "operations/courierPeriods:available"
        ? {
            configured: false,
            version: 1,
            people: [{ id: "courier", name: "Entregador fictício 01" }],
          }
        : row,
  );
  transport.write.mockResolvedValue({ version: 2 });
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});

describe("DEC389: escolha de entregador antes de encaminhar", () => {
  it.each([false, true])(
    "DEC533 preserva entregador e conferência ao resolver pendência, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      row.courierRequired = true;
      row.courier = {
        name: "Entregador escolhido",
        version: 2,
        assigned: true,
        valid: false,
      };
      row.confirmed = { actor, at: 100 };
      row.deliveryIssue = "Maquineta sem conexão";
      const current = render(view());
      expect(
        screen.getByRole("button", { name: "Resolver pendência" }),
      ).toBeTruthy();
      expect(
        screen.queryByRole("button", { name: "Escolher entregador" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Liberar para entrega" }),
      ).toBeNull();
      expect(transport.write).not.toHaveBeenCalled();
      row = {
        ...row,
        deliveryIssue: null,
        courier: { ...row.courier, version: 3, valid: true },
      };
      current.rerender(view());
      expect(
        screen.queryByRole("button", { name: "Escolher entregador" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Conferir para entrega" }),
      ).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: "Liberar para entrega" }),
      );
      await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
      expect(transport.write).toHaveBeenCalledWith(
        "operations/fulfillment:change",
        expect.objectContaining({
          action: "release",
          expectedCourierVersion: 3,
          expectedFingerprint: row.reviewFingerprint,
        }),
      );
    },
  );
  it("DEC533 exige conferir itens alterados sem pedir novamente o entregador", () => {
    row.courierRequired = true;
    row.courier = {
      name: "Entregador escolhido",
      version: 3,
      assigned: true,
      valid: true,
    };
    row.changed = true;
    render(view());
    expect(
      screen.getByRole("button", { name: "Conferir para entrega" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Escolher entregador" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Liberar para entrega" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC533 não oferece solução ou liberação sem acesso autorizado", () => {
    row.courierRequired = true;
    row.courier = {
      name: "Entregador escolhido",
      version: 2,
      assigned: true,
      valid: false,
    };
    row.confirmed = { actor, at: 100 };
    row.deliveryIssue = "Maquineta sem conexão";
    row.canResolveDeliveryIssue = false;
    render(view());
    expect(screen.getByText("Aguardando solução da pendência.")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Resolver pendência" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Escolher entregador" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC532 conferencia antiga exige cada quadrado e nao confirma conteudo atualizado", async () => {
    row.items.push({
      ...row.items[0],
      key: "drink",
      name: "Suco",
      quantity: 2,
    });
    const view = render(
      <OrderConferencePrimary
        credential={"b".repeat(64)}
        unit="matriz"
        order={row.order as never}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Conferir para entrega" }),
    );
    const confirm = screen.getByRole("button", {
      name: "Confirmar conferência",
    });
    expect(confirm.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(confirm);
    expect(transport.write).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Confira os itens antes de confirmar.");
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Conferir Misto" }));
    expect(confirm.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByRole("checkbox", { name: "Conferir Suco" }));
    expect(confirm.hasAttribute("aria-disabled")).toBe(false);
    expect(screen.queryByText("O pedido está completo e correto?")).toBeNull();
    row = { ...row, version: 2, reviewFingerprint: "z".repeat(64) };
    view.rerender(
      <OrderConferencePrimary
        credential={"b".repeat(64)}
        unit="matriz"
        order={row.order as never}
      />,
    );
    fireEvent.click(confirm);
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC474 retirada primária respeita liberação, permissão e versão da conferência", async () => {
    row = {
      ...row,
      state: "released",
      destination: "pickup",
      canServe: true,
      confirmed: { actor, at: 1 },
      released: { actor, at: 2 },
    };
    const confirmed = vi.fn();
    render(
      <OrderConferencePrimary
        credential={"b".repeat(64)}
        unit="matriz"
        order={row.order as never}
        includeService
        pickupLabel="Confirmar retirada"
        onServiceConfirmed={confirmed}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirmar retirada" }));
    await waitFor(() => expect(confirmed).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0]).toEqual([
      "operations/fulfillment:change",
      expect.objectContaining({ action: "service", expectedVersion: 1 }),
    ]);
  });
  it.each([
    { changed: true },
    { cancelled: true },
    { canServe: false },
    { destination: "delivery" },
  ])(
    "DEC474 não troca conferência ou entrega externa por retirada: %j",
    (override) => {
      row = {
        ...row,
        state: "released",
        destination: "pickup",
        canServe: true,
        confirmed: { actor, at: 1 },
        released: { actor, at: 2 },
        ...override,
      };
      render(
        <OrderConferencePrimary
          credential={"b".repeat(64)}
          unit="matriz"
          order={row.order as never}
          includeService
          pickupLabel="Confirmar retirada"
        />,
      );
      expect(
        screen.queryByRole("button", { name: "Confirmar retirada" }),
      ).toBeNull();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it.each([false, true])(
    "DEC403: problema só com áudio sem liberar o pedido, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ attachmentId: "audio-report" }),
        }),
      );
      transport.write.mockImplementation(async (name) =>
        name === "operations/reasonMedia:prepareUpload"
          ? { attachmentId: "audio-report" }
          : { version: 2 },
      );
      try {
        render(view());
        openCheckedConference("Conferir pedido");
        fireEvent.click(
          screen.getByRole("button", { name: "Não, informar problema" }),
        );
        expect(screen.queryByLabelText("Item com problema")).toBeNull();
        expect(screen.getByText("Cozinheiro · Pizzas")).toBeTruthy();
        fireEvent.change(screen.getByLabelText("Arquivo do motivo"), {
          target: {
            files: [
              new File(["OggSmotivo"], "motivo.ogg", { type: "audio/ogg" }),
            ],
          },
        });
        fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
        await waitFor(() =>
          expect(transport.write).toHaveBeenCalledWith(
            "operations/fulfillment:correctionChange",
            expect.objectContaining({
              action: "report",
              note: "",
              attachmentIds: ["audio-report"],
              itemKey: "item",
            }),
          ),
        );
        expect(
          transport.write.mock.calls.some(([, args]) =>
            ["confirm", "release"].includes(args.action),
          ),
        ).toBe(false);
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );
  it.each([false, true])(
    "dia/noite=%s mantém confirmação, seleção e encaminhamento separados",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      row.courierRequired = true;
      const mounted = render(view());
      expect(
        screen.queryByRole("button", { name: "Escolher entregador" }),
      ).toBeNull();
      expect(
        transport.read.mock.calls.some(
          ([name]) => name === "operations/courierPeriods:available",
        ),
      ).toBe(false);
      openCheckedConference("Conferir pedido");
      fireEvent.click(
        screen.getByRole("button", { name: "Confirmar conferência" }),
      );
      await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      row = { ...row, version: 2, confirmed: { actor, at: Date.now() } };
      mounted.rerender(view());
      expect(
        screen.queryByRole("button", { name: "Liberar para entrega" }),
      ).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: "Escolher entregador" }),
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Entregador fictício 01" }),
      );
      await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
      expect(transport.write.mock.calls[1]).toEqual([
        "operations/dispatch:change",
        expect.objectContaining({
          action: "assign",
          mode: "atendimento",
          expectedVersion: 0,
          courierId: "courier",
          expectedScheduleVersion: 1,
        }),
      ]);
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(
        screen.queryByRole("button", { name: "Liberar para entrega" }),
      ).toBeNull();
      row = {
        ...row,
        courier: { name: "Entregador fictício 01", version: 1, valid: true },
      };
      mounted.rerender(view());
      expect(
        screen.getByRole("button", {
          name: "Alterar entregador · Entregador fictício 01",
        }),
      ).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", { name: "Liberar para entrega" }),
      );
      await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(3));
      expect(transport.write.mock.calls[2][1]).toMatchObject({
        action: "release",
        expectedVersion: 2,
        expectedCourierVersion: 1,
      });
    },
  );
  it("quem confere sem designar aguarda a escolha autorizada; Atendente escolhe sem encaminhar", () => {
    row = {
      ...row,
      courierRequired: true,
      canAssignCourier: false,
      confirmed: { actor, at: 1 },
    };
    const mounted = render(view());
    expect(screen.getByText("Aguardando entregador")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Escolher entregador" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Liberar para entrega" }),
    ).toBeNull();
    row = {
      ...row,
      courier: { name: "Entregador fictício 01", version: 1, valid: true },
    };
    mounted.rerender(view());
    expect(
      screen.getByRole("button", { name: "Liberar para entrega" }),
    ).toBeTruthy();
    row = { ...row, canAct: false, canAssignCourier: true, courier: null };
    mounted.rerender(view());
    expect(
      screen.getByRole("button", { name: "Escolher entregador" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Liberar para entrega" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("mantém o lápis para entregador indisponível e exige nova conferência após mudança nos itens", () => {
    row = {
      ...row,
      courierRequired: true,
      confirmed: { actor, at: 1 },
      courier: {
        name: "Entregador antigo",
        version: 3,
        assigned: false,
        valid: false,
      },
    };
    const mounted = render(view());
    expect(
      screen.queryByRole("button", { name: "Escolher entregador" }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Alterar entregador · Entregador antigo",
      }),
    );
    expect(
      screen.getByRole("dialog", { name: "Escolher entregador" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(transport.write).not.toHaveBeenCalled();
    const release = screen.getByRole<HTMLButtonElement>("button", {
      name: "Liberar para entrega",
    });
    expect(release.disabled).toBe(true);
    expect(
      screen.getByText(/Entregador alterado ou indisponível/),
    ).toBeTruthy();
    row = { ...row, courier: { ...row.courier!, assigned: true, valid: true } };
    mounted.rerender(view());
    expect(release.disabled).toBe(false);
    row = { ...row, changed: true };
    mounted.rerender(view());
    expect(
      screen.queryByRole("button", { name: "Escolher entregador" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Liberar para entrega" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Conferir para entrega" }),
    ).toBeTruthy();
  });
});

describe("DEC385: um CTA, confirmação e destino", () => {
  it.each([false, true])(
    "DEC421 problema usa destinatário factual sem retorno de preparo quando a tarefa é conferência, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      row.problemItems[0].recipientOptions = [
        {
          id: "packer" as never,
          name: "Conferidor",
          role: "atendente",
          target: "separacao",
          label: "Conferência",
          originalId: "packer" as never,
          originalName: "Conferidor",
          requiresReturn: false,
        },
      ];
      render(view());
      openCheckedConference("Conferir pedido");
      fireEvent.click(
        screen.getByRole("button", { name: "Não, informar problema" }),
      );
      expect(screen.queryByLabelText("Retornar etapa de preparo?")).toBeNull();
      const confirm = screen.getByRole("button", {
        name: "Enviar",
      });
      fireEvent.click(confirm);
      expect(transport.write).not.toHaveBeenCalled();
      expect(screen.getByRole("alert").textContent).toContain(
        "Assinale um problema",
      );
      fireEvent.change(screen.getByLabelText("Problema"), {
        target: { value: "Corrigir a separação do item" },
      });
      expect(transport.write).not.toHaveBeenCalled();
      fireEvent.click(confirm);
      await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
      expect(transport.write).toHaveBeenCalledWith(
        "operations/fulfillment:correctionChange",
        expect.objectContaining({
          action: "report",
          itemKey: "item",
          target: "separacao",
          requiresReturn: false,
        }),
      );
    },
  );
  it("não transfere a espera de atualização para outro pedido", async () => {
    transport.write.mockResolvedValue({ version: 10 });
    const mounted = render(view());
    openCheckedConference("Conferir pedido");
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar conferência" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      screen
        .getByRole("button", { name: "Confirmando…" })
        .hasAttribute("disabled"),
    ).toBe(true);
    row = {
      ...structuredClone(initial),
      id: "another",
      order: { kind: "catalog", requestId: "another" },
    };
    mounted.rerender(view());
    expect(
      screen
        .getByRole("button", { name: "Conferir para entrega" })
        .hasAttribute("disabled"),
    ).toBe(false);
  });
  it.each(
    ["delivery", "counter", "table"].flatMap((destination) =>
      [false, true].map((night) => ({ destination, night })),
    ),
  )("$destination, noite=$night", async ({ destination, night }) => {
    document.documentElement.classList.toggle("dark", night);
    row.destination = destination;
    const mounted = render(view());
    openCheckedConference("Conferir pedido");
    expect(
      screen.getByRole("dialog", { name: "Conferir pedido" }),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
    const yes = screen.getByRole("button", { name: "Confirmar conferência" });
    fireEvent.click(yes);
    fireEvent.click(yes);
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      action: "confirm",
      expectedVersion: 1,
      expectedFingerprint: row.reviewFingerprint,
      unit: "matriz",
      order: row.order,
    });
    expect(transport.write.mock.calls[0][1]).not.toHaveProperty("actor");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      screen.queryByRole("button", { name: /Encaminhar|Liberar para/ }),
    ).toBeNull();
    row = { ...row, version: 2, confirmed: { actor, at: Date.now() } };
    mounted.rerender(view());
    const destinationLabel =
      destination === "delivery"
        ? "Liberar para entrega"
        : destination === "table"
          ? "Liberar para servir"
          : "Liberar para retirada";
    expect(screen.getByText(/Conferido por Conferidor fictício/)).toBeTruthy();
    expect(
      screen.queryByRole("heading", { name: "Conferência do pedido" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: destinationLabel }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[1][1]).toMatchObject({
      action: "release",
      expectedVersion: 2,
    });
    expect(transport.write.mock.calls[1][1].operationId).not.toBe(
      transport.write.mock.calls[0][1].operationId,
    );
  });
  it("fechar ou selecionar não não gravam; problema exige motivo e não encaminha", async () => {
    render(view());
    openCheckedConference("Conferir pedido");
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(transport.write).not.toHaveBeenCalled();
    openCheckedConference("Conferir pedido");
    fireEvent.click(
      screen.getByRole("button", { name: "Não, informar problema" }),
    );
    const save = screen.getByRole("button", { name: "Enviar" });
    fireEvent.click(save);
    expect(transport.write).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain(
      "Assinale um problema",
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Problema" }), {
      target: { value: "Faltou a bebida" },
    });
    fireEvent.click(save);
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      action: "report",
      note: "Faltou a bebida",
    });
    expect(
      transport.write.mock.calls.some(([, args]) => args.action === "release"),
    ).toBe(false);
  });
  it("revisão que muda com confirmação aberta exige fechar e rever", () => {
    const mounted = render(view());
    openCheckedConference("Conferir pedido");
    row = { ...row, version: 2, reviewFingerprint: "c".repeat(64) };
    mounted.rerender(view());
    expect(screen.getByRole("alert").textContent).toContain("Feche e revise");
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar conferência" }),
    );
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("falha mantém conferência pendente e conserva a chave de repetição", async () => {
    transport.write.mockRejectedValue(new ConvexError("conference_conflict"));
    render(view());
    openCheckedConference("Conferir pedido");
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar conferência" }),
    );
    await screen.findByRole("alert");
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar conferência" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[1][1].operationId).toBe(
      transport.write.mock.calls[0][1].operationId,
    );
    expect(screen.queryByText(/Conferido por/)).toBeNull();
  });
  it("preserva etapas de servir e retirar e não dá CTA a quem perdeu autorização", () => {
    row = {
      ...row,
      state: "released",
      destination: "table",
      canServe: true,
      confirmed: { actor, at: 1 },
      released: { actor, at: 2 },
    };
    const mounted = render(view());
    expect(
      screen.getByRole("button", { name: "Confirmar que foi servido" }),
    ).toBeTruthy();
    row = { ...initial, canAct: false };
    mounted.rerender(view());
    expect(screen.queryByRole("button")).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("mantém concluir preparo como única ação enquanto itens não estão prontos", () => {
    row.items[0].prepared = false;
    render(
      <OrderConferencePrimary
        credential="credential"
        unit="matriz"
        order={row.order as never}
        preparation={<button>Preparo concluído</button>}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Preparo concluído" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Conferir pedido" }),
    ).toBeNull();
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
