// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { ReactNode } from "react";
import { OperatorContext } from "@/auth/sessionCredential";
import {
  useItemPreparationControls,
  SummaryPreparationReturn,
} from "./ItemPreparationReturn";

const mock = vi.hoisted(() => ({
  write: vi.fn(),
  read: vi.fn(),
  role: "gerente",
  nonce: 0,
}));
vi.mock("../chat/ChatMedia", () => ({
  ChatMedia: ({ file }: { file: File }) => <p>Prévia: {file.name}</p>,
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : mock.read(getFunctionName(ref), args),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      mock.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => (++mock.nonce).toString(16).padStart(64, "0"),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    title,
    children,
    footer,
    onClose,
    busy,
  }: {
    title: string;
    children: ReactNode;
    footer: ReactNode;
    onClose: () => void;
    busy: boolean;
  }) => (
    <section role="dialog" aria-label={title}>
      <button disabled={busy} onClick={onClose}>
        Fechar
      </button>
      {children}
      {footer}
    </section>
  ),
}));
const destinations = [
  {
    value: "cozinha" as const,
    label: "Preparo na cozinha",
    requiresStation: false,
  },
  {
    value: "atendimento" as const,
    label: "Separação dos itens",
    requiresStation: false,
  },
  { value: "separacao" as const, label: "Conferência", requiresStation: false },
];
let value = {
  canApply: true,
  fingerprint: "original",
  items: [
    {
      key: "pizza",
      name: "Pizza",
      sector: "cozinha",
      state: "in_progress",
      version: 1,
      orderId: "catalog-order",
      targets: destinations,
    },
  ],
};
function Example() {
  const controls = useItemPreparationControls(
    { credential: "session", unit: "matriz", mode: "atendimento" },
    { kind: "catalog", requestId: "request" as never },
  );
  return (
    <div>
      {controls.action("pizza")}
      {controls.returnableItems.map((item) => (
        <button
          key={item.key}
          aria-label={`Retornar preparo de ${item.name}`}
          onClick={(event) =>
            controls.requestReturn(item.key, event.currentTarget)
          }
        >
          Comando do menu
        </button>
      ))}
      {controls.node}
    </div>
  );
}

it("DEC483 a leitura não oferece seta de retorno para item em andamento", () => {
  function Reading() {
    const controls = useItemPreparationControls(
      { credential: "session", unit: "matriz", mode: "atendimento" },
      { kind: "catalog", requestId: "request" as never },
    );
    return (
      <>
        {controls.action("pizza")}
        {controls.node}
      </>
    );
  }
  render(
    <OperatorContext.Provider
      value={{ operator: { role: "gerente" } } as never}
    >
      <Reading />
    </OperatorContext.Provider>,
  );
  expect(screen.queryByRole("button", { name: /Retornar/ })).toBeNull();
  expect(mock.write).not.toHaveBeenCalled();
});
function view() {
  return (
    <OperatorContext.Provider
      value={{ operator: { role: mock.role }, credential: "session" } as never}
    >
      <Example />
    </OperatorContext.Provider>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  mock.role = "gerente";
  mock.nonce = 0;
  value = {
    canApply: true,
    fingerprint: "original",
    items: [
      {
        key: "pizza",
        name: "Pizza",
        sector: "cozinha",
        state: "in_progress",
        version: 1,
        orderId: "catalog-order",
        targets: destinations,
      },
    ],
  };
  mock.read.mockImplementation(() => value);
  mock.write.mockResolvedValue({ version: 2 });
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});

function summaryView() {
  return (
    <OperatorContext.Provider
      value={{ operator: { role: mock.role }, credential: "session" } as never}
    >
      <SummaryPreparationReturn
        scope={{ credential: "session", unit: "matriz", mode: "atendimento" }}
        order={{ kind: "catalog", requestId: "request" as never }}
      />
    </OperatorContext.Provider>
  );
}

