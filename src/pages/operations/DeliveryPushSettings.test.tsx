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
import { OperatorContext } from "@/auth/sessionCredential";
import { DeliveryPushSettings } from "./DeliveryPushSettings";
const transport = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
  permission: vi.fn(),
  create: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
}));
vi.mock("./deliveryPushBrowser", () => ({
  pushDeviceId: () => "a".repeat(64),
  pushVibrationStorageKey: "vibration",
  savedPushVibration: () => true,
  supportsOperationalPush: () => window.isSecureContext,
  createOperationalSubscription: (...args: unknown[]) =>
    transport.create(...args),
}));
const status = {
  enabled: false,
  configured: false,
  origin: window.location.origin,
  publicKey: "public",
  subscribed: false,
  vibration: true,
};
function view(role = "delivery") {
  return (
    <OperatorContext.Provider
      value={{
        credential: "b".repeat(64),
        ready: true,
        operator: {
          operatorId: "test",
          name: "Fictício",
          role,
          units: ["matriz"],
        },
        login: () => {},
        logout: async () => {},
      }}
    >
      <DeliveryPushSettings />
    </OperatorContext.Provider>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  vi.stubGlobal("isSecureContext", true);
  vi.stubGlobal("Notification", {
    permission: "default",
    requestPermission: transport.permission,
  });
  transport.permission.mockResolvedValue("granted");
  transport.read.mockReturnValue({ ...status });
  transport.write.mockResolvedValue({ subscribed: true });
  transport.create.mockResolvedValue({
    endpoint: "https://fcm.googleapis.com/example",
    p256dh: "key",
    auth: "auth",
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("dark");
});
describe("DEC390: opção por aparelho dia/noite", () => {
  it.each([false, true])(
    "espera externa explícita, vibração ligada e nenhuma inscrição automática, noite=%s",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      render(view());
      expect(transport.read).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole("button", { name: "Notificações de entrega" }),
      );
      expect(screen.getByText(/Comunicação externa em espera/)).toBeTruthy();
      expect(
        screen
          .getByRole("button", { name: "Ativar notificações neste aparelho" })
          .hasAttribute("disabled"),
      ).toBe(true);
      expect(
        screen
          .getByRole("switch", { name: "Solicitar vibração" })
          .getAttribute("aria-checked"),
      ).toBe("true");
      expect(transport.permission).not.toHaveBeenCalled();
      expect(transport.create).not.toHaveBeenCalled();
    },
  );
  it("HTTP informa requisito; Atendente e Produção não ganham opção de push", () => {
    vi.stubGlobal("isSecureContext", false);
    const mounted = render(view());
    fireEvent.click(
      screen.getByRole("button", { name: "Notificações de entrega" }),
    );
    expect(
      screen.getByText(/Disponível após habilitar um endereço HTTPS/),
    ).toBeTruthy();
    mounted.rerender(view("atendente"));
    expect(screen.queryByRole("button")).toBeNull();
    mounted.rerender(view("producao"));
    expect(screen.queryByRole("button")).toBeNull();
  });
  it("pede permissão apenas por clique e registra sem alterar recebimento ou saída", async () => {
    transport.read.mockReturnValue({
      ...status,
      enabled: true,
      configured: true,
    });
    render(view());
    fireEvent.click(
      screen.getByRole("button", { name: "Notificações de entrega" }),
    );
    expect(transport.permission).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Ativar notificações neste aparelho",
      }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0]).toEqual([
      "notifications/deliveryPush:subscribe",
      expect.objectContaining({
        unit: "matriz",
        credential: "b".repeat(64),
        vibration: true,
      }),
    ]);
    expect(transport.write.mock.calls[0][1]).not.toHaveProperty("action");
  });
  it("permissão negada preserva estado e mostra orientação", async () => {
    transport.read.mockReturnValue({
      ...status,
      enabled: true,
      configured: true,
    });
    transport.create.mockRejectedValue(new Error("push_permission_denied"));
    render(view());
    fireEvent.click(
      screen.getByRole("button", { name: "Notificações de entrega" }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Ativar notificações neste aparelho",
      }),
    );
    expect(await screen.findByText(/Permissão não concedida/)).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("gerente pode ativar e desativar só o próprio aparelho e respeita vibração salva", async () => {
    vi.stubGlobal("Notification", {
      permission: "granted",
      requestPermission: transport.permission,
    });
    transport.read.mockReturnValue({
      ...status,
      enabled: true,
      configured: true,
      subscribed: true,
      vibration: false,
    });
    render(view("gerente"));
    fireEvent.click(
      screen.getByRole("button", { name: "Notificações de entrega" }),
    );
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe(
      "false",
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Desativar neste aparelho" }),
    );
    await waitFor(() =>
      expect(transport.write).toHaveBeenCalledWith(
        "notifications/deliveryPush:unsubscribe",
        expect.objectContaining({ deviceId: "a".repeat(64) }),
      ),
    );
    expect(transport.permission).not.toHaveBeenCalled();
  });
});
