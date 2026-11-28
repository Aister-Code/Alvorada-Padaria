// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { OperatorContext } from "@/auth/sessionCredential";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { StaffActions } from "./StaffActions";
import { OperationalPageHeader } from "./OperationalPageHeader";
import { OperationalSectionNavigation } from "./OperationalSectionNavigation";
import DashboardHeader from "./DashboardHeader";

const fixture = vi.hoisted(() => ({
  channel: { share: false, attend: false, catalogUrl: "" },
  chat: undefined as
    | undefined
    | {
        available: boolean;
        unreadCount: number;
        arrivals: never[];
        orders: never[];
      },
  query: vi.fn(),
}));

vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    const name = getFunctionName(ref);
    fixture.query(name, args);
    return name === "production/stations:access"
      ? { manager: false, stations: ["separacao"] }
      : name === "chat/native:context"
        ? fixture.chat
        : fixture.channel;
  },
}));
vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }),
}));
const notices = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: notices }));

const originalShare = Object.getOwnPropertyDescriptor(navigator, "share");
const originalClipboard = Object.getOwnPropertyDescriptor(
  navigator,
  "clipboard",
);
const nativeShare = vi.fn(),
  writeText = vi.fn();
beforeEach(() => {
  fixture.channel = { share: false, attend: false, catalogUrl: "" };
  fixture.chat = { available: false, unreadCount: 0, arrivals: [], orders: [] };
  fixture.query.mockReset();
  nativeShare.mockReset().mockResolvedValue(undefined);
  writeText.mockReset().mockResolvedValue(undefined);
  notices.success.mockReset();
  notices.error.mockReset();
  Object.defineProperty(navigator, "share", {
    configurable: true,
    value: nativeShare,
  });
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
});
afterEach(() => {
  cleanup();
  if (originalShare) Object.defineProperty(navigator, "share", originalShare);
  else Reflect.deleteProperty(navigator, "share");
  if (originalClipboard)
    Object.defineProperty(navigator, "clipboard", originalClipboard);
  else Reflect.deleteProperty(navigator, "clipboard");
});

function setup(
  activeFunction?: string,
  content?: React.ReactNode,
  units = ["matriz"],
  role = "atendente",
) {
  const navigate = vi.fn();
  render(
    <OperatorContext.Provider
      value={{
        operator: {
          operatorId: "test",
          name: "Colaboradora teste",
          role,
          units,
          functionsByUnit: [
            {
              unit: "matriz",
              functions: ["atendente", "separacao"],
              shareCatalog: false,
              whatsappAttendance: false,
            },
          ],
        },
        credential: "a".repeat(64),
        ready: true,
        login: vi.fn(),
        logout: async () => {},
      }}
    >
      <OperationalNavigationContext.Provider
        value={{ page: "dashboard", navigate }}
      >
        {content ?? (
          <StaffActions unit="matriz" activeFunction={activeFunction} />
        )}
      </OperationalNavigationContext.Provider>
    </OperatorContext.Provider>,
  );
  return navigate;
}
async function openMenu(activeFunction?: string) {
  const navigate = setup(activeFunction);
  await userEvent.click(
    screen.getByRole("button", { name: "Funções disponíveis" }),
  );
  return navigate;
}

it.each([
  ["gerente", false],
  ["proprietaria", false],
  ["producao", true],
] as const)("DEC685 mostra a função Produção somente ao setor no perfil %s", async (role, sector) => {
  const navigate = setup(undefined, undefined, ["matriz"], role);
  await userEvent.click(screen.getByRole("button", { name: "Funções disponíveis" }));
  const production = screen.queryByRole("button", { name: "Produção" });
  expect(Boolean(production)).toBe(sector);
  if (production) {
    await userEvent.click(production);
    expect(navigate).toHaveBeenCalledWith("producao");
  }
});

