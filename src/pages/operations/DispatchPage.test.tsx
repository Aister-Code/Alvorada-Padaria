// @vitest-environment jsdom
import { useEffect, type ReactNode } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  DispatchConversationScope,
  DispatchQueueOption,
  DispatchQueueValue,
} from "./DispatchPanel";
import { DispatchPage } from "./DispatchPage";

const environment = vi.hoisted(() => ({
  mobile: false,
  access: {
    ready: true,
    credential: "fixture-credential" as string | null,
    operator: {
      operatorId: "operator",
      name: "Colaborador",
      role: "delivery",
      units: ["matriz"],
    } as {
      operatorId: string;
      name: string;
      role: string;
      units: string[];
    } | null,
  },
  chat: vi.fn(),
  panel: vi.fn(),
}));
vi.mock("@/auth/sessionCredential", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/sessionCredential")>()),
  useOperatorAccess: () => environment.access,
}));
vi.mock("../dashboard/_components/StaffActions", () => ({
  StaffActions: () => <button aria-label="Compartilhar cardápio" />,
}));
vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => environment.mobile,
}));
vi.mock("../catalog/page", () => ({
  CatalogReadingSurface: ({ children }: { children: ReactNode }) => children,
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button type="button" aria-label="Fechar painel" onClick={onClose} />
  ),
}));
vi.mock("../dashboard/_components/OperationalReadingSurface", () => ({
  OperationalReadingSurface: ({ children }: { children: ReactNode }) =>
    children,
}));
vi.mock("./TerminalPanel", () => ({ TerminalWorkspaceControl: () => null }));
vi.mock("../catalog/_components/OperationalStageConversations", () => ({
  OperationalStageConversations: (props: {
    label: string;
    credential: string;
    unit: string;
    selection: unknown;
    disabled?: boolean;
  }) => (
    <button
      type="button"
      aria-label={`Conversas de ${props.label}`}
      disabled={props.disabled}
      onClick={() => environment.chat(props)}
    />
  ),
}));
const queueOptions: DispatchQueueOption[] = [
  { value: "assigned", label: "Prontos", count: 2 },
  { value: "en_route", label: "A caminho", count: 1, unread: true },
  { value: "settlement", label: "Prestar contas", count: 1 },
];
vi.mock("./DispatchPanel", () => ({
  DispatchPanel: (props: {
    credential: string;
    unit: string;
    mode?: "delivery" | "atendimento";
    queue: DispatchQueueValue;
    onQueueOptionsChange: (options: readonly DispatchQueueOption[]) => void;
    onConversationScopeChange: (scope: DispatchConversationScope) => void;
    onPhoneChange: (phone: string | undefined) => void;
    showQueuePicker: boolean;
  }) => {
    const { mode, onQueueOptionsChange, onConversationScopeChange } = props;
    useEffect(() => {
      onQueueOptionsChange(queueOptions);
      onConversationScopeChange({
        mode: mode ?? "delivery",
        financialMode: "delivery",
      });
    }, [mode, onQueueOptionsChange, onConversationScopeChange]);
    environment.panel(props);
    return <p>Fila aberta: {props.queue}</p>;
  },
}));
beforeEach(() => {
  vi.clearAllMocks();
  environment.mobile = false;
  environment.access = {
    ready: true,
    credential: "fixture-credential",
    operator: {
      operatorId: "operator",
      name: "Colaborador",
      role: "delivery",
      units: ["matriz"],
    },
  };
});
afterEach(cleanup);

