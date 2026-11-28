// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import {
  getFunctionName,
  makeFunctionReference,
  type FunctionArgs,
} from "convex/server";
import { api } from "@/convex/_generated/api";
import schema from "@/convex/schema";
import { initialMerchandising } from "@/convex/catalog/merchandisingUtils";
import { initialHighlights } from "@/convex/catalog/highlightsUtils";
import { initialDeliveryRates } from "@/convex/catalog/deliveryContracts";
import type { DeliveryProjection } from "@/convex/catalog/deliveryContracts";
import { customerContextCredentialStorageKey } from "./_components/customerContextCredential";
import { checkoutAddressBookStorageKey } from "./_components/checkoutAddressBook";
import { checkoutSubmissionStorageKey } from "./_components/checkoutSubmission";
import CatalogPage from "./page";
import { toast } from "sonner";
vi.mock("../chat/NativeChatProvider", () => ({
  useNativeChat: () => ({ activeScope: null, openChat: vi.fn() }),
}));
vi.mock("../chat/NativeChatAlerts", () => ({ NativeChatAlerts: () => null }));
vi.mock("../chat/CustomerChatEntry", () => ({ CustomerChatEntry: () => null }));

const network = vi.hoisted(() => ({ query: vi.fn(), mutation: vi.fn() }));
const helpTheme = vi.hoisted(() => ({ resolvedTheme: "light" }));
const deliveryState = vi.hoisted(() => ({
  preview: undefined as DeliveryProjection | null | undefined,
}));
vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    query = network.query;
    mutation = network.mutation;
  },
}));
const fixture = vi.hoisted(() => ({
  _id: "test-misto",
  documentKey: "CATALOG-ALVORADA:PRODUCT:LAN-001",
  name: "Misto Quente",
  description: "Pão, presunto e queijo.",
  price: 9,
}));
vi.mock("convex/react", async () => {
  const { useState, useEffect } = await import("react");
  return {
    useMutation: () => vi.fn(),
    useQuery: (
      query: Parameters<typeof getFunctionName>[0],
      args: unknown = "skip",
    ) => {
      const name = getFunctionName(query);
      const privateRead =
        name.startsWith("catalog/tracking:") ||
        name === "catalog/requests:read";
      const key = JSON.stringify([name, args]);
      const [result, setResult] = useState<{
        key: string;
        value: unknown;
      } | null>(null);
      useEffect(() => {
        const savedArgs = JSON.parse(key)[1];
        if (!privateRead || savedArgs === "skip") return;
        let active = true;
        void network.query(makeFunctionReference(name), savedArgs).then(
          (value: unknown) => {
            if (active) setResult({ key, value });
          },
          (error: unknown) => {
            if (active) setResult({ key, value: error });
          },
        );
        return () => {
          active = false;
        };
      }, [key, name, privateRead]);
      if (result?.key === key && result.value instanceof Error)
        throw result.value;
      if (privateRead)
        return args === "skip" || result?.key !== key
          ? undefined
          : result.value;
      switch (name) {
        case "catalog/delivery:getRates":
          return initialDeliveryRates;
        case "catalog/delivery:preview":
          return deliveryState.preview;
        case "catalog/list:listProducts":
          return [fixture];
        case "catalog/categories:list":
          return [];
        case "catalog/attendance:getMerchandising":
          return initialMerchandising;
        case "catalog/highlights:get":
          return {
            ...initialHighlights,
            categories: [],
            day: [{ productId: fixture._id, tag: null }],
            night: [{ productId: fixture._id, tag: null }],
          };
        default:
          return undefined;
      }
    },
  };
});
vi.mock("next-themes", () => ({
  useTheme: () => ({
    resolvedTheme: helpTheme.resolvedTheme,
    setTheme: vi.fn(),
  }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
const modules = {
  "./_generated/api.js": () => import("@/convex/_generated/api.js"),
  "./_generated/server.js": () => import("@/convex/_generated/server.js"),
  "./catalog/customerContexts.ts": () =>
    import("@/convex/catalog/customerContexts"),
  "./catalog/delivery.ts": () => import("@/convex/catalog/delivery"),
  "./catalog/bag.ts": () => import("@/convex/catalog/bag"),
  "./catalog/requests.ts": () => import("@/convex/catalog/requests"),
  "./catalog/tracking.ts": () => import("@/convex/catalog/tracking"),
};
const createBackend = () => convexTest(schema, modules);
let backend: ReturnType<typeof createBackend>;
const contactKey = "alvorada_catalog_visitor_contact";
const contact = { name: "Cliente Inicial", phone: "69999990000" };
type PublicReference = Parameters<typeof getFunctionName>[0];
async function mutation(reference: PublicReference, args: unknown) {
  switch (getFunctionName(reference)) {
    case "catalog/requests:submit":
      return backend.mutation(
        api.catalog.requests.submit,
        args as FunctionArgs<typeof api.catalog.requests.submit>,
      );
    case "catalog/bag:quote":
      return backend.mutation(
        api.catalog.bag.quote,
        args as FunctionArgs<typeof api.catalog.bag.quote>,
      );
    case "catalog/delivery:quote":
      return backend.mutation(
        api.catalog.delivery.quote,
        args as FunctionArgs<typeof api.catalog.delivery.quote>,
      );
    case "catalog/customerContexts:open":
      return backend.mutation(
        api.catalog.customerContexts.open,
        args as FunctionArgs<typeof api.catalog.customerContexts.open>,
      );
    case "catalog/customerContexts:save":
      return backend.mutation(
        api.catalog.customerContexts.save,
        args as FunctionArgs<typeof api.catalog.customerContexts.save>,
      );
    case "catalog/customerContexts:revoke":
      return backend.mutation(
        api.catalog.customerContexts.revoke,
        args as FunctionArgs<typeof api.catalog.customerContexts.revoke>,
      );
    default:
      throw new Error("Unexpected private mutation");
  }
}

beforeEach(async () => {
  helpTheme.resolvedTheme = "light";
  backend = createBackend();
  await backend.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    await ctx.db.insert("products", {
      categoryId,
      name: fixture.name,
      documentKey: fixture.documentKey,
      description: fixture.description,
      price: 9,
      basePrice: 9,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
  });
  deliveryState.preview = undefined;
  vi.clearAllMocks();
  network.query.mockImplementation(
    (reference: PublicReference, args: { credential: string }) => {
      switch (getFunctionName(reference)) {
        case "catalog/tracking:customerHistory":
          return backend.query(
            api.catalog.tracking.customerHistory,
            args as FunctionArgs<typeof api.catalog.tracking.customerHistory>,
          );
        case "catalog/tracking:customerEvents":
          return backend.query(
            api.catalog.tracking.customerEvents,
            args as FunctionArgs<typeof api.catalog.tracking.customerEvents>,
          );
        case "catalog/tracking:customerProgress":
          return backend.query(
            api.catalog.tracking.customerProgress,
            args as FunctionArgs<typeof api.catalog.tracking.customerProgress>,
          );
        case "catalog/tracking:customerAdjustment":
          return backend.query(
            api.catalog.tracking.customerAdjustment,
            args as FunctionArgs<
              typeof api.catalog.tracking.customerAdjustment
            >,
          );
        case "catalog/requests:recover":
          return backend.query(
            api.catalog.requests.recover,
            args as FunctionArgs<typeof api.catalog.requests.recover>,
          );
        case "catalog/requests:read":
          return backend.query(
            api.catalog.requests.read,
            args as FunctionArgs<typeof api.catalog.requests.read>,
          );
        case "catalog/customerContexts:read":
          return backend.query(api.catalog.customerContexts.read, args);
        default:
          throw new Error(
            "Unexpected private query " + getFunctionName(reference),
          );
      }
    },
  );
  network.mutation.mockImplementation(mutation);
  window.localStorage.clear();
  window.localStorage.setItem(contactKey, JSON.stringify(contact));
  window.history.replaceState(null, "", "/cardapio");
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: true,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  HTMLElement.prototype.scrollIntoView = vi.fn();
  HTMLElement.prototype.scrollTo = vi.fn();
  window.scrollTo = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
async function clickCheckoutWhenReady(name: string | RegExp) {
  const button = await screen.findByRole<HTMLButtonElement>("button", { name }, { timeout: 8000 });
  await waitFor(() => expect(button.disabled).toBe(false), { timeout: 8000 });
  await act(async () => fireEvent.click(button));
}

async function idle() {
  await waitFor(() =>
    expect(document.querySelector('[aria-busy="true"]')).toBeNull(),
  );
}
async function checkout() {
  const view = render(<CatalogPage />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Incluir Misto Quente" }),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: /Ver sacola: 01 item/ }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Fechar pedido" }));
  await screen.findByRole("dialog", { name: "Seus dados" });
  await idle();
  return view;
}
function address(logradouro = "Rua Um") {
  fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
  for (const [label, value] of [
    ["Endereço", logradouro],
    ["Número", "10"],
    ["Bairro ou localidade", "Centro"],
  ])
    fireEvent.change(screen.getByRole("textbox", { name: label }), {
      target: { value },
    });
}
async function saveAddress() {
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  await idle();
}
function credential() {
  return JSON.parse(
    window.localStorage.getItem(customerContextCredentialStorageKey)!,
  ).credential as string;
}

describe("DEC-CATALOGO-241: cotação real no fechamento", () => {
  async function payment() {
    const view = await checkout();
    address();
    await saveAddress();
    await idle();
    await screen.findByRole("button", { name: "Cadastrar outro endereço" });
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: "Ir para pagamento",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
      }),
    );
    await screen.findByRole(
      "heading",
      { name: "Pagamento" },
      { timeout: 8000 },
    );
    await idle();
    fireEvent.click(screen.getByRole("checkbox", { name: "Crédito" }));
    return view;
  }
  async function updateRates() {
    await backend.run(async (ctx) => {
      const existing = await ctx.db.query("catalogDeliverySettings").collect();
      if (existing[0])
        await ctx.db.patch(existing[0]._id, {
          version: existing[0].version + 1,
          urbanCents: 400,
          ruralCents: 600,
          updatedAt: Date.now(),
        });
      else
        await ctx.db.insert("catalogDeliverySettings", {
          unit: "matriz",
          version: 2,
          urbanCents: 400,
          ruralCents: 600,
          updatedAt: Date.now(),
        });
    });
  }
  it("mudança antes da confirmação exige conferir novo total e continuar outra vez", async () => {
    await payment();
    await updateRates();
    fireEvent.click(
      screen.getByRole("button", {
        name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
      }),
    );
    await waitFor(() =>
      expect(toast.info).toHaveBeenCalledWith(
        "Entrega atualizada. Confira o total e continue.",
      ),
    );
    expect(screen.getByRole("heading", { name: "Pagamento" })).toBeTruthy();
    expect(
      screen.getByText("Total", { selector: "dt" }).nextElementSibling
        ?.textContent,
    ).toMatch(/13,00/);
    fireEvent.click(
      screen.getByRole("button", {
        name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
      }),
    );
    await screen.findByRole("button", { name: "Enviar pedido" });
    expect(
      screen.getByText("Entrega", { selector: "dt" }).nextElementSibling
        ?.textContent,
    ).toMatch(/4,00/);
    expect(
      (
        screen.getByRole("button", {
          name: "Enviar pedido",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
    const quotes = await backend.run((ctx) =>
      ctx.db.query("catalogDeliveryQuotes").collect(),
    );
    expect(quotes.filter((q) => q.confirmedAt !== undefined)).toHaveLength(1);
  });
  it("resposta perdida mantém pagamento e repete confirmação sem duplicação", async () => {
    await payment();
    let lost = false;
    network.mutation.mockImplementation(async (ref, args) => {
      const result = await mutation(ref, args);
      if (
        getFunctionName(ref) === "catalog/delivery:quote" &&
        args.confirm &&
        !lost
      ) {
        lost = true;
        throw new Error("response lost");
      }
      return result;
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
      }),
    );
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Não foi possível salvar. Tente novamente.",
      ),
    );
    await idle();
    expect(screen.getByRole("heading", { name: "Pagamento" })).toBeTruthy();
    const first = network.mutation.mock.calls.at(-1)![1].requestId;
    fireEvent.click(
      screen.getByRole("button", {
        name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
      }),
    );
    await screen.findByRole("button", { name: "Enviar pedido" });
    expect(network.mutation.mock.calls.at(-1)![1].requestId).toBe(first);
    const quotes = await backend.run((ctx) =>
      ctx.db.query("catalogDeliveryQuotes").collect(),
    );
    expect(quotes).toHaveLength(2);
    expect(quotes.filter((q) => q.confirmedAt !== undefined)).toHaveLength(1);
  });
  it("DEC-CATALOGO-242: preço alterado exige rever itens e total antes de seguir", async () => {
    await payment();
    await backend.run(async (ctx) => {
      const product = (await ctx.db.query("products").collect())[0];
      await ctx.db.patch(product._id, {
        basePrice: 10,
        description: "Pão, presunto e queijo atualizado.",
        version: "2",
      });
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
      }),
    );
    await waitFor(() =>
      expect(toast.info).toHaveBeenCalledWith(
        "Sacola atualizada. Confira os itens e o total e continue.",
      ),
    );
    await idle();
    expect(screen.getByRole("heading", { name: "Pagamento" })).toBeTruthy();
    expect(
      screen.getByText("Total", { selector: "dt" }).nextElementSibling
        ?.textContent,
    ).toMatch(/13,00/);
    expect(screen.getByText("Pão, presunto e queijo atualizado.")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
      }),
    );
    await screen.findByRole("button", { name: "Enviar pedido" });
    expect(screen.getByText("Total").nextElementSibling?.textContent).toMatch(
      /13,00/,
    );
    const quotes = await backend.run((ctx) =>
      ctx.db.query("catalogBagQuotes").collect(),
    );
    expect(quotes[0].items[0].unitCents).toBe(900);
    expect(quotes.at(-1)?.items[0].unitCents).toBe(1000);
    expect(
      (
        screen.getByRole("button", {
          name: "Enviar pedido",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });
  it("DEC-CATALOGO-242: resposta perdida da sacola usa o mesmo recibo sem duplicar", async () => {
    await payment();
    let lost = false;
    network.mutation.mockImplementation(async (ref, args) => {
      const result = await mutation(ref, args);
      if (
        getFunctionName(ref) === "catalog/bag:quote" &&
        args.confirm &&
        !lost
      ) {
        lost = true;
        throw new Error("response lost");
      }
      return result;
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
      }),
    );
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Não foi possível salvar. Tente novamente.",
      ),
    );
    await idle();
    const first = network.mutation.mock.calls.at(-1)![1].requestId;
    fireEvent.click(
      screen.getByRole("button", {
        name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
      }),
    );
    await screen.findByRole("button", { name: "Enviar pedido" });
    const calls = network.mutation.mock.calls.filter(
      (call) =>
        getFunctionName(call[0]) === "catalog/bag:quote" && call[1].confirm,
    );
    expect(calls.at(-1)![1].requestId).toBe(first);
    expect(
      await backend.run((ctx) => ctx.db.query("catalogBagQuotes").collect()),
    ).toHaveLength(2);
  });
  it("falha ao cotar mantém endereço sacola e etapa dos dados", async () => {
    await checkout();
    address();
    await saveAddress();
    network.mutation.mockImplementation(async (ref, args) => {
      if (getFunctionName(ref) === "catalog/delivery:quote")
        throw new Error("offline");
      return mutation(ref, args);
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
      }),
    );
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Não foi possível salvar. Tente novamente.",
      ),
    );
    expect(screen.queryByRole("heading", { name: "Pagamento" })).toBeNull();
    expect(
      screen
        .getByRole("checkbox", { name: "Rua Um, 10, Centro" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    expect(
      await backend.run((ctx) => ctx.db.query("pedidos").collect()),
    ).toEqual([]);
  });
  it("alteração durante revisão sinaliza nova entrega e conserva cotação anterior", async () => {
    const view = await payment();
    fireEvent.click(
      screen.getByRole("button", {
        name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
      }),
    );
    await screen.findByRole("button", { name: "Enviar pedido" });
    const old = await backend.run((ctx) =>
      ctx.db.query("catalogDeliveryQuotes").collect(),
    );
    await updateRates();
    const saved = await backend.query(api.catalog.customerContexts.read, {
      credential: credential(),
    });
    deliveryState.preview = await backend.query(api.catalog.delivery.preview, {
      credential: credential(),
      fulfillment: "delivery",
      addressId: saved!.selectedAddressId,
    });
    view.rerender(<CatalogPage />);
    expect(screen.getByRole("alert").textContent).toContain(
      "Entrega atualizada. Confira o total e continue.",
    );
    expect(screen.getByText("Total").nextElementSibling?.textContent).toMatch(
      /13,00/,
    );
    expect(
      await backend.run((ctx) =>
        ctx.db.query("catalogDeliveryQuotes").collect(),
      ),
    ).toEqual(old);
    fireEvent.click(screen.getByRole("button", { name: "Editar pagamento" }));
    await waitFor(
      () => {
        expect(
          (
            screen.getByRole("button", {
              name: "Revisar pedido",
            }) as HTMLButtonElement
          ).disabled,
        ).toBe(false);
      },
      { timeout: 8000 },
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
      }),
    );
    await screen.findByRole("button", { name: "Enviar pedido" });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("DEC-CATALOGO-238: fechamento com gravação real isolada", () => {
  it("uses the manager rural override in checkout totals and later address edits", async () => {
    const token = "a".repeat(64);
    const initial = await backend.mutation(api.catalog.customerContexts.open, {
      credential: token,
      initialData: {
        contact,
        addresses: [
          {
            id: "rural",
            logradouro: "Linha 12",
            numero: "10",
            bairro: "Centro",
            complemento: "",
            referencia: "",
          },
        ],
        selectedAddressId: "rural",
      },
    });
    await backend.run(async (ctx) => {
      const context = await ctx.db.get(initial.contextId);
      await ctx.db.patch(initial.contextId, {
        ruralCustomer: false,
        ruralOverride: false,
        version: 2,
      });
      await ctx.db.patch(context!.registrationId!, {
        ruralCustomer: false,
        ruralOverride: false,
        version: 2,
      });
    });
    window.localStorage.setItem(
      customerContextCredentialStorageKey,
      JSON.stringify({ version: 1, credential: token }),
    );
    await checkout();
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    const toPayment = screen.getByRole<HTMLButtonElement>("button", { name: "Ir para pagamento" });
    await waitFor(() => expect(toPayment.disabled).toBe(false), { timeout: 8000 });
    fireEvent.click(toPayment);
    await screen.findByRole("heading", { name: "Pagamento" }, { timeout: 8000 });
    fireEvent.click(screen.getByRole("checkbox", { name: "Crédito" }));
    await clickCheckoutWhenReady("Revisar pedido");
    await screen.findByRole("button", { name: "Enviar pedido" }, { timeout: 8000 });
    expect(screen.getByText("R$ 3,00")).toBeTruthy();
    expect(screen.queryByText("R$ 5,00")).toBeNull();
    expect(
      JSON.parse(window.localStorage.getItem(checkoutAddressBookStorageKey)!),
    ).toMatchObject({ ruralCustomer: false, ruralOverride: false });
  });
  it("aguarda confirmação, bloqueia repetição e mantém o editor enquanto grava", async () => {
    let finish: (() => void) | undefined;
    const waiting = new Promise<void>((resolve) => {
      finish = resolve;
    });
    network.mutation.mockImplementation(
      async (...args: Parameters<typeof mutation>) => {
        await waiting;
        return mutation(...args);
      },
    );
    await checkout();
    address();
    const save = screen.getByRole("button", {
      name: "Salvar",
    }) as HTMLButtonElement;
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(network.mutation).toHaveBeenCalledTimes(1));
    expect(save.disabled).toBe(true);
    expect(
      (
        document.getElementById(
          "checkout-address-logradouro",
        ) as HTMLInputElement
      ).value,
    ).toBe("Rua Um");
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.queryByText("Dados salvos!")).toBeNull();
    await act(async () => {
      finish!();
    });
    await screen.findByRole("button", { name: "Cadastrar outro endereço" });
    expect(
      screen.getByText("Dados salvos!").closest('[role="status"]'),
    ).toBeTruthy();
    expect(toast.success).not.toHaveBeenCalled();
    expect(JSON.parse(window.localStorage.getItem(contactKey)!)).toEqual(
      contact,
    );
    expect(
      (
        await backend.query(api.catalog.customerContexts.read, {
          credential: credential(),
        })
      )?.addresses,
    ).toHaveLength(1);
  });

  it("mantém preenchimento após resposta perdida e repete o mesmo endereço sem duplicar", async () => {
    network.mutation.mockImplementationOnce(
      async (...args: Parameters<typeof mutation>) => {
        await mutation(...args);
        throw new Error("response-lost");
      },
    );
    await checkout();
    address("Linha 12");
    await saveAddress();
    expect(
      (screen.getByRole("textbox", { name: "Endereço" }) as HTMLInputElement)
        .value,
    ).toBe("Linha 12");
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.queryByText("Dados salvos!")).toBeNull();
    expect(toast.error).toHaveBeenCalledWith(
      "Não foi possível salvar. Tente novamente.",
    );
    await saveAddress();
    await screen.findByRole("button", { name: "Cadastrar outro endereço" });
    const context = await backend.query(api.catalog.customerContexts.read, {
      credential: credential(),
    });
    expect(context).toMatchObject({ version: 1, ruralCustomer: true });
    expect(context?.addresses).toHaveLength(1);
    expect(
      await backend.run((ctx) =>
        ctx.db.query("catalogCustomerEvents").collect(),
      ),
    ).toHaveLength(1);
  });

  it("recupera contato/endereço do próprio contexto sem sobrescrever cadastro inicial", async () => {
    const token = "a".repeat(64);
    await backend.mutation(api.catalog.customerContexts.open, {
      credential: token,
      initialData: {
        contact: { ...contact, name: "Contato do fechamento" },
        addresses: [
          {
            id: "saved",
            logradouro: "Chácara Boa Vista",
            numero: "Sem número",
            bairro: "Zona rural",
            complemento: "",
            referencia: "",
          },
        ],
        selectedAddressId: "saved",
      },
    });
    window.localStorage.setItem(
      customerContextCredentialStorageKey,
      JSON.stringify({ version: 1, credential: token }),
    );
    await checkout();
    expect(
      (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value,
    ).toBe("Contato do fechamento");
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    expect(
      screen.getByRole("checkbox", {
        name: "Chácara Boa Vista, Sem número, Zona rural",
      }),
    ).toBeTruthy();
    expect(JSON.parse(window.localStorage.getItem(contactKey)!)).toEqual(
      contact,
    );
    expect(
      JSON.parse(window.localStorage.getItem(checkoutAddressBookStorageKey)!),
    ).toMatchObject({ version: 1, ruralCustomer: true });
  });

  it("grava contato da retirada antes do pagamento e não cria pedido ou recebimento", async () => {
    await checkout();
    fireEvent.change(screen.getByRole("textbox", { name: "Nome" }), {
      target: { value: "Contato da retirada" },
    });
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Retirada no balcão" }),
    );
    await clickCheckoutWhenReady("Ir para pagamento");
    await screen.findByRole("heading", { name: "Pagamento" }, { timeout: 8000 });
    expect(
      (
        await backend.query(api.catalog.customerContexts.read, {
          credential: credential(),
        })
      )?.contact.name,
    ).toBe("Contato da retirada");
    fireEvent.click(screen.getByRole("checkbox", { name: "Crédito" }));
    await clickCheckoutWhenReady("Revisar pedido");
    expect(
      (
        (await screen.findByRole("button", {
          name: "Enviar pedido",
        })) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
    await backend.run(async (ctx) => {
      expect(await ctx.db.query("pedidos").collect()).toEqual([]);
      expect(await ctx.db.query("vendas").collect()).toEqual([]);
    });
  });

  it("conflito conserva edição e só carrega a versão atual após ação explícita Editar", async () => {
    await checkout();
    address();
    await saveAddress();
    const current = await backend.query(api.catalog.customerContexts.read, {
      credential: credential(),
    });
    await backend.mutation(api.catalog.customerContexts.save, {
      credential: credential(),
      expectedVersion: current!.version,
      data: {
        contact: { ...contact, name: "Outra aba" },
        addresses: current!.addresses,
        selectedAddressId: current!.selectedAddressId,
      },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Nome" }), {
      target: { value: "Edição local" },
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
      }),
    );
    await idle();
    expect(
      (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value,
    ).toBe("Edição local");
    expect(screen.queryByRole("heading", { name: "Pagamento" })).toBeNull();
    expect(vi.mocked(toast.error).mock.calls.at(-1)?.[0]).toBe(
      "Cadastro atualizado em outra aba. Revise seus dados.",
    );
    const options = vi.mocked(toast.error).mock.calls.at(-1)?.[1];
    const action = options?.action;
    expect(action).toMatchObject({ label: "Editar" });
    if (action && typeof action === "object" && "onClick" in action)
      await act(async () => {
        action.onClick({} as React.MouseEvent<HTMLButtonElement>);
      });
    await idle();
    expect(
      (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value,
    ).toBe("Outra aba");
  });

  it("Sair revoga antes de limpar dados privados e conserva a sacola", async () => {
    await checkout();
    address();
    await saveAddress();
    const token = credential();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar para a sacola" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Fechar sacola" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Área de Membros de Cliente" }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Sair" }));
    await idle();
    expect(
      await backend.query(api.catalog.customerContexts.read, {
        credential: token,
      }),
    ).toBeNull();
    for (const key of [
      contactKey,
      checkoutAddressBookStorageKey,
      customerContextCredentialStorageKey,
    ])
      expect(window.localStorage.getItem(key)).toBeNull();
    expect(
      screen.getByRole("button", { name: /Ver sacola: 01 item/ }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Identificar cliente" }),
    ).toBeTruthy();
  });
});

