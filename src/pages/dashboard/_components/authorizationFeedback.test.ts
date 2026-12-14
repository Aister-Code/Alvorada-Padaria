// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  createAuthorizationFeedback,
  saveAuthorizationPreferences,
} from "./authorizationFeedback";
import { AuthorizationAlertSettings } from "./AuthorizationAlertSettings";
import { createElement } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
const created = vi.fn(),
  closed = vi.fn(),
  request = vi.fn(),
  vibrate = vi.fn();
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: "visible",
  });
  Object.defineProperty(navigator, "userActivation", {
    configurable: true,
    value: { hasBeenActive: false },
  });
  Object.defineProperty(navigator, "vibrate", {
    configurable: true,
    value: vibrate,
  });
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: undefined,
  });
  vi.stubGlobal(
    "Notification",
    class {
      static permission = "granted";
      static requestPermission = request;
      onclick: unknown;
      close = closed;
      constructor(title: unknown, options: unknown) {
        created(title, options);
      }
    },
  );
  vi.stubGlobal("isSecureContext", true);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});
it("aguarda interação e pede vibração sem sintetizar som; burst não repete", async () => {
  vi.stubGlobal("Notification", undefined);
  Reflect.deleteProperty(window, "Notification");
  const engine = createAuthorizationFeedback(vi.fn());
  await engine.notify("1");
  expect(vibrate).not.toHaveBeenCalled();
  engine.activate();
  await engine.notify("1");
  await engine.notify("2");
  expect(vibrate).toHaveBeenCalledExactlyOnceWith([200, 100, 200]);
  engine.dispose();
});
it("aviso nativo mantém a preferência de som do celular, sem expor nome, mesa ou pedido", async () => {
  const engine = createAuthorizationFeedback(vi.fn());
  engine.activate();
  await engine.notify("private-key");
  expect(created).toHaveBeenCalledOnce();
  const options = created.mock.calls[0][1];
  expect(options).not.toHaveProperty("silent");
  expect(options.vibrate).toEqual([200, 100, 200]);
  expect(options.body).not.toMatch(/Ana|Mesa|#000/);
  expect(vibrate).not.toHaveBeenCalled();
  engine.reconcile([]);
  expect(closed).toHaveBeenCalledOnce();
  engine.dispose();
});
it("suporte, página oculta, preferências e descarte nunca bloqueiam o sistema", async () => {
  saveAuthorizationPreferences({ vibration: false, system: false });
  const engine = createAuthorizationFeedback(vi.fn());
  engine.activate();
  await engine.notify("1");
  expect(vibrate).not.toHaveBeenCalled();
  expect(created).not.toHaveBeenCalled();
  engine.dispose();
  await engine.notify("2");
  expect(created).not.toHaveBeenCalled();
});
it("permissão é pedida só ao tocar ativar; falha conserva o aviso na tela", async () => {
  Object.defineProperty(Notification, "permission", {
    configurable: true,
    value: "default",
  });
  request.mockResolvedValue("denied");
  render(createElement(AuthorizationAlertSettings));
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Alertas de autorização" }),
  );
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Ativar aviso no celular" }),
  );
  await waitFor(() =>
    expect(screen.getByRole("status").textContent).toContain(
      "alerta na tela continua ativo",
    ),
  );
  expect(request).toHaveBeenCalledOnce();
});

it("não vibra em página oculta e não entrega um aviso após o descarte da sessão", async () => {
  saveAuthorizationPreferences({ vibration: true, system: false });
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: "hidden",
  });
  const hidden = createAuthorizationFeedback(vi.fn());
  hidden.activate();
  await hidden.notify("hidden");
  expect(vibrate).not.toHaveBeenCalled();
  hidden.dispose();
  saveAuthorizationPreferences({ vibration: true, system: true });
  let resolve!: (value: unknown) => void;
  const registration = new Promise((r) => {
    resolve = r;
  });
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistration: () => registration },
  });
  const engine = createAuthorizationFeedback(vi.fn()),
    showNotification = vi.fn();
  engine.activate();
  const flight = engine.notify("late");
  engine.dispose();
  resolve({ showNotification, getNotifications: async () => [] });
  await flight;
  expect(showNotification).not.toHaveBeenCalled();
  expect(created).not.toHaveBeenCalled();
});
