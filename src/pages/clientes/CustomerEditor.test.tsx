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
import { OperatorContext } from "@/auth/sessionCredential";
import type { Id } from "@/convex/_generated/dataModel";
import type { ClientProfile } from "./clientRequests";
import CustomerEditor from "./CustomerEditor";
import { toast } from "sonner";
const transport = vi.hoisted(() => ({
  profile: undefined as ClientProfile | undefined,
  save: vi.fn(),
  sequence: 0,
}));
vi.mock("convex/react", () => ({
  useQuery: () => transport.profile,
  usePaginatedQuery: () => ({ results: [], status: "Exhausted" }),
}));
vi.mock("./clientRequests", async (load) => ({
  ...(await load<typeof import("./clientRequests")>()),
  useClientRequests: () => ({ mutation: transport.save }),
  clientRequestId: () => `isolated-${++transport.sequence}`,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  transport.profile = undefined;
  transport.sequence = 0;
});
function view(
  role = "atendente",
  onSaved = vi.fn(),
  onClose = vi.fn(),
  clientId?: Id<"clientRegistrations">,
) {
  return (
    <OperatorContext.Provider
      value={{
        credential: "a".repeat(64),
        operator: {
          operatorId: "test",
          name: "Teste",
          role,
          units: ["matriz"],
        },
        ready: true,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <CustomerEditor
        unit="matriz"
        clientId={clientId}
        onSaved={onSaved}
        onClose={onClose}
      />
    </OperatorContext.Provider>
  );
}
function fill() {
  fireEvent.change(screen.getByRole("textbox", { name: "Nome" }), {
    target: { value: "Cliente teste" },
  });
  fireEvent.change(screen.getByRole("textbox", { name: "Telefone" }), {
    target: { value: "69999990000" },
  });
}
describe("cadastro canônico do PDV", () => {
  it("aplica a máscara de telefone ao colar o código do país e envia o número nacional", async () => {
    render(view("atendente", vi.fn(), vi.fn()));
    fill();
    const phone = screen.getByRole<HTMLInputElement>("textbox", { name: "Telefone" });
    expect(phone.inputMode).toBe("tel");
    fireEvent.change(phone, { target: { value: "+55 (69) 98765-4321" } });
    expect(phone.value).toBe("(69) 98765-4321");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(transport.save).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      profile: expect.objectContaining({ phone: "(69) 98765-4321" }),
    })));
  });

  it("DEC451 erro de CPF aparece no campo e não concede exceção nem perde o preenchimento", async () => {
    const saved = vi.fn(),
      close = vi.fn();
    transport.save.mockRejectedValueOnce(new ConvexError("client_invalid_cpf"));
    render(view("atendente", saved, close));
    fill();
    fireEvent.change(screen.getByRole("textbox", { name: "CPF" }), {
      target: { value: "00000000000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(
      screen.getByRole("textbox", { name: "CPF" }).getAttribute("aria-invalid"),
    ).toBe("true");
    expect(saved).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
    expect(transport.save.mock.calls[0][1].authorizeWithoutCpf).toBeUndefined();
    expect(
      (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value,
    ).toBe("Cliente teste");
  });
  it("erro conserva preenchimento e repetição usa a mesma chave; sucesso é real", async () => {
    const saved = vi.fn(),
      close = vi.fn();
    transport.save
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ name: "Cliente teste" });
    render(view("atendente", saved, close));
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Não foi possível salvar. Tente novamente.",
    );
    expect(
      (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value,
    ).toBe("Cliente teste");
    expect(close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(saved).toHaveBeenCalledOnce());
    expect(transport.save.mock.calls[0][1].requestId).toBe(
      transport.save.mock.calls[1][1].requestId,
    );
    expect(toast.success).toHaveBeenCalledWith("Dados salvos!");
    expect(close).toHaveBeenCalledOnce();
  });
  it("Escape e ações ficam bloqueados enquanto grava; rodapé fica fora do corpo rolável", async () => {
    let resolve: (value: unknown) => void = () => undefined;
    transport.save.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      }),
    );
    const close = vi.fn();
    render(view("atendente", vi.fn(), close));
    fill();
    const save = screen.getByRole("button", {
      name: "Salvar",
    }) as HTMLButtonElement;
    expect(save.closest("form")).toBeNull();
    expect(save.getAttribute("form")).toBeTruthy();
    fireEvent.click(save);
    expect(
      (screen.getByRole("button", { name: "Salvando..." }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(close).not.toHaveBeenCalled();
    resolve({ name: "Cliente teste" });
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
  });
  it("mudança em outra aba não sobrescreve a edição; cliente escolhe rever a versão atual", async () => {
    const profile: ClientProfile = {
      _id: "client" as Id<"clientRegistrations">,
      code: 2,
      unit: "matriz",
      name: "Original",
      phone: "69999990000",
      kind: "catalog",
      complete: false,
      cpf: "",
      cpfAuthorized: false,
      cpfAuthorization: undefined,
      ruralCustomer: false,
      ruralOverride: undefined,
      version: 1,
      addresses: [],
    };
    transport.profile = profile;
    const { rerender } = render(
      view(
        "atendente",
        vi.fn(),
        vi.fn(),
        "client" as Id<"clientRegistrations">,
      ),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Nome" }), {
      target: { value: "Minha edição" },
    });
    transport.profile = { ...profile, name: "Outra aba", version: 2 };
    rerender(
      view(
        "atendente",
        vi.fn(),
        vi.fn(),
        "client" as Id<"clientRegistrations">,
      ),
    );
    expect(
      screen.getByText("Cadastro atualizado em outra aba. Revise seus dados."),
    ).toBeTruthy();
    expect(
      (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value,
    ).toBe("Minha edição");
    transport.save.mockRejectedValueOnce(new ConvexError("client_conflict"));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await screen.findByRole("alert");
    expect(transport.save.mock.calls[0][1].expectedVersion).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Usar dados atuais" }));
    expect(
      (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value,
    ).toBe("Outra aba");
  });
  it("atendente solicita autorização sem conceder exceção de CPF", async () => {
    transport.save.mockResolvedValueOnce({ name: "Cliente teste" });
    render(view());
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Opções do cadastro" }));
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Solicitar autorização ao gerente",
      }),
    );
    expect(
      screen.queryByRole("checkbox", { name: /Autorizar cadastro/ }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(transport.save).toHaveBeenCalledOnce());
    expect(transport.save.mock.calls[0][1].requestAuthorization).toBe(true);
    expect(transport.save.mock.calls[0][1].authorizeWithoutCpf).toBeUndefined();
  });
  it.each([false, true])(
    "DEC451 ajuda sob demanda preserva dados e validações, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      render(view("gerente"));
      fill();
      expect(screen.queryByText(/Cadastro incompleto/)).toBeNull();
      expect(screen.queryByRole("button", { name: "Cancelar" })).toBeNull();
      expect(screen.queryByRole("checkbox", { name: "Zona rural" })).toBeNull();
      expect(
        screen.queryByRole("checkbox", { name: "Autorizar cadastro sem CPF" }),
      ).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: "Informações sobre CPF" }),
      );
      expect(
        screen.getByRole("dialog", { name: "CPF no cadastro" }),
      ).toBeTruthy();
      fireEvent.keyDown(
        screen.getByRole("dialog", { name: "CPF no cadastro" }),
        { key: "Escape" },
      );
      await waitFor(() =>
        expect(
          screen.queryByRole("dialog", { name: "CPF no cadastro" }),
        ).toBeNull(),
      );
      expect(
        (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement)
          .value,
      ).toBe("Cliente teste");
      expect(transport.save).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole("button", { name: "Opções do cadastro" }),
      );
      fireEvent.click(
        screen.getByRole("checkbox", { name: "Autorizar cadastro sem CPF" }),
      );
      expect(
        (screen.getByRole("button", { name: "Salvar" }) as HTMLButtonElement)
          .disabled,
      ).toBe(true);
      fireEvent.change(screen.getByRole("textbox", { name: "Motivo" }), {
        target: { value: "Cliente não informou CPF" },
      });
      expect(
        (screen.getByRole("button", { name: "Salvar" }) as HTMLButtonElement)
          .disabled,
      ).toBe(false);
      document.documentElement.classList.remove("dark");
    },
  );
  it("novo endereço preserva cidade/UF/CEP sugeridos e exige sua confirmação", () => {
    render(view());
    expect(
      screen.queryByRole("button", { name: "Adicionar endereço" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Endereço/ }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar endereço" }));
    expect(
      (screen.getByRole("textbox", { name: "Cidade 1" }) as HTMLInputElement)
        .value,
    ).toBe("Alvorada do Oeste");
    expect(
      (screen.getByRole("textbox", { name: "UF 1" }) as HTMLInputElement).value,
    ).toBe("RO");
    expect(
      (screen.getByRole("textbox", { name: "CEP 1" }) as HTMLInputElement)
        .value,
    ).toBe("76.930-000");
    expect(
      screen
        .getByRole("checkbox", { name: "Cidade, UF e CEP confirmados" })
        .getAttribute("aria-checked"),
    ).toBe("false");
  });
  it("cadastro sem endereço pode ser salvo sem expandir o campo opcional", async () => {
    transport.save.mockResolvedValueOnce({ name: "Cliente teste" });
    render(view());
    fill();
    expect(
      screen
        .getByRole("button", { name: /^Endereço/ })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(transport.save).toHaveBeenCalledOnce());
    expect(transport.save.mock.calls[0][1].profile.addresses).toEqual([]);
  });
  it("altura e posição acompanham a área visível quando o teclado abre", () => {
    const original = Object.getOwnPropertyDescriptor(window, "visualViewport");
    const viewport = Object.assign(new EventTarget(), {
      height: 300,
      offsetTop: 100,
    });
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: viewport,
    });
    try {
      render(view());
      expect(screen.getByRole("dialog").style.maxHeight).toBe("280px");
      expect(screen.getByRole("dialog").style.top).toBe("110px");
      expect(
        screen.getByRole("button", { name: "Salvar" }).closest("form"),
      ).toBeNull();
    } finally {
      cleanup();
      if (original) Object.defineProperty(window, "visualViewport", original);
      else Reflect.deleteProperty(window, "visualViewport");
    }
  });
});