describe("DEC-CATALOGO-244: envio da interface à transação real", () => {
  async function expectSubmissionHelp() {
    await waitFor(() => {
      const help = screen.getAllByRole("button", {
        name: /^(Ajuda|Abrir ajuda)$/,
      });
      expect(help).toHaveLength(1);
      expect(
        help[0].closest('[role="dialog"][data-catalog-help-surface="bag"]'),
      ).toBeTruthy();
      expect(help[0].getAttribute("data-catalog-help-trigger")).toBe("dock");
      expect(help[0].closest("header")).toBeNull();
    });
  }
  async function clickReady(name: string) {
    await clickCheckoutWhenReady(
      name === "Continuar" ? /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/ : name,
    );
  }
  async function review(method = "Crédito") {
    const view = await checkout();
    if (
      !(screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value
    ) {
      fireEvent.change(screen.getByRole("textbox", { name: "Nome" }), {
        target: { value: contact.name },
      });
      fireEvent.change(screen.getByRole("textbox", { name: "Celular (DDD)" }), {
        target: { value: contact.phone },
      });
    }
    address();
    await saveAddress();
    await clickReady("Continuar");
    await screen.findByRole(
      "heading",
      { name: "Pagamento" },
      { timeout: 8000 },
    );
    await idle();
    fireEvent.click(screen.getByRole("checkbox", { name: method }));
    if (method === "Dinheiro") {
      fireEvent.click(screen.getByRole("checkbox", { name: "Troco para" }));
      fireEvent.change(
        screen.getByRole("textbox", { name: "Valor para troco" }),
        {
          target: { value: "2000" },
        },
      );
    }
    await clickReady("Continuar");
    await screen.findByRole("heading", { name: "Revisar pedido" });
    await idle();
    return view;
  }
  const submissions = () =>
    network.mutation.mock.calls.filter(
      ([ref]) => getFunctionName(ref) === "catalog/requests:submit",
    );
  async function savedCount() {
    return backend.run(async (ctx) => {
      expect(await ctx.db.query("pedidos").collect()).toEqual([]);
      expect(await ctx.db.query("vendas").collect()).toEqual([]);
      expect(
        await ctx.db.query("catalogOrderRequestEvents").collect(),
      ).toHaveLength(1);
      return (await ctx.db.query("catalogOrderRequests").collect()).length;
    });
  }
  async function openSaved() {
    fireEvent.click(
      screen.getByRole("button", { name: /Abrir Área de Membros/ }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: /Meus pedidos/ }),
    );
    await screen.findByRole("dialog", { name: "Meus pedidos" });
    const order = await screen.findByRole(
      "button",
      {
        name: /Pedido #000001/,
      },
      { timeout: 8000 },
    );
    if (process.env.CATALOG_TRACKING_VISUAL_DIR) {
      const fs = await import("node:fs/promises");
      await fs.writeFile(
        `${process.env.CATALOG_TRACKING_VISUAL_DIR}/alvorada-tracking247-history.html`,
        document.body.outerHTML,
      );
    }
    fireEvent.click(order);
    await screen.findByRole("dialog", { name: "Seu pedido" });
    fireEvent.click(await screen.findByText("Detalhes do pedido"));
    await screen.findByText("Rua Um, 10");
    await waitFor(() =>
      expect(
        screen
          .getByRole("region", { name: "Acompanhamento" })
          .querySelector("time"),
      ).toBeTruthy(),
    );
    if (process.env.CATALOG_TRACKING_VISUAL_DIR) {
      const fs = await import("node:fs/promises");
      await fs.writeFile(
        `${process.env.CATALOG_TRACKING_VISUAL_DIR}/alvorada-tracking247-detail.html`,
        document.body.outerHTML,
      );
    }
    await idle();
  }
  it("DEC-CATALOGO-247: histórico sem cache da última confirmação preserva nova sacola", async () => {
    const view = await review();
    await clickReady("Enviar pedido");
    await screen.findByRole("dialog", { name: "Confirmação" }, { timeout: 8000 });
    await idle();
    view.unmount();
    window.localStorage.removeItem(checkoutSubmissionStorageKey);
    render(<CatalogPage />);
    await idle();
    fireEvent.click(
      await screen.findByRole("button", { name: "Incluir Misto Quente" }),
    );
    const mutations = network.mutation.mock.calls.length;
    await openSaved();
    expect(screen.getByText("Rua Um, 10")).toBeTruthy();
    expect(network.mutation.mock.calls.length).toBe(mutations);
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Seu pedido" }),
    );
    expect(
      window.localStorage.getItem(checkoutSubmissionStorageKey),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar para Meus pedidos" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao cardápio" }));
    await idle();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: /Abrir Área de Membros/ }),
    );
    expect(
      screen.getByRole("button", { name: /Ver sacola: 01 item/ }),
    ).toBeTruthy();
    expect(await savedCount()).toBe(1);
  });
  it.each(["light", "dark"])(
    "confirma somente após salvar, com Ajuda inferior única em %s",
    async (theme) => {
      helpTheme.resolvedTheme = theme;
      await review();
      await clickReady("Enviar pedido");
      const panel = await screen.findByRole("dialog", { name: "Confirmação" }, { timeout: 8000 });
      await idle();
      await expectSubmissionHelp();
      if (process.env.CATALOG_CHECKOUT_VISUAL_HTML) {
        const { writeFile } = await import("node:fs/promises");
        await writeFile(
          process.env.CATALOG_CHECKOUT_VISUAL_HTML,
          document.body.outerHTML,
        );
      }
      expect(within(panel).getByText("Pedido #000001")).toBeTruthy();
      expect(within(panel).queryByText(contact.name)).toBeNull();
      expect(within(panel).getByText("Pedido enviado!")).toBeTruthy();
      expect(
        within(panel).getByRole("button", { name: "Acompanhar pedido" }),
      ).toBeTruthy();
      fireEvent.click(
        within(panel).getByRole("button", { name: "Ver detalhes do pedido" }),
      );
      expect(within(panel).getByText(contact.name)).toBeTruthy();
      expect(within(panel).getByText("Rua Um, 10")).toBeTruthy();
      expect(within(panel).getByText("Crédito · na entrega")).toBeTruthy();
      expect(
        within(panel).getByText("Total").nextElementSibling?.textContent,
      ).toMatch(/12,00/);
      expect(within(panel).queryByText(/Aguardando atendimento/)).toBeNull();
      expect(
        within(panel).queryByRole("button", {
          name: /Editar|Remover|Aumentar/,
        }),
      ).toBeNull();
      expect(await savedCount()).toBe(1);
      expect(screen.queryByRole("button", { name: /Ver sacola:/ })).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: "Voltar ao cardápio" }),
      );
      await waitFor(() =>
        expect(
          screen.queryByRole("dialog", { name: "Confirmação" }),
        ).toBeNull(),
      );
      await openSaved();
      expect(submissions()).toHaveLength(1);
    },
  );
  it.each(["light", "dark"])(
    "envio lento preserva Ajuda inferior e bloqueia envio repetido em %s",
    async (theme) => {
      helpTheme.resolvedTheme = theme;
      await review();
      let finish!: () => void;
      const gate = new Promise<void>((resolve) => {
        finish = resolve;
      });
      network.mutation.mockImplementation(async (ref, args) => {
        if (getFunctionName(ref) === "catalog/requests:submit") await gate;
        return mutation(ref, args);
      });
      const send = screen.getByRole("button", { name: "Enviar pedido" });
      fireEvent.click(send);
      fireEvent.click(send);
      expect(
        (
          (await screen.findByRole("button", {
            name: "Enviando pedido…",
          })) as HTMLButtonElement
        ).disabled,
      ).toBe(true);
      expect(
        (
          screen.getByRole("button", {
            name: "Fechar sacola",
          }) as HTMLButtonElement
        ).matches(":disabled"),
      ).toBe(true);
      expect(screen.queryByRole("dialog", { name: "Confirmação" })).toBeNull();
      expect(screen.getByText("Enviando seu pedido…")).toBeTruthy();
      expect(screen.queryByText("Pedido enviado!")).toBeNull();
      await expectSubmissionHelp();
      await act(async () => {
        finish();
      });
      await screen.findByRole("dialog", { name: "Confirmação" });
      await idle();
      await expectSubmissionHelp();
      expect(submissions()).toHaveLength(1);
      expect(await savedCount()).toBe(1);
    },
  );
  it.each(["light", "dark"])(
    "resposta perdida conserva revisão, Ajuda e mesma solicitação em %s",
    async (theme) => {
      helpTheme.resolvedTheme = theme;
      await review();
      let lost = false;
      network.mutation.mockImplementation(async (ref, args) => {
        const result = await mutation(ref, args);
        if (getFunctionName(ref) === "catalog/requests:submit" && !lost) {
          lost = true;
          throw new Error("lost reply");
        }
        return result;
      });
      fireEvent.click(screen.getByRole("button", { name: "Enviar pedido" }));
      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          "Não foi possível enviar. Tente novamente.",
        ),
      );
      await idle();
      await expectSubmissionHelp();
      expect(screen.getByText("Rua Um, 10")).toBeTruthy();
      expect(screen.queryByRole("dialog", { name: "Confirmação" })).toBeNull();
      expect(
        JSON.parse(window.localStorage.getItem(checkoutSubmissionStorageKey)!)
          .attempt,
      ).not.toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
      await screen.findByRole("dialog", { name: "Confirmação" });
      await idle();
      await expectSubmissionHelp();
      expect(submissions()).toHaveLength(1);
      expect(await savedCount()).toBe(1);
      expect(
        JSON.parse(window.localStorage.getItem(checkoutSubmissionStorageKey)!)
          .attempt,
      ).toBeNull();
    },
  );
  it("recarregar após resposta perdida recupera recibo privado sem nova transmissão", async () => {
    const view = await review();
    network.mutation.mockImplementation(async (ref, args) => {
      const result = await mutation(ref, args);
      if (getFunctionName(ref) === "catalog/requests:submit")
        throw new Error("lost reply");
      return result;
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    await idle();
    view.unmount();
    render(<CatalogPage />);
    await idle();
    await openSaved();
    expect(screen.getByText("Pedido #000001")).toBeTruthy();
    expect(submissions()).toHaveLength(1);
    expect(await savedCount()).toBe(1);
  });
  it("falha antes de gravar permite repetir a mesma chave e conserva escolhas", async () => {
    await review();
    let lost = false;
    network.mutation.mockImplementation(async (ref, args) => {
      if (getFunctionName(ref) === "catalog/requests:submit" && !lost) {
        lost = true;
        throw new Error("no response");
      }
      return mutation(ref, args);
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    await idle();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await screen.findByRole("dialog", { name: "Confirmação" });
    await idle();
    expect(submissions()[1][1]).toEqual(submissions()[0][1]);
    expect(await savedCount()).toBe(1);
  });
  it("mudança de preço durante envio exige reconferência sem consumir protocolo", async () => {
    await review();
    await backend.run(async (ctx) => {
      const product = (await ctx.db.query("products").collect())[0];
      await ctx.db.patch(product._id, { basePrice: 10 });
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido" }));
    await waitFor(() =>
      expect(toast.info).toHaveBeenCalledWith(
        "Sacola atualizada. Confira os itens e o total e continue.",
      ),
    );
    await idle();
    expect(
      await backend.run((ctx) =>
        ctx.db.query("catalogRequestSequences").collect(),
      ),
    ).toEqual([]);
    await clickReady("Continuar");
    await idle();
    await clickReady("Continuar");
    await screen.findByRole("button", { name: "Enviar pedido" });
    await idle();
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido" }));
    await screen.findByRole("dialog", { name: "Confirmação" });
    await idle();
    expect(screen.getByText("Pedido #000001")).toBeTruthy();
    expect(screen.getByText("Total").nextElementSibling?.textContent).toMatch(
      /13,00/,
    );
  });
  it("offline mantém rascunho sem transmissão automática", async () => {
    await review();
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Não foi possível enviar. Tente novamente.",
      ),
    );
    await idle();
    expect(submissions()).toHaveLength(0);
    expect(screen.getByText("Rua Um, 10")).toBeTruthy();
    expect(
      await backend.run((ctx) =>
        ctx.db.query("catalogOrderRequests").collect(),
      ),
    ).toEqual([]);
  });
  it("uma nova compra da mesma montagem tem protocolo próprio e mantém recibo anterior", async () => {
    await review();
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido" }));
    await screen.findByRole("dialog", { name: "Confirmação" });
    await idle();
    fireEvent.click(
      screen.getByRole("button", { name: "Ver detalhes do pedido" }),
    );
    expect(screen.getByText("Rua Um, 10")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao cardápio" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(
      screen.getByRole("button", { name: "Incluir Misto Quente" }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Ver sacola: 01 item/ }));
    fireEvent.click(screen.getByRole("button", { name: "Fechar pedido" }));
    await idle();
    await clickReady("Continuar");
    await screen.findByRole(
      "heading",
      { name: "Pagamento" },
      { timeout: 8000 },
    );
    await idle();
    await clickReady("Continuar");
    await screen.findByRole("button", { name: "Enviar pedido" });
    await idle();
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido" }));
    await screen.findByRole("dialog", { name: "Confirmação" });
    await idle();
    expect(screen.getByText("Pedido #000002")).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Ver detalhes do pedido" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    expect(screen.queryByText("Rua Um, 10")).toBeNull();
    expect(
      await backend.run((ctx) =>
        ctx.db.query("catalogOrderRequests").collect(),
      ),
    ).toHaveLength(2);
  });
  it("troco enviado conserva preferência e previsão sem registrar recebimento", async () => {
    await review("Dinheiro");
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido" }));
    await screen.findByRole("dialog", { name: "Confirmação" });
    await idle();
    fireEvent.click(
      screen.getByRole("button", { name: "Ver detalhes do pedido" }),
    );
    expect(screen.getByText("Dinheiro · na entrega")).toBeTruthy();
    expect(
      screen.getByText("Troco previsto").nextElementSibling?.textContent,
    ).toMatch(/8,00/);
    const row = (
      await backend.run((ctx) => ctx.db.query("catalogOrderRequests").collect())
    )[0];
    expect(row.payment).toMatchObject({
      cashTenderCents: 2000,
      changeCents: 800,
    });
    expect(await savedCount()).toBe(1);
  });
  it("pendência sem cadastro no menu inicial permanece acessível após recarregar", async () => {
    window.localStorage.removeItem(contactKey);
    const view = await review();
    network.mutation.mockImplementation(async (ref, args) => {
      if (getFunctionName(ref) === "catalog/requests:submit")
        throw new Error("before commit");
      return mutation(ref, args);
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    await idle();
    const first = submissions()[0][1];
    view.unmount();
    render(<CatalogPage />);
    await idle();
    fireEvent.click(
      screen.getByRole("button", { name: "Identificar cliente" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: /Meus pedidos/ }),
    );
    network.mutation.mockImplementation(mutation);
    await clickReady("Tentar novamente");
    await screen.findByRole("dialog", { name: "Confirmação" });
    await idle();
    expect(submissions()[1][1]).toEqual(first);
    expect(screen.queryByText("Rua Um, 10")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Ver detalhes do pedido" }),
    );
    expect(screen.getByText("Rua Um, 10")).toBeTruthy();
    expect(await savedCount()).toBe(1);
  });
  it("saída em outra aba durante envio não exibe a resposta privada tardia", async () => {
    await review();
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    network.mutation.mockImplementation(async (ref, args) => {
      if (getFunctionName(ref) === "catalog/requests:submit") await gate;
      return mutation(ref, args);
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido" }));
    await screen.findByRole("button", { name: "Enviando pedido…" });
    const old = window.localStorage.getItem(
      customerContextCredentialStorageKey,
    );
    await act(async () => {
      window.localStorage.removeItem(customerContextCredentialStorageKey);
      window.localStorage.removeItem(checkoutSubmissionStorageKey);
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: customerContextCredentialStorageKey,
          oldValue: old,
          newValue: null,
        }),
      );
      finish();
    });
    await idle();
    expect(screen.queryByRole("dialog", { name: "Confirmação" })).toBeNull();
    expect(
      window.localStorage.getItem(checkoutSubmissionStorageKey),
    ).toBeNull();
  });
});
