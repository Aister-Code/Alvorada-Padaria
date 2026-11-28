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
import type { ReactNode } from "react";
import type { Id } from "@/convex/_generated/dataModel";
import type { CatalogCustomerSnapshot } from "@/convex/catalog/customerContextContracts";
import type { CustomerContextController } from "@/pages/catalog/_components/useCustomerContext";
import { checkoutAddressBookStorageKey } from "@/pages/catalog/_components/checkoutAddressBook";
import { CustomerChatEntry } from "./CustomerChatEntry";

const mocks = vi.hoisted(() => ({ openChat: vi.fn() }));
vi.mock("./NativeChatProvider", () => ({ useNativeChat: () => mocks }));
vi.mock("@/pages/dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    open,
    title,
    children,
    footer,
    onClose,
    busy,
  }: {
    open: boolean;
    title: string;
    children: ReactNode;
    footer?: ReactNode;
    onClose: () => void;
    busy?: boolean;
  }) =>
    open ? (
      <section role="dialog" aria-label={title}>
        <button disabled={busy} onClick={onClose}>
          Fechar
        </button>
        {children}
        {footer}
      </section>
    ) : null,
}));

const address = {
  id: "rural-1",
  logradouro: "Linha 12",
  numero: "50",
  bairro: "Zona rural",
  complemento: "Casa",
  referencia: "Ponte",
};
const snapshot: CatalogCustomerSnapshot = {
  contextId: "context-338" as Id<"catalogCustomerContexts">,
  unit: "matriz",
  version: 2,
  contact: { name: "Ana", phone: "69999270000" },
  addresses: [address],
  selectedAddressId: address.id,
  ruralCustomer: true,
};
function controller(
  overrides: Partial<CustomerContextController> = {},
): CustomerContextController {
  return {
    busy: false,
    hasContext: false,
    access: null,
    load: vi.fn().mockResolvedValue(null),
    save: vi.fn().mockResolvedValue(snapshot),
    exit: vi.fn(),
    ...overrides,
  };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
beforeEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("CustomerChatEntry", () => {
  it("hydrates existing credentials once even before Ajuda is requested, without opening or sending", async () => {
    const current = controller({
      hasContext: true,
      load: vi.fn().mockResolvedValue(snapshot),
    });
    const handled = vi.fn();
    const view = render(
      <CustomerChatEntry
        controller={current}
        openRequested={false}
        onRequestHandled={handled}
      />,
    );
    await waitFor(() => expect(current.load).toHaveBeenCalledTimes(1));
    view.rerender(
      <CustomerChatEntry
        controller={{ ...current }}
        openRequested={false}
        onRequestHandled={handled}
      />,
    );
    expect(current.load).toHaveBeenCalledTimes(1);
    expect(mocks.openChat).not.toHaveBeenCalled();
    expect(current.save).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens an authenticated context directly without rewriting its saved profile", async () => {
    const current = controller({
      hasContext: true,
      access: { credential: "known-context", snapshot },
    });
    const handled = vi.fn();
    render(
      <CustomerChatEntry
        controller={current}
        openRequested
        onRequestHandled={handled}
      />,
    );
    await waitFor(() =>
      expect(mocks.openChat).toHaveBeenCalledWith(
        { audience: "customer", credential: "known-context" },
        { kind: "help" },
      ),
    );
    expect(handled).toHaveBeenCalledTimes(1);
    expect(current.load).not.toHaveBeenCalled();
    expect(current.save).not.toHaveBeenCalled();
  });

  it("preserves validated legacy addresses and rural condition, opening only after the credential is published", async () => {
    window.localStorage.setItem(
      "alvorada_catalog_visitor_contact",
      JSON.stringify(snapshot.contact),
    );
    window.localStorage.setItem(
      checkoutAddressBookStorageKey,
      JSON.stringify({
        version: 1,
        addresses: [address],
        selectedAddressId: address.id,
        ruralCustomer: true,
      }),
    );
    const current = controller();
    const handled = vi.fn();
    const view = render(
      <CustomerChatEntry
        controller={current}
        openRequested
        onRequestHandled={handled}
      />,
    );
    expect(screen.getByLabelText("Nome")).toHaveProperty("value", "Ana");
    expect(screen.getByLabelText("Celular (DDD)")).toHaveProperty(
      "value",
      "69999270000",
    );
    fireEvent.click(screen.getByRole("button", { name: "Abrir conversa" }));
    await waitFor(() =>
      expect(current.save).toHaveBeenCalledWith(
        {
          contact: snapshot.contact,
          addresses: [address],
          selectedAddressId: address.id,
        },
        true,
      ),
    );
    await screen.findByRole("status");
    expect(mocks.openChat).not.toHaveBeenCalled();
    view.rerender(
      <CustomerChatEntry
        controller={{
          ...current,
          hasContext: true,
          access: { credential: "new-context", snapshot },
        }}
        openRequested={false}
        onRequestHandled={handled}
      />,
    );
    await waitFor(() =>
      expect(mocks.openChat).toHaveBeenCalledWith(
        { audience: "customer", credential: "new-context" },
        { kind: "help" },
      ),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      JSON.parse(window.localStorage.getItem(checkoutAddressBookStorageKey)!),
    ).toMatchObject({ addresses: [address], selectedAddressId: address.id });
  });

  it("does not overwrite an unavailable existing profile and permits an explicit retry", async () => {
    const current = controller({
      hasContext: true,
      load: vi.fn().mockRejectedValue(new Error("offline")),
    });
    render(
      <CustomerChatEntry
        controller={current}
        openRequested
        onRequestHandled={vi.fn()}
      />,
    );
    await screen.findByRole("alert");
    expect(screen.queryByLabelText("Nome")).toBeNull();
    expect(current.save).not.toHaveBeenCalled();
    const initialCalls = vi.mocked(current.load).mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() =>
      expect(current.load).toHaveBeenCalledTimes(initialCalls + 1),
    );
    expect(mocks.openChat).not.toHaveBeenCalled();
  });

  it("keeps an empty first contact disabled and does not send when identification is cancelled", () => {
    const current = controller();
    render(
      <CustomerChatEntry
        controller={current}
        openRequested
        onRequestHandled={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Abrir conversa" }),
    ).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mocks.openChat).not.toHaveBeenCalled();
    expect(current.save).not.toHaveBeenCalled();
  });

  it("does not reopen a conversation after cancellation or unmount of a delayed recovery", async () => {
    const pending = deferred<CatalogCustomerSnapshot | null>();
    const current = controller({
      hasContext: true,
      load: vi.fn().mockReturnValue(pending.promise),
    });
    const view = render(
      <CustomerChatEntry
        controller={current}
        openRequested
        onRequestHandled={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    view.unmount();
    await act(async () => {
      pending.resolve(snapshot);
      await pending.promise;
    });
    expect(mocks.openChat).not.toHaveBeenCalled();
    expect(current.save).not.toHaveBeenCalled();
  });

  it("retries credential hydration on reconnect without opening a chat or publishing any message", async () => {
    const current = controller({
      hasContext: true,
      load: vi.fn().mockRejectedValue(new Error("offline")),
    });
    render(
      <CustomerChatEntry
        controller={current}
        openRequested={false}
        onRequestHandled={vi.fn()}
      />,
    );
    await waitFor(() => expect(current.load).toHaveBeenCalledTimes(1));
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent(window, new Event("online"));
    await waitFor(() => expect(current.load).toHaveBeenCalledTimes(2));
    expect(mocks.openChat).not.toHaveBeenCalled();
  });
});