describe("DEC-CATALOGO-380 retorno no resumo fechado", () => {
  it.each([false, true])(
    "um item abre a confirmação existente sem gravar, noite=%s",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      render(summaryView());
      fireEvent.click(screen.getByRole("button", { name: "Retornar etapa" }));
      expect(
        screen.getByRole("dialog", { name: "Retornar o preparo de Pizza?" }),
      ).toBeTruthy();
      expect(mock.write).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole("button", { name: "Preparo na cozinha" }),
      );
      expect(
        screen.getByRole("dialog", { name: "Retornar o preparo de Pizza?" }),
      ).toBeTruthy();
      expect(
        (
          screen.getByRole("button", {
            name: "Retornar",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true);
      fireEvent.click(screen.getByRole("button", { name: "Manter" }));
      expect(mock.write).not.toHaveBeenCalled();
    },
  );
  it("escolhe somente um item em andamento e mantém os demais", async () => {
    value.items.push(
      { ...value.items[0], key: "bolo", name: "Bolo" },
      { ...value.items[0], key: "suco", name: "Suco", state: "pending" },
    );
    render(summaryView());
    fireEvent.click(screen.getByRole("button", { name: "Retornar etapa" }));
    fireEvent.click(screen.getByRole("button", { name: "Preparo na cozinha" }));
    expect(
      screen.getByRole("dialog", { name: "Retornar preparo de qual item?" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Suco" })).toBeNull();
    expect(mock.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Bolo" }));
    fireEvent.change(screen.getByLabelText("Motivo"), {
      target: { value: "Início registrado por engano" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Preparo na cozinha" }));
    fireEvent.click(screen.getByRole("button", { name: "Retornar" }));
    await waitFor(() => expect(mock.write).toHaveBeenCalledOnce());
    expect(mock.write.mock.calls[0]).toEqual([
      "operations/preparationReturns:apply",
      expect.objectContaining({
        itemKey: "bolo",
        expectedFingerprint: "original",
      }),
    ]);
  });
  it("não mostra retorno sem autorização, em itens pendentes ou sem itens elegíveis", () => {
    mock.role = "atendente";
    const shown = render(summaryView());
    expect(screen.queryByRole("button")).toBeNull();
    expect(mock.read).not.toHaveBeenCalled();
    mock.role = "gerente";
    value.items = [{ ...value.items[0], state: "pending" }];
    shown.rerender(summaryView());
    expect(screen.queryByRole("button")).toBeNull();
    value = { ...value, canApply: false, items: [] };
    shown.rerender(summaryView());
    expect(screen.queryByRole("button")).toBeNull();
    expect(mock.write).not.toHaveBeenCalled();
  });
});

describe("DEC-CATALOGO-378 controle por item", () => {
  it.each([false, true])(
    "DEC403: áudio sem texto no retorno do preparo, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ attachmentId: "audio-item" }),
        }),
      );
      mock.write.mockImplementation(async (name) =>
        name === "operations/reasonMedia:prepareUpload"
          ? { attachmentId: "audio-item" }
          : { version: 2 },
      );
      try {
        render(view());
        fireEvent.click(
          screen.getByRole("button", { name: "Retornar preparo de Pizza" }),
        );
        fireEvent.click(
          screen.getByRole("button", { name: "Preparo na cozinha" }),
        );
        fireEvent.change(screen.getByLabelText("Arquivo do motivo"), {
          target: {
            files: [
              new File(["OggSmotivo"], "motivo.ogg", { type: "audio/ogg" }),
            ],
          },
        });
        fireEvent.click(screen.getByRole("button", { name: "Retornar" }));
        await waitFor(() =>
          expect(mock.write).toHaveBeenCalledWith(
            "operations/preparationReturns:apply",
            expect.objectContaining({
              reason: "",
              attachmentIds: ["audio-item"],
              itemKey: "pizza",
            }),
          ),
        );
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );
  it.each([false, true])(
    "DEC397: responsável diferente sem retorno automático do preparo, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      render(view());
      fireEvent.click(
        screen.getByRole("button", { name: "Retornar preparo de Pizza" }),
      );
      const kitchen = screen.getByRole("button", {
        name: "Preparo na cozinha",
      });
      const responsible = screen.getByRole("button", {
        name: "Separação dos itens",
      });
      const confirm = screen.getByRole("button", { name: "Retornar" });
      expect(kitchen.getAttribute("aria-pressed")).toBe("false");
      expect((responsible as HTMLButtonElement).disabled).toBe(false);
      fireEvent.change(screen.getByLabelText("Motivo"), {
        target: { value: "Revisar preparo" },
      });
      fireEvent.click(confirm);
      expect((confirm as HTMLButtonElement).disabled).toBe(true);
      expect(mock.write).not.toHaveBeenCalled();
      fireEvent.click(responsible);
      expect(kitchen.getAttribute("aria-pressed")).toBe("false");
      expect(responsible.getAttribute("aria-pressed")).toBe("true");
      expect(mock.write).not.toHaveBeenCalled();
      fireEvent.click(confirm);
      await waitFor(() => expect(mock.write).toHaveBeenCalledOnce());
      expect(mock.write).toHaveBeenCalledWith(
        "operations/preparationReturns:apply",
        expect.objectContaining({
          itemKey: "pizza",
          reason: "Revisar preparo",
          expectedFingerprint: "original",
          target: "atendimento",
          requiresReturn: false,
        }),
      );
      expect(mock.write.mock.calls[0][1]).not.toHaveProperty("station");
      expect(
        await screen.findByText("Problema encaminhado ao setor."),
      ).toBeTruthy();
    },
  );
  it.each([false, true])(
    "DEC397 posto obrigatório para Cozinha sem origem compatível, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      value.items[0] = {
        ...value.items[0],
        sector: "atendimento",
        targets: destinations.map((option) => ({
          ...option,
          requiresStation: option.value === "cozinha",
        })),
      };
      render(view());
      fireEvent.click(
        screen.getByRole("button", { name: "Retornar preparo de Pizza" }),
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Preparo na cozinha" }),
      );
      fireEvent.change(screen.getByLabelText("Motivo"), {
        target: { value: "Ajustar no posto responsável" },
      });
      const confirm = screen.getByRole("button", { name: "Retornar" });
      expect((confirm as HTMLButtonElement).disabled).toBe(true);
      expect(mock.write).not.toHaveBeenCalled();
      fireEvent.change(screen.getByLabelText("Posto"), {
        target: { value: "pizzas" },
      });
      fireEvent.change(screen.getByLabelText("Retornar para"), {
        target: { value: "atendimento" },
      });
      fireEvent.click(confirm);
      await waitFor(() => expect(mock.write).toHaveBeenCalledOnce());
      expect(mock.write).toHaveBeenCalledWith(
        "operations/preparationReturns:apply",
        expect.objectContaining({
          itemKey: "pizza",
          target: "cozinha",
          station: "pizzas",
          requiresReturn: true,
          expectedFingerprint: "original",
        }),
      );
    },
  );
  it.each([false, true])(
    "abrir e Manter não gravam; motivo e autorização são exigidos, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      render(view());
      fireEvent.click(
        screen.getByRole("button", { name: "Retornar preparo de Pizza" }),
      );
      expect(
        screen.getByRole("dialog", { name: "Retornar o preparo de Pizza?" }),
      ).toBeTruthy();
      expect(
        (screen.getByRole("button", { name: "Retornar" }) as HTMLButtonElement)
          .disabled,
      ).toBe(true);
      fireEvent.click(screen.getByRole("button", { name: "Manter" }));
      expect(mock.write).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole("button", { name: "Retornar preparo de Pizza" }),
      );
      fireEvent.change(screen.getByLabelText("Motivo"), {
        target: { value: "Iniciado por engano" },
      });
      expect(
        (screen.getByRole("button", { name: "Retornar" }) as HTMLButtonElement)
          .disabled,
      ).toBe(true);
      fireEvent.click(
        screen.getByRole("button", { name: "Preparo na cozinha" }),
      );
      fireEvent.click(screen.getByRole("button", { name: "Retornar" }));
      await waitFor(() => expect(mock.write).toHaveBeenCalledTimes(1));
      expect(mock.write.mock.calls[0]).toEqual([
        "operations/preparationReturns:apply",
        expect.objectContaining({
          itemKey: "pizza",
          reason: "Iniciado por engano",
          expectedFingerprint: "original",
        }),
      ]);
    },
  );
  it("duplo toque grava uma vez e só confirma após resposta", async () => {
    let resolve!: (value: unknown) => void;
    mock.write.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    render(view());
    fireEvent.click(
      screen.getByRole("button", { name: "Retornar preparo de Pizza" }),
    );
    fireEvent.change(screen.getByLabelText("Motivo"), {
      target: { value: "Conferir preparo" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Preparo na cozinha" }));
    const confirm = screen.getByRole("button", { name: "Retornar" });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(mock.write).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Pizza: aguardando preparo.")).toBeNull();
    await act(async () => resolve({ version: 2 }));
    expect(await screen.findByText("Pizza: aguardando preparo.")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("versão atualizada impede retorno com estado antigo", () => {
    const shown = render(view());
    fireEvent.click(
      screen.getByRole("button", { name: "Retornar preparo de Pizza" }),
    );
    fireEvent.change(screen.getByLabelText("Motivo"), {
      target: { value: "Revisar preparo" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Preparo na cozinha" }));
    value = { ...value, fingerprint: "changed" };
    shown.rerender(view());
    expect(
      (screen.getByRole("button", { name: "Retornar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(mock.write).not.toHaveBeenCalled();
  });
  it("retorno concluído oferece início somente do item com sua revisão atual", async () => {
    value = {
      ...value,
      items: [{ ...value.items[0], state: "pending", version: 2 }],
    };
    render(view());
    expect(
      screen.queryByRole("button", { name: /Retornar preparo/ }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Iniciar preparo de Pizza" }),
    );
    await waitFor(() => expect(mock.write).toHaveBeenCalledTimes(1));
    expect(mock.write.mock.calls[0]).toEqual([
      "catalog/preparation:advance",
      expect.objectContaining({
        itemKey: "pizza",
        expectedVersion: 2,
        action: "start",
      }),
    ]);
  });
  it("atendente sem autorização gerencial não recebe controle de retorno", () => {
    mock.role = "atendente";
    render(view());
    expect(screen.queryByRole("button")).toBeNull();
    expect(mock.read).not.toHaveBeenCalled();
    expect(mock.write).not.toHaveBeenCalled();
  });
});