describe("DEC-CATALOGO-312: perfil e função são contextos distintos", () => {
  it("DEC-CATALOGO-332: X fecha Funções sem mudar a função ou navegar", async () => {
    const navigate = await openMenu("separacao");
    const trigger = screen.getByRole("button", {
      name: "Funções disponíveis",
    });
    expect(screen.getByText("Colaboradora teste")).toBeTruthy();
    expect(screen.getByText("Perfil: Atendimento")).toBeTruthy();
    expect(
      screen.getByText("Função aberta: Separação e conferência"),
    ).toBeTruthy();
    const close = screen.getByRole("button", { name: "Fechar painel" });
    expect(close.closest(".sticky")?.className).toContain("top-0");
    await userEvent.click(close);
    expect(screen.queryByText("Perfil: Atendimento")).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger);
    await userEvent.click(trigger);
    expect(
      screen.getByText("Função aberta: Separação e conferência"),
    ).toBeTruthy();
  });
  it("identifica a conferência incorporada sem confundi-la com o perfil ou a página externa", async () => {
    const navigate = await openMenu("separacao");
    expect(screen.getByText("Colaboradora teste")).toBeTruthy();
    expect(screen.getByText("Perfil: Atendimento")).toBeTruthy();
    expect(
      screen.getByText("Função aberta: Separação e conferência"),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Separação e conferência" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(
      screen.queryByRole("button", { name: "Compartilhar cardápio" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Produção" })).toBeNull();
    await userEvent.click(
      screen.getByRole("button", { name: "Atendimento · PDV" }),
    );
    expect(navigate).toHaveBeenCalledWith("venda");
  });
  it("mantém a página externa quando não existe função incorporada", async () => {
    await openMenu();
    expect(screen.getByText("Função aberta: Centro de Operações")).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Separação e conferência" })
        .getAttribute("aria-current"),
    ).toBeNull();
  });
});

describe("DEC-CATALOGO-313: atalho autorizado no cabeçalho", () => {
  const url = "https://cardapio.example/alvorada";
  it.each(["", url])(
    "DEC-CATALOGO-332: X fecha Compartilhar sem copiar, compartilhar ou navegar (URL=%s)",
    async (catalogUrl) => {
      fixture.channel = { share: true, attend: false, catalogUrl };
      const navigate = setup();
      const trigger = screen.getByRole("button", {
        name: "Compartilhar cardápio",
      });
      await userEvent.click(trigger);
      const heading = screen.getByRole("heading", { name: "Cardápio online" });
      const close = screen.getByRole("button", { name: "Fechar painel" });
      expect(close.closest(".sticky")).toBe(heading.parentElement);
      await userEvent.click(close);
      expect(screen.queryByText("Cardápio online")).toBeNull();
      expect(document.activeElement).toBe(trigger);
      expect(nativeShare).not.toHaveBeenCalled();
      expect(writeText).not.toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
    },
  );
  it("DEC646 abre o cardápio local e mantém cópia e compartilhamento indisponíveis sem URL pública", async () => {
    fixture.channel.share = true;
    setup();
    const shortcut = screen.getByRole("button", {
      name: "Compartilhar cardápio",
    });
    expect(shortcut.querySelector(".lucide-book-open")).toBeTruthy();
    await userEvent.click(shortcut);
    expect(screen.getByText("Endereço público pendente")).toBeTruthy();
    for (const name of ["Compartilhar", "Copiar link"]) {
      expect(
        (screen.getByRole("button", { name }) as HTMLButtonElement).disabled,
      ).toBe(true);
    }
    expect(
      screen.getByRole("link", { name: "Abrir cardápio" }).getAttribute("href"),
    ).toBe("/cardapio");
    expect(nativeShare).not.toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();
  });
  it("não oferece compartilhamento só porque o colaborador acompanha mensagens", async () => {
    fixture.chat!.available = true;
    await openMenu();
    expect(screen.getByRole("button", { name: "Conversas" })).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Compartilhar cardápio" }),
    ).toBeNull();
  });
  it("compartilha a URL pública e fecha o menu ao concluir", async () => {
    fixture.channel = { share: true, attend: false, catalogUrl: url };
    setup();
    await userEvent.click(
      screen.getByRole("button", { name: "Compartilhar cardápio" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Compartilhar" }));
    expect(nativeShare).toHaveBeenCalledWith({
      title: "Cardápio Alvorada",
      text: "Confira nosso cardápio e faça seu pedido.",
      url,
    });
    expect(writeText).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("dialog", { name: "Opções do cardápio" }),
    ).toBeNull();
  });
  it("copia o link com ação própria e abre somente a URL pública em nova aba", async () => {
    fixture.channel = { share: true, attend: false, catalogUrl: url };
    setup();
    await userEvent.click(
      screen.getByRole("button", { name: "Compartilhar cardápio" }),
    );
    const link = screen.getByRole("link", { name: "Abrir cardápio" });
    expect(link.getAttribute("href")).toBe(url);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    await userEvent.click(screen.getByRole("button", { name: "Copiar link" }));
    expect(writeText).toHaveBeenCalledWith(url);
    expect(nativeShare).not.toHaveBeenCalled();
    expect(notices.success).toHaveBeenCalledWith("Link do cardápio copiado.");
  });
  it("oferece cópia como alternativa quando não existe compartilhamento nativo", async () => {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: undefined,
    });
    fixture.channel = { share: true, attend: false, catalogUrl: url };
    setup();
    await userEvent.click(
      screen.getByRole("button", { name: "Compartilhar cardápio" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Compartilhar" }));
    expect(writeText).toHaveBeenCalledWith(url);
  });
  it("permite cancelar o compartilhamento sem erro e mantém as opções disponíveis", async () => {
    nativeShare.mockRejectedValue(new DOMException("cancelled", "AbortError"));
    fixture.channel = { share: true, attend: false, catalogUrl: url };
    setup();
    await userEvent.click(
      screen.getByRole("button", { name: "Compartilhar cardápio" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Compartilhar" }));
    expect(notices.error).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Copiar link" })).toBeTruthy();
  });
  it("mantém a troca de funções sem duplicar as ações do cardápio", async () => {
    fixture.channel = { share: true, attend: false, catalogUrl: url };
    await openMenu("separacao");
    expect(screen.getByText("Perfil: Atendimento")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copiar link" })).toBeNull();
    expect(
      screen.getAllByRole("button", { name: "Compartilhar cardápio" }),
    ).toHaveLength(1);
  });
  it("DEC-CATALOGO-331: não repete os atalhos globais no cabeçalho operacional", () => {
    fixture.channel.share = true;
    setup(
      undefined,
      <OperationalPageHeader
        title="Separação e conferência"
        unit="matriz"
        onBack={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Separação e conferência" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Compartilhar cardápio" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Funções disponíveis" }),
    ).toBeNull();
  });
  it("informa falha de compartilhamento e preserva a alternativa de copiar", async () => {
    nativeShare.mockRejectedValue(new Error("unavailable"));
    fixture.channel = { share: true, attend: false, catalogUrl: url };
    setup();
    await userEvent.click(
      screen.getByRole("button", { name: "Compartilhar cardápio" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Compartilhar" }));
    expect(notices.error).toHaveBeenCalledWith(
      "Não foi possível compartilhar. Tente copiar o link.",
    );
    expect(screen.getByRole("button", { name: "Copiar link" })).toBeTruthy();
  });
  it("DEC432 integra Cardápio no cabeçalho reduzido e conserva a central no menu", () => {
    fixture.channel.share = true;
    setup(
      undefined,
      <DashboardHeader
        operatorName="Ruth"
        role="atendente"
        unit="matriz"
        interfaceScale="normal"
        onInterfaceScaleChange={vi.fn()}
        onLogout={vi.fn()}
        onOpenAgenda={vi.fn()}
        onOpenAttention={vi.fn()}
      />,
    );
    expect(
      screen
        .getByRole("banner")
        .contains(
          screen.getByRole("button", { name: "Compartilhar cardápio" }),
        ),
    ).toBe(true);
    expect(screen.queryByRole("button", { name: "Agenda" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Central Administrativa" }),
    ).toBeNull();
    expect(screen.getByRole("button", { name: "Opções de Ruth" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Menu" })).toBeTruthy();
  });
});

describe("DEC-CATALOGO-646: abertura do cardápio na Matriz", () => {
  it.each(["painel", "setor"] as const)(
    "oferece apenas Abrir cardápio no cabeçalho do %s a quem está sem permissão de compartilhar",
    async (surface) => {
      setup(
        undefined,
        surface === "painel" ? (
          <DashboardHeader
            operatorName="Ruth"
            role="atendente"
            unit="matriz"
            interfaceScale="normal"
            onInterfaceScaleChange={vi.fn()}
            onLogout={vi.fn()}
            onOpenAgenda={vi.fn()}
            onOpenAttention={vi.fn()}
          />
        ) : (
          <OperationalSectionNavigation unit="matriz" />
        ),
      );
      await userEvent.click(screen.getByRole("button", { name: "Cardápio" }));
      const link = screen.getByRole("link", { name: "Abrir cardápio" });
      expect(link.getAttribute("href")).toBe("/cardapio");
      expect(link.getAttribute("target")).toBe("_blank");
      expect(screen.queryByRole("button", { name: "Copiar link" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Compartilhar" })).toBeNull();
    },
  );
  it("preserva a regra vigente na Filial para uma sessão com as duas unidades", () => {
    setup(undefined, <StaffActions unit="filial" catalogOnly />, [
      "matriz",
      "filial",
    ]);
    expect(screen.queryByRole("button", { name: "Cardápio" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Compartilhar cardápio" }),
    ).toBeNull();
  });
});

describe("DEC-CATALOGO-338: funções e conversas nativas", () => {
  it("usa a permissão nativa, identifica Conversas e navega internamente sem número ativo", async () => {
    fixture.chat!.available = true;
    const navigate = await openMenu("whatsapp");
    expect(screen.getByText("Função aberta: Conversas")).toBeTruthy();
    expect(fixture.query).toHaveBeenCalledWith("chat/native:context", {
      scope: {
        audience: "operator",
        credential: "a".repeat(64),
        unit: "matriz",
      },
    });
    expect(
      screen.queryByRole("button", { name: "WhatsApp manual" }),
    ).toBeNull();
    expect(screen.queryByRole("link", { name: /WhatsApp/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Conversas" }));
    expect(navigate).toHaveBeenCalledWith("whatsapp");
    expect(screen.queryByText("Perfil: Atendimento")).toBeNull();
  });
  it("compartilhar e acompanhar o canal manual não substituem a permissão de conversa nativa", async () => {
    fixture.channel = {
      share: true,
      attend: true,
      catalogUrl: "https://cardapio.example/alvorada",
    };
    const navigate = await openMenu();
    expect(screen.queryByRole("button", { name: "Conversas" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Compartilhar cardápio" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Atendimento · PDV" }),
    ).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
  });
  it("revogação do servidor remove Conversas do menu aberto inclusive para gerente", () => {
    const navigate = vi.fn();
    const tree = () => (
      <OperatorContext.Provider
        value={{
          ready: true,
          credential: "a".repeat(64),
          operator: {
            operatorId: "manager",
            name: "Gerente",
            role: "gerente",
            units: ["matriz"],
          },
          login: vi.fn(),
          logout: async () => {},
        }}
      >
        <OperationalNavigationContext.Provider
          value={{ page: "dashboard", navigate }}
        >
          <StaffActions unit="matriz" />
        </OperationalNavigationContext.Provider>
      </OperatorContext.Provider>
    );
    fixture.chat = undefined;
    const view = render(tree());
    fireEvent.click(
      screen.getByRole("button", { name: "Funções disponíveis" }),
    );
    expect(screen.queryByRole("button", { name: "Conversas" })).toBeNull();
    fixture.chat = {
      available: true,
      unreadCount: 0,
      arrivals: [],
      orders: [],
    };
    view.rerender(tree());
    expect(screen.getByRole("button", { name: "Conversas" })).toBeTruthy();
    fixture.chat.available = false;
    view.rerender(tree());
    expect(screen.queryByRole("button", { name: "Conversas" })).toBeNull();
    expect(screen.getByRole("button", { name: "Caixa" })).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
  });
});