describe("DEC344 — cabeçalho de Entregas com conversa única e Filas", () => {
  it("DEC373: mantém um único rodapé e navega pelas filas já autorizadas", async () => {
    render(<DispatchPage onBack={vi.fn()} />);
    await screen.findByRole("button", { name: "Ir para A caminho" });
    expect(
      screen.getAllByRole("navigation", { name: "Navegar entre etapas" }),
    ).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Ir para A caminho" }));
    expect(screen.getByText("Fila aberta: en_route")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Ir para Prontos" }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Ir para Prestar contas" }),
    );
    expect(screen.getByText("Fila aberta: settlement")).toBeTruthy();
    expect(environment.panel).toHaveBeenLastCalledWith(
      expect.objectContaining({
        queue: "settlement",
        showQueuePicker: false,
        showStageFooter: false,
        credential: "fixture-credential",
        unit: "matriz",
      }),
    );
  });
  it.each([false, true])(
    "conserva escopo da etapa, sinalização e navegação sem chat global, noite=%s",
    async (night) => {
      const back = vi.fn();
      render(
        <div className={night ? "dark" : undefined}>
          <DispatchPage onBack={back} />
        </div>,
      );
      const heading = screen.getByRole("heading", { name: "Entregas" });
      const header = within(heading.closest("header")!);
      const chat = header.getByRole("button", { name: "Conversas de Prontos" });
      const picker = header.getByRole("button", {
        name: "Escolher fila de Entregas",
      });
      expect(
        header.queryByRole("button", { name: "Abrir conversas" }),
      ).toBeNull();
      expect(
        header.getAllByRole("button", { name: /Conversas de/ }),
      ).toHaveLength(1);
      expect(
        chat.compareDocumentPosition(picker) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(picker.parentElement?.lastElementChild).toBe(picker);
      expect(picker.querySelector('[data-queue-unread="true"]')).toBeTruthy();
      expect(
        heading
          .closest("header")!
          .querySelector("[data-operational-queue-label]")?.textContent,
      ).toBe("Prontos · 2");
      expect(
        header.queryByRole("group", { name: "Formato dos pedidos" }),
      ).toBeNull();
      expect(
        heading
          .closest("header")
          ?.hasAttribute("data-operational-integrated-header"),
      ).toBe(true);
      const shortcuts = heading
        .closest("header")!
        .querySelector("[data-operational-header-shortcuts]")!;
      expect(
        within(shortcuts as HTMLElement).getByRole("button", {
          name: "Compartilhar cardápio",
        }),
      ).toBeTruthy();
      expect(
        within(shortcuts as HTMLElement).getByRole("button", {
          name: "Pesquisar nome ou pedido",
        }),
      ).toBeTruthy();
      fireEvent.click(header.getByRole("button", { name: "Menu" }));
      expect(
        screen.getByRole("group", { name: "Formato dos pedidos" }),
      ).toBeTruthy();
      fireEvent.click(header.getByRole("button", { name: "Menu" }));
      fireEvent.click(chat);
      expect(environment.chat).toHaveBeenCalledWith(
        expect.objectContaining({
          credential: "fixture-credential",
          unit: "matriz",
          selection: {
            kind: "dispatch",
            view: "assigned",
            mode: "delivery",
            filters: undefined,
          },
        }),
      );
      expect(screen.getByText("Fila aberta: assigned")).toBeTruthy();
      fireEvent.click(picker);
      const dialog = screen.getByRole("dialog", { name: "Etapas de Entregas" });
      fireEvent.click(
        within(dialog).getByRole("button", { name: "A caminho" }),
      );
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(screen.getByText("Fila aberta: en_route")).toBeTruthy();
      expect(
        header.getByRole("button", { name: "Conversas de A caminho" }),
      ).toBeTruthy();
      expect(
        header.queryByRole("button", { name: "Abrir conversas" }),
      ).toBeNull();
      fireEvent.click(
        header.getByRole("button", { name: "Voltar ao Centro de Operações" }),
      );
      expect(back).toHaveBeenCalledOnce();
      const props = environment.panel.mock.calls.at(-1)![0];
      expect(props.showQueuePicker).toBe(false);
      expect(typeof props.onPhoneChange).toBe("function");
    },
  );
  it("não monta filas/conversas sem sessão autorizada", () => {
    environment.access.credential = null;
    environment.access.operator = null;
    render(<DispatchPage onBack={vi.fn()} />);
    expect(screen.getByRole("alert").textContent).toContain(
      "Acesso não autorizado",
    );
    expect(
      screen.queryByRole("button", { name: "Escolher fila de Delivery" }),
    ).toBeNull();
    expect(environment.panel).not.toHaveBeenCalled();
    expect(environment.chat).not.toHaveBeenCalled();
  });
});
