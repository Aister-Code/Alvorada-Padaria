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
import { getFunctionName } from "convex/server";
import type { BagInput } from "@/convex/catalog/bagContracts";
import { initialMerchandising } from "@/convex/catalog/merchandisingUtils";
import { initialHighlights } from "@/convex/catalog/highlightsUtils";
import CatalogPage from "./page";
import { CatalogContactFields } from "./_components/CatalogContactFields";
import { checkoutAddressBookStorageKey } from "./_components/checkoutAddressBook";
import { toast } from "sonner";
// The checkout has its own transport fixtures; native chat is tested separately.
vi.mock("../chat/NativeChatProvider", () => ({
  useNativeChat: () => ({ activeScope: null, openChat: vi.fn() }),
}));
vi.mock("../chat/NativeChatAlerts", () => ({ NativeChatAlerts: () => null }));
vi.mock("../chat/CustomerChatEntry", () => ({ CustomerChatEntry: () => null }));
import type {
  CatalogCustomerData,
  CatalogCustomerSnapshot,
} from "@/convex/catalog/customerContextContracts";
import { getRuralCustomerCondition } from "@/convex/catalog/deliveryFeeUtils";
import { initialDeliveryRates } from "@/convex/catalog/deliveryContracts";

const customerContexts = vi.hoisted(
  () => new Map<string, CatalogCustomerSnapshot>(),
);
vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    async query(_query: unknown, args: { credential: string }) {
      return customerContexts.get(args.credential) ?? null;
    }
    async mutation(
      reference: Parameters<typeof getFunctionName>[0],
      args: {
        credential: string;
        initialData?: CatalogCustomerData;
        data?: CatalogCustomerData;
        legacyRuralCustomer?: boolean;
        fulfillment?: "delivery" | "pickup";
        addressId?: string | null;
        confirm?: boolean;
        expectedRatesVersion?: number;
        expectedAmountCents?: number;
        items?: BagInput[];
        expectedConditionsHash?: string | null;
      },
    ) {
      const current = customerContexts.get(args.credential);
      if (getFunctionName(reference) === "catalog/bag:quote") {
        const conditionsHash = JSON.stringify(args.items);
        const items = args.items!.map((item) => ({
          itemKey: item.itemKey,
          productId: fixture._id,
          productKey: fixture.documentKey,
          name: fixture.name,
          description: fixture.description,
          categoryId: "mock-category",
          categoryName: "Lanches",
          productVersion: "1",
          categoryVersion: "1",
          origin: null,
          productionSector: null,
          documentVersion: null,
          availabilityVersion: null,
          quantity: item.quantity,
          note: item.note,
          option: null,
          legacySizeLabel: null,
          baseCents: 900,
          unitCents: 900,
          totalCents: 900 * item.quantity,
          upgrade: null,
          complements: [],
          pizza: null,
        }));
        return {
          contractVersion: "catalog-checkout-bag-v2",
          unit: "matriz",
          contextVersion: current!.version,
          items,
          issues: [],
          subtotalCents: items.reduce((sum, item) => sum + item.totalCents, 0),
          conditionsHash,
          priceChanged: false,
          quoteId: "mock-bag-quote",
          issuedAt: Date.now(),
          confirmedAt:
            args.confirm && conditionsHash === args.expectedConditionsHash
              ? Date.now()
              : null,
        };
      }
      if (getFunctionName(reference) === "catalog/delivery:quote") {
        const rural = getRuralCustomerCondition(
          current?.ruralCustomer === true,
          current?.addresses ?? [],
          current?.ruralOverride,
        );
        const amountCents =
          args.fulfillment === "pickup" ? 0 : rural ? 500 : 300;
        return {
          quoteId: "mock-quote",
          unit: "matriz",
          contextVersion: current!.version,
          ratesVersion: 1,
          fulfillment: args.fulfillment,
          destination:
            args.fulfillment === "pickup"
              ? null
              : current!.addresses.find((a) => a.id === args.addressId),
          rule:
            args.fulfillment === "pickup"
              ? "pickup"
              : rural
                ? "rural"
                : "urban",
          ruleSource:
            args.fulfillment === "pickup" ? "pickup" : "customer_condition",
          amountCents,
          issuedAt: Date.now(),
          confirmedAt:
            args.confirm &&
            args.expectedRatesVersion === 1 &&
            args.expectedAmountCents === amountCents
              ? Date.now()
              : null,
        };
      }
      const data = args.data ?? args.initialData!;
      const saved: CatalogCustomerSnapshot = {
        contextId: "mock-context" as CatalogCustomerSnapshot["contextId"],
        unit: "matriz",
        version: (current?.version ?? 0) + 1,
        ...data,
        ruralCustomer: getRuralCustomerCondition(
          current?.ruralCustomer ?? args.legacyRuralCustomer === true,
          data.addresses,
        ),
      };
      customerContexts.set(args.credential, saved);
      return saved;
    }
  },
}));

const fixture = vi.hoisted(() => ({
  _id: "test-misto",
  documentKey: "CATALOG-ALVORADA:PRODUCT:LAN-001",
  name: "Misto Quente",
  description: "Pão, presunto e queijo.",
  price: 9,
}));
const useMutationMock = vi.hoisted(() => vi.fn());
const deliveryEstimateFixture = vi.hoisted(() => ({
  value: null as null | { minMinutes: number; maxMinutes: number; extraMinutes: number },
}));
vi.mock("convex/react", () => ({
  useMutation: useMutationMock,
  useQuery: (
    query: Parameters<typeof getFunctionName>[0],
    args: "skip" | { credential?: string; items?: BagInput[] },
  ) => {
    switch (getFunctionName(query)) {
      case "operations/deliveryEstimatesCart:read":
        return args === "skip" ? undefined : deliveryEstimateFixture.value;
      case "business/receivingSetup:catalogPublicOptions":
        return { methods: ["credit", "debit", "cash"], split: true, pixOnline: true, open: true };
      case "catalog/delivery:getRates":
        return initialDeliveryRates;
      case "catalog/bag:preview": {
        if (args === "skip" || !args.items || !args.credential)
          return undefined;
        const current = customerContexts.get(args.credential);
        if (!current) return null;
        const items = args.items.map((item) => ({
          itemKey: item.itemKey,
          productId: fixture._id,
          productKey: fixture.documentKey,
          name: fixture.name,
          description: fixture.description,
          categoryId: "mock-category",
          categoryName: "Lanches",
          productVersion: "1",
          categoryVersion: "1",
          origin: null,
          productionSector: null,
          documentVersion: null,
          availabilityVersion: null,
          quantity: item.quantity,
          note: item.note,
          option: null,
          legacySizeLabel: null,
          baseCents: 900,
          unitCents: 900,
          totalCents: 900 * item.quantity,
          upgrade: null,
          complements: [],
          pizza: null,
        }));
        return {
          contractVersion: "catalog-checkout-bag-v2",
          unit: "matriz",
          contextVersion: current.version,
          items,
          issues: [],
          subtotalCents: items.reduce((sum, item) => sum + item.totalCents, 0),
          conditionsHash: JSON.stringify(args.items),
          priceChanged: false,
        };
      }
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
}));
vi.mock("next-themes", () => ({
  useTheme: () => ({
    resolvedTheme: catalogTheme.resolvedTheme,
    setTheme: vi.fn(),
  }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

const catalogTheme = vi.hoisted(() => ({ resolvedTheme: "light" }));

const contactKey = "alvorada_catalog_visitor_contact";
const contact = { name: "Cliente Inicial", phone: "69999990000" };

beforeEach(() => {
  deliveryEstimateFixture.value = null;
  catalogTheme.resolvedTheme = "light";
  customerContexts.clear();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/cardapio");
  window.localStorage.setItem(contactKey, JSON.stringify(contact));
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

async function openCheckout() {
  render(<CatalogPage />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Incluir Misto Quente" }),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: /Ver sacola: 01 item/ }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Fechar pedido" }));
  const dialog = await screen.findByRole("dialog", { name: "Seus dados" });
  await waitFor(() =>
    expect(dialog.querySelector('[aria-busy="true"]')).toBeNull(),
  );
  return dialog;
}
async function expectCheckoutHelp(panel: HTMLElement) {
  await waitFor(() => {
    const help = screen.getAllByRole("button", {
      name: /^(Ajuda|Abrir ajuda)$/,
    });
    expect(help).toHaveLength(1);
    expect(panel.contains(help[0])).toBe(true);
    expect(help[0].getAttribute("data-catalog-help-trigger")).toBe("dock");
    expect(help[0].closest("header")).toBeNull();
  });
}
async function enterAddress(address: string, number: string, locality: string) {
  fireEvent.change(screen.getByRole("textbox", { name: "Endereço" }), {
    target: { value: address },
  });
  fireEvent.change(screen.getByRole("textbox", { name: "Número" }), {
    target: { value: number },
  });
  fireEvent.change(
    screen.getByRole("textbox", { name: "Bairro ou localidade" }),
    { target: { value: locality } },
  );
  await clickCheckoutAction("Salvar endereço");
}
async function clickCheckoutAction(name: "Salvar endereço" | "Continuar") {
  await waitFor(() =>
    expect(document.querySelector('[aria-busy="true"]')).toBeNull(),
  );
  fireEvent.click(
    screen.getByRole("button", {
      name:
        name === "Continuar"
          ? /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/
          : name,
    }),
  );
  await waitFor(() =>
    expect(document.querySelector('[aria-busy="true"]')).toBeNull(),
  );
}

async function returnToCustomerFromPayment() {
  const payment = await screen.findByRole("dialog", { name: "Pagamento" });
  fireEvent.click(within(payment).getByRole("button", { name: "Voltar para seus dados" }));
  await screen.findByRole("dialog", { name: "Seus dados" });
}

describe("first checkout checkpoint", () => {
  it("DEC-CATALOGO-710 mostra a faixa e a demanda na sacola e oculta ao escolher retirada", async () => {
    deliveryEstimateFixture.value = { minMinutes: 27, maxMinutes: 37, extraMinutes: 3 };
    const checkout = await openCheckout();
    const estimate = within(checkout).getByRole("region", { name: "Previsão de entrega" });
    expect(within(estimate).getByText("27 a 37 min")).toBeTruthy();
    expect(within(estimate).getByText(/incluímos 3 min extras/i)).toBeTruthy();
    fireEvent.click(within(checkout).getByRole("checkbox", { name: "Retirada no balcão" }));
    expect(within(checkout).queryByRole("region", { name: "Previsão de entrega" })).toBeNull();
  });

  it.each(["light", "dark"])(
    "identifies bag, customer and payment actions in %s mode",
    async (theme) => {
      catalogTheme.resolvedTheme = theme;
      render(<CatalogPage />);
      fireEvent.click(
        await screen.findByRole("button", { name: "Incluir Misto Quente" }),
      );
      fireEvent.click(
        await screen.findByRole("button", { name: /Ver sacola: 01 item/ }),
      );
      const bag = await screen.findByRole("dialog", { name: "Sacola" });
      await expectCheckoutHelp(bag);
      expect(
        within(bag).getByRole("button", { name: "Fechar pedido" }),
      ).toBeTruthy();
      expect(
        within(bag).queryByRole("button", {
          name: /^(Continuar|Finalizar pedido)$/,
        }),
      ).toBeNull();
      fireEvent.click(
        within(bag).getByRole("button", { name: "Fechar pedido" }),
      );
      const customer = await screen.findByRole("dialog", {
        name: "Seus dados",
      });
      await expectCheckoutHelp(customer);
      const paymentAction = within(customer).getByRole("button", {
        name: "Ir para pagamento",
      }) as HTMLButtonElement;
      expect(paymentAction.disabled).toBe(true);
      fireEvent.click(
        within(customer).getByRole("checkbox", { name: "Retirada no balcão" }),
      );
      await waitFor(() => expect(paymentAction.disabled).toBe(false));
      fireEvent.click(paymentAction);
      const payment = await screen.findByRole("dialog", { name: "Pagamento" });
      await expectCheckoutHelp(payment);
      expect(
        within(payment).getByRole("button", { name: "Revisar pedido" }),
      ).toBeTruthy();
      expect(
        within(payment).queryByRole("button", { name: "Continuar" }),
      ).toBeNull();
      fireEvent.click(
        within(payment).getByRole("checkbox", { name: "Crédito na maquineta" }),
      );
      await clickCheckoutAction("Continuar");
      const review = await screen.findByRole("dialog", {
        name: "Revisar pedido",
      });
      await expectCheckoutHelp(review);
      const help = within(review).getByRole("button", { name: "Abrir ajuda" });
      const back = within(review).getByRole("button", {
        name: "Voltar para pagamento",
      });
      help.focus();
      fireEvent.keyDown(help, { key: "Tab" });
      expect(document.activeElement).toBe(back);
      fireEvent.keyDown(back, { key: "Tab", shiftKey: true });
      expect(document.activeElement).toBe(help);
      fireEvent.click(
        within(review).getByRole("button", { name: "Abrir ajuda" }),
      );
      await screen.findByRole("heading", { name: "Ajuda" });
      expect(
        screen.queryByRole("button", { name: /^(Ajuda|Abrir ajuda)$/ }),
      ).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
      await expectCheckoutHelp(review);
    },
  );

  it("keeps the initial contact presentation compact when checkout labels are not requested", () => {
    render(
      <CatalogContactFields
        idPrefix="initial-contact"
        name=""
        phone=""
        onNameChange={vi.fn()}
        onPhoneChange={vi.fn()}
      />,
    );
    const name = screen.getByRole("textbox", { name: "Nome" });
    const phone = screen.getByRole("textbox", { name: "Celular" });
    expect(name.getAttribute("placeholder")).toBe("Seu nome");
    expect(phone.getAttribute("placeholder")).toBe("(69) 99999-9999");
    expect(name.getAttribute("aria-required")).toBeNull();
    expect(phone.getAttribute("aria-required")).toBeNull();
    expect(screen.getByText("Nome").className).toBe("sr-only");
    expect(screen.getByText("Celular").className).toBe("sr-only");
    expect(screen.queryByText("Campos obrigatórios")).toBeNull();
  });

  it("labels required checkout data and keeps existing contact and address validation", async () => {
    window.localStorage.removeItem(contactKey);
    const dialog = await openCheckout();
    expect(
      within(dialog).getAllByRole("heading", { name: "Seus dados" }),
    ).toHaveLength(1);
    const name = within(dialog).getByRole("textbox", {
      name: "Nome",
    }) as HTMLInputElement;
    const phone = within(dialog).getByRole("textbox", {
      name: "Celular (DDD)",
    }) as HTMLInputElement;
    expect(name.value).toBe("");
    expect(name.getAttribute("placeholder")).toBeNull();
    expect(phone.value).toBe("");
    expect(phone.getAttribute("placeholder")).toBe("(69) 99999-9999");
    for (const field of [name, phone]) {
      expect(field.getAttribute("aria-required")).toBe("true");
      expect(field.getAttribute("aria-describedby")).toBeNull();
    }
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Retirada no balcão" }),
    );
    const continueButton = screen.getByRole("button", {
      name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
    }) as HTMLButtonElement;
    expect(continueButton.disabled).toBe(true);
    fireEvent.change(name, { target: { value: "Cliente de teste" } });
    expect(continueButton.disabled).toBe(true);
    fireEvent.change(phone, { target: { value: "69999990000" } });
    expect(continueButton.disabled).toBe(false);
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    expect(screen.queryByText(/Campos obrigatórios/)).toBeNull();
    const title = within(dialog).getByRole("heading", {
      name: "Seus dados",
    });
    expect(
      title.parentElement?.querySelector("#checkout-required-hint"),
    ).toBeNull();
    expect(screen.getByText("Endereço").className).not.toBe("sr-only");
    expect(
      within(dialog).getByRole("heading", { name: "Endereço de entrega" })
        .textContent,
    ).not.toContain("*");
    if (process.env.CATALOG_TRACKING_VISUAL_DIR) {
      const fs = await import("node:fs/promises");
      await fs.writeFile(
        `${process.env.CATALOG_TRACKING_VISUAL_DIR}/alvorada-tracking247-form.html`,
        document.body.outerHTML,
      );
    }
    for (const label of ["Endereço", "Número", "Bairro ou localidade"]) {
      expect(
        screen
          .getByRole("textbox", { name: label })
          .getAttribute("aria-required"),
      ).toBe("true");
    }
    for (const label of [
      "Complemento (opcional)",
      "Referência / Ponto de entrega (opcional)",
    ]) {
      expect(
        screen
          .getByRole("textbox", { name: label })
          .getAttribute("aria-required"),
      ).toBeNull();
    }
    fireEvent.click(screen.getByRole("checkbox", { name: "Sem número" }));
    const number = screen.getByRole("textbox", {
      name: "Número",
    }) as HTMLInputElement;
    expect(number.disabled).toBe(true);
    expect(number.getAttribute("aria-required")).toBe("false");
    fireEvent.change(screen.getByRole("textbox", { name: "Endereço" }), {
      target: { value: "Rua de teste" },
    });
    fireEvent.change(
      screen.getByRole("textbox", { name: "Bairro ou localidade" }),
      { target: { value: "Centro" } },
    );
    await clickCheckoutAction("Salvar endereço");
    await returnToCustomerFromPayment();
    expect(
      screen.getByRole("checkbox", {
        name: "Rua de teste, Sem número, Centro",
      }),
    ).toBeTruthy();
    expect(name.value).toBe("Cliente de teste");
    expect(phone.value).toBe("(69) 99999-0000");
  });

  it("reuses saved contact, leaves fulfillment unselected and preserves bag on return", async () => {
    const dialog = await openCheckout();
    expect(
      (
        within(dialog).getByRole("textbox", {
          name: "Nome",
        }) as HTMLInputElement
      ).value,
    ).toBe(contact.name);
    expect(
      (
        within(dialog).getByRole("textbox", {
          name: "Celular (DDD)",
        }) as HTMLInputElement
      ).value,
    ).toBe("(69) 99999-0000");
    expect(
      within(dialog)
        .getByRole("checkbox", { name: "Entrega" })
        .getAttribute("aria-checked"),
    ).toBe("false");
    expect(
      within(dialog)
        .getByRole("checkbox", { name: "Retirada no balcão" })
        .getAttribute("aria-checked"),
    ).toBe("false");
    expect(
      (
        within(dialog).getByRole("button", {
          name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Nome" }), {
      target: { value: "Nome no rascunho" },
    });
    fireEvent.click(
      within(dialog).getByRole("checkbox", { name: "Retirada no balcão" }),
    );
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Voltar para a sacola" }),
    );
    const bag = await screen.findByRole("dialog", { name: "Sacola" });
    expect(within(bag).getByText("Misto Quente")).toBeTruthy();
    fireEvent.click(within(bag).getByRole("button", { name: "Fechar pedido" }));
    expect(
      (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value,
    ).toBe("Nome no rascunho");
    expect(
      screen
        .getByRole("checkbox", { name: "Retirada no balcão" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    expect(JSON.parse(window.localStorage.getItem(contactKey)!)).toEqual(
      contact,
    );
  });

  it("supports two addresses, selection and editing without exposing city, UF or CEP", async () => {
    await openCheckout();
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    expect(screen.queryByRole("textbox", { name: /Cidade|UF|CEP/ })).toBeNull();
    expect(
      (screen.getByRole("button", { name: "Salvar endereço" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    await enterAddress("Rua Um", "10", "Centro");
    await returnToCustomerFromPayment();
    fireEvent.click(
      screen.getByRole("button", { name: "Cadastrar outro endereço" }),
    );
    await enterAddress("Linha 12, Travessão Dois", "20", "Zona rural");
    await returnToCustomerFromPayment();
    expect(
      screen
        .getByRole("checkbox", {
          name: "Linha 12, Travessão Dois, 20, Zona rural",
        })
        .getAttribute("aria-checked"),
    ).toBe("true");
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Rua Um, 10, Centro" }),
    );
    await waitFor(() =>
      expect(
        screen
          .getByRole("checkbox", {
            name: "Linha 12, Travessão Dois, 20, Zona rural",
          })
          .getAttribute("aria-checked"),
      ).toBe("false"),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Editar endereço Rua Um" }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Número" }), {
      target: { value: "11" },
    });
    await clickCheckoutAction("Salvar endereço");
    await returnToCustomerFromPayment();
    expect(
      screen
        .getByRole("checkbox", { name: "Rua Um, 11, Centro" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    expect(
      screen.getByRole("checkbox", {
        name: "Linha 12, Travessão Dois, 20, Zona rural",
      }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Retirada no balcão" }),
    );
    expect(screen.queryByRole("textbox", { name: "Endereço" })).toBeNull();
    expect(screen.getByText("Sem taxa de entrega.")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    expect(
      screen
        .getByRole("checkbox", { name: "Rua Um, 11, Centro" })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("returns from the address using the header and saves the corrected address without a number", async () => {
    await openCheckout();
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Endereço" }), {
      target: { value: "Travessão Três" },
    });
    fireEvent.change(
      screen.getByRole("textbox", { name: "Bairro ou localidade" }),
      { target: { value: "Linha rural" } },
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Sem número" }));
    expect(
      (screen.getByRole("textbox", { name: "Número" }) as HTMLInputElement)
        .disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Voltar para seus dados" }));
    expect(screen.queryByRole("textbox", { name: "Endereço" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar outro endereço" }));
    await enterAddress("Travessão Três", "Sem número", "Linha rural");
    await returnToCustomerFromPayment();
    expect(
      screen.getByRole("checkbox", {
        name: "Travessão Três, Sem número, Linha rural",
      }),
    ).toBeTruthy();
  });

  it("fits above the visual keyboard and returns to bag with Escape", async () => {
    const viewport = Object.assign(new EventTarget(), {
      height: 320,
      offsetTop: 0,
    });
    vi.stubGlobal("visualViewport", viewport);
    vi.stubGlobal("innerHeight", 768);
    const dialog = await openCheckout();
    await waitFor(() => expect(dialog.style.bottom).toBe("448px"));
    expect(dialog.dataset.catalogCheckoutLayout).toBe("full-screen");
    expect(dialog.style.height).toBe("320px");
    expect(dialog.style.maxHeight).toBe("320px");
    expect(
      screen.queryByRole("button", { name: /^(Ajuda|Abrir ajuda)$/ }),
    ).toBeNull();
    await act(async () => {
      viewport.height = 768;
      viewport.dispatchEvent(new Event("resize"));
    });
    await expectCheckoutHelp(dialog);
    await waitFor(() => expect(dialog.style.bottom).toBe("0px"));
    expect(dialog.style.height).toBe("768px");
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Nome" }), {
      key: "Escape",
    });
    const bag = await screen.findByRole("dialog", { name: "Sacola" });
    expect(bag.dataset.catalogCheckoutLayout).toBe("sheet");
    expect(bag.style.height).toBe("");
  });
});

describe("checkout payment and review checkpoint", () => {
  it("shows confirmed saving centrally and enables the clear action only for a valid payment", async () => {
    await openCheckout();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Retirada no balcão" }),
    );
    await clickCheckoutAction("Continuar");
    const payment = screen.getByRole("dialog", { name: "Pagamento" });
    expect(payment.dataset.catalogCheckoutLayout).toBe("full-screen");
    expect(payment.style.height).toBe(`${window.innerHeight}px`);
    expect(
      within(payment).getAllByRole("heading", { name: "Pagamento" }),
    ).toHaveLength(1);
    const confirmation = screen
      .getByText("Dados salvos!")
      .closest('[role="status"]');
    expect(confirmation?.className).toContain("text-emerald-800");
    expect(toast.success).not.toHaveBeenCalled();
    const action = within(payment).getByRole("button", {
      name: "Revisar pedido",
    }) as HTMLButtonElement;
    expect(action.disabled).toBe(true);
    expect(
      screen.queryByText("Toque em Revisar pedido para continuar"),
    ).toBeNull();
    await waitFor(
      () => expect(screen.queryByText("Dados salvos!")).toBeNull(),
      { timeout: 4500 },
    );
    expect(
      screen.queryByText("Toque em Revisar pedido para continuar"),
    ).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Dinheiro" }));
    expect(
      screen.queryByText("Toque em Revisar pedido para continuar"),
    ).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Sem troco" }));
    expect(action.disabled).toBe(false);
    expect(action.getAttribute("aria-describedby")).toBeNull();
    expect(
      screen.queryByText("Toque em Revisar pedido para continuar"),
    ).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Troco para" }));
    expect(action.disabled).toBe(true);
    expect(
      screen.queryByText("Toque em Revisar pedido para continuar"),
    ).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: /^Pix ·/ }));
    await clickCheckoutAction("Continuar");
    expect(screen.getByRole("button", { name: "Gerar Pix" })).toBeTruthy();
    const review = screen.getByRole("dialog", { name: "Revisar pedido" });
    expect(review.dataset.catalogCheckoutLayout).toBe("full-screen");
    expect(review.style.height).toBe(`${window.innerHeight}px`);
    expect(
      screen.queryByText("Toque em Revisar pedido para continuar"),
    ).toBeNull();
    expect(useMutationMock).not.toHaveBeenCalled();
  });
  it("oferece guia de pagamento e busca na Lista Geral sem alterar o checkout", async () => {
    await openCheckout();
    fireEvent.click(screen.getByRole("checkbox", { name: "Retirada no balcão" }));
    await clickCheckoutAction("Continuar");
    const payment = screen.getByRole("dialog", { name: "Pagamento" });
    fireEvent.click(await within(payment).findByRole("button", { name: "Abrir ajuda" }));
    const guide = await screen.findByRole("dialog", { name: "Ajuda" });
    expect(within(guide).getByRole("heading", { name: "Formas de pagamento" })).toBeTruthy();
    fireEvent.click(within(guide).getByRole("button", { name: "Lista Geral" }));
    fireEvent.change(within(guide).getByRole("searchbox"), { target: { value: "QR Code" } });
    expect(within(guide).getByRole("heading", { name: "Pagar com Pix" })).toBeTruthy();
    expect(within(guide).queryByRole("heading", { name: "Formas de pagamento" })).toBeNull();
    fireEvent.click(within(guide).getByRole("button", { name: "Fechar painel" }));
    expect(within(payment).getByRole("checkbox", { name: "Dinheiro" })).toBeTruthy();
  });

  it("separates online and in-person methods and keeps selections across back and edit", async () => {
    await openCheckout();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Retirada no balcão" }),
    );
    await clickCheckoutAction("Continuar");
    expect(screen.getByText("Pagar na retirada")).toBeTruthy();
    expect(
      screen.getByText("Entrega", { selector: "dt" }).nextElementSibling
        ?.textContent,
    ).toMatch(/R\$\s*0,00/);
    expect(
      screen.queryByText("Revise o pagamento antes de enviar."),
    ).toBeNull();
    for (const name of ["Crédito na maquineta", "Débito na maquineta", /^Pix ·/, "Dinheiro"]) {
      expect(
        screen.getByRole("checkbox", { name }).getAttribute("aria-checked"),
      ).toBe("false");
    }
    expect(
      (
        screen.getByRole("button", {
          name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      screen.queryByRole("textbox", { name: /cartão|senha|CVV/i }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Crédito na maquineta" }));
    await clickCheckoutAction("Continuar");
    expect(screen.getByText("Revisar pedido")).toBeTruthy();
    expect(
      screen.getAllByRole("heading", { name: "Revisar pedido" }),
    ).toHaveLength(1);
    expect(screen.getByText("Crédito · no balcão")).toBeTruthy();
    expect(screen.getByText("Matriz · Unidade 1")).toBeTruthy();
    const totals = screen.getByText("Subtotal").closest("section")!;
    expect(
      within(totals).getByText("Entrega", { selector: "dt" }).nextElementSibling
        ?.textContent,
    ).toMatch(/R\$\s*0,00/);
    expect(
      within(totals).getByText("Total").nextElementSibling?.textContent,
    ).toMatch(/R\$\s*9,00/);
    expect(
      screen.queryByRole("heading", { name: "Composição original" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ver detalhes" }));
    expect(
      screen.getByRole("heading", { name: "Composição original" }),
    ).toBeTruthy();
    expect(
      within(screen.getByRole("dialog", { name: "Revisar pedido" })).getByText(
        "Pão, presunto e queijo.",
      ),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Editar dados e endereço" }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Nome" }), {
      target: { value: "Nome atualizado" },
    });
    await clickCheckoutAction("Continuar");
    expect(
      screen
        .getByRole("checkbox", { name: "Crédito na maquineta" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    await clickCheckoutAction("Continuar");
    expect(screen.getByText("Nome atualizado")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Editar pagamento" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /^Pix ·/ }));
    await clickCheckoutAction("Continuar");
    expect(screen.getByText("Pix · online")).toBeTruthy();
    const send = screen.getByRole("button", {
      name: "Gerar Pix",
    }) as HTMLButtonElement;
    expect(send.disabled).toBe(false);
    expect(useMutationMock).not.toHaveBeenCalled();
    expect(JSON.parse(window.localStorage.getItem(contactKey)!)).toEqual(
      contact,
    );
  });

  it("validates cash and recalculates forecast after quantities change without charging twice", async () => {
    await openCheckout();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Retirada no balcão" }),
    );
    await clickCheckoutAction("Continuar");
    fireEvent.click(screen.getByRole("checkbox", { name: "Dinheiro" }));
    expect(
      (
        screen.getByRole("button", {
          name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "Troco para" }));
    fireEvent.change(
      screen.getByRole("textbox", { name: "Valor para troco" }),
      { target: { value: "8,99" } },
    );
    expect(
      (
        screen.getByRole("button", {
          name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(screen.getByRole("alert").textContent).toMatch(/9,00/);
    fireEvent.change(
      screen.getByRole("textbox", { name: "Valor para troco" }),
      { target: { value: "20,00" } },
    );
    await clickCheckoutAction("Continuar");
    expect(
      screen.getByText("Troco previsto").nextElementSibling?.textContent,
    ).toMatch(/11,00/);
    fireEvent.click(
      screen.getByRole("button", {
        name: "Aumentar quantidade de Misto Quente",
      }),
    );
    expect(screen.getByText("Total").nextElementSibling?.textContent).toMatch(
      /18,00/,
    );
    expect(
      screen.getByText("Troco previsto").nextElementSibling?.textContent,
    ).toMatch(/2,00/);
    fireEvent.click(
      screen.getByRole("button", {
        name: "Aumentar quantidade de Misto Quente",
      }),
    );
    expect(screen.getByText("Total").nextElementSibling?.textContent).toMatch(
      /27,00/,
    );
    expect(screen.queryByText("Troco previsto")).toBeNull();
    expect(
      screen
        .getAllByRole("alert")
        .some(
          (alert) =>
            alert.textContent === "Revise o pagamento antes de enviar.",
        ),
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Editar pagamento" }));
    expect(
      (
        screen.getByRole("button", {
          name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "Débito na maquineta" }));
    expect(
      screen.queryByRole("textbox", { name: "Valor para troco" }),
    ).toBeNull();
    await clickCheckoutAction("Continuar");
    expect(screen.getByRole("heading", { name: "Pagamento" })).toBeTruthy();
    await clickCheckoutAction("Continuar");
    expect(screen.getByText("Débito · no balcão")).toBeTruthy();
    expect(screen.queryByText(/Troco para/)).toBeNull();
  });

  it("reviews only the selected address and applies the approved rural delivery fee", async () => {
    await openCheckout();
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    await enterAddress("Rua Um", "10", "Centro");
    await returnToCustomerFromPayment();
    fireEvent.click(
      screen.getByRole("button", { name: "Cadastrar outro endereço" }),
    );
    await enterAddress("Linha 12", "Sem número", "Localidade Dois");
    expect(screen.getByText("Pagar na entrega")).toBeTruthy();
    await waitFor(() =>
      expect(
        screen.getByText("Entrega", { selector: "dt" }).nextElementSibling
          ?.textContent,
      ).toMatch(/R\$\s*5,00/),
    );
    expect(
      screen.getByText("Total", { selector: "dt" }).nextElementSibling
        ?.textContent,
    ).toMatch(/R\$\s*14,00/);
    fireEvent.click(screen.getByRole("checkbox", { name: "Dinheiro" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Sem troco" }));
    await clickCheckoutAction("Continuar");
    expect(screen.getByText("Linha 12, Sem número")).toBeTruthy();
    expect(screen.queryByText("Rua Um, 10")).toBeNull();
    expect(
      screen.getByText("Entrega", { selector: "dt" }).nextElementSibling
        ?.textContent,
    ).toBe("R$ 5,00");
    expect(screen.getByText("Total").nextElementSibling?.textContent).toBe(
      "R$ 14,00",
    );
    expect(screen.queryByText("Troco previsto")).toBeNull();
    expect(
      (
        screen.getByRole("button", {
          name: "Enviar pedido",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar para pagamento" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar para seus dados" }),
    );
    expect(
      screen
        .getByRole("checkbox", {
          name: "Linha 12, Sem número, Localidade Dois",
        })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });
});

describe("customer delivery fee and browser addresses", () => {
  async function reviewWithCredit() {
    await clickCheckoutAction("Continuar");
    fireEvent.click(screen.getByRole("checkbox", { name: "Crédito na maquineta" }));
    await clickCheckoutAction("Continuar");
  }

  function expectTotals(freight: string, total: string) {
    expect(
      screen.getByText("Entrega", { selector: "dt" }).nextElementSibling
        ?.textContent,
    ).toMatch(new RegExp(`R\\$\\s*${freight}`));
    expect(screen.getByText("Total").nextElementSibling?.textContent).toMatch(
      new RegExp(`R\\$\\s*${total}`),
    );
  }

  it("charges urban delivery and validates cash including freight", async () => {
    await openCheckout();
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    await enterAddress("Avenida Brasil", "10", "Centro");
    const payment = screen.getByRole("dialog", { name: "Pagamento" });
    const dock = payment.querySelector('[data-catalog-bottom-dock="bag"]')!;
    const fee = within(dock as HTMLElement).getByText("Entrega", {
      selector: "dt",
    });
    await waitFor(() =>
      expect(fee.nextElementSibling?.textContent).toMatch(/R\$\s*3,00/),
    );
    const reviewAction = within(dock as HTMLElement).getByRole("button", {
      name: "Revisar pedido",
    });
    expect(
      fee.compareDocumentPosition(reviewAction) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByText(/Total do pedido/)).toBeNull();
    expect(
      screen.queryByRole("heading", { name: "Revisar pedido" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Dinheiro" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Troco para" }));
    const amount = screen.getByRole("textbox", { name: "Valor para troco" });
    fireEvent.change(amount, { target: { value: "1100" } });
    expect(
      (
        screen.getByRole("button", {
          name: /^(Fechar pedido|Ir para pagamento|Revisar pedido)$/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.change(amount, { target: { value: "2000" } });
    await clickCheckoutAction("Continuar");
    expectTotals("3,00", "12,00");
    expect(
      screen.getByText("Troco previsto").nextElementSibling?.textContent,
    ).toMatch(/R\$\s*8,00/);
    expect(
      (
        screen.getByRole("button", {
          name: "Enviar pedido",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });

  it("applies rural freight to every address and preserves the condition across text edits and pickup", async () => {
    await openCheckout();
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    await enterAddress("Rua Um", "10", "Centro");
    await returnToCustomerFromPayment();
    fireEvent.click(
      screen.getByRole("button", { name: "Cadastrar outro endereço" }),
    );
    await enterAddress("Linha 12", "Sem número", "Localidade");
    await returnToCustomerFromPayment();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Rua Um, 10, Centro" }),
    );
    await reviewWithCredit();
    expect(screen.getByText("Rua Um, 10")).toBeTruthy();
    expectTotals("5,00", "14,00");
    fireEvent.click(
      screen.getByRole("button", { name: "Editar dados e endereço" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Editar endereço Linha 12" }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Endereço" }), {
      target: { value: "Rua Dois" },
    });
    await clickCheckoutAction("Salvar endereço");
    await returnToCustomerFromPayment();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Rua Um, 10, Centro" }),
    );
    await clickCheckoutAction("Continuar");
    await clickCheckoutAction("Continuar");
    expectTotals("5,00", "14,00");
    fireEvent.click(
      screen.getByRole("button", { name: "Editar dados e endereço" }),
    );
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Retirada no balcão" }),
    );
    await clickCheckoutAction("Continuar");
    await clickCheckoutAction("Continuar");
    expectTotals("0,00", "9,00");
    const saved = JSON.parse(
      window.localStorage.getItem(checkoutAddressBookStorageKey)!,
    );
    expect(saved.ruralCustomer).toBe(true);
    expect(saved.addresses).toHaveLength(2);
    expect(saved.selectedAddressId).toBe(saved.addresses[0].id);
    expect(saved.addresses[1].logradouro).toBe("Rua Dois");
  }, 10000);

  it("recovers saved addresses in this browser without saving unfinished edits or overwriting initial contact", async () => {
    await openCheckout();
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    await enterAddress("Chácara São José", "Sem número", "Localidade");
    await returnToCustomerFromPayment();
    const savedBefore = window.localStorage.getItem(
      checkoutAddressBookStorageKey,
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Nome" }), {
      target: { value: "Nome temporário" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Cadastrar outro endereço" }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Endereço" }), {
      target: { value: "Linha não salva" },
    });
    expect(window.localStorage.getItem(checkoutAddressBookStorageKey)).toBe(
      savedBefore,
    );
    cleanup();
    await openCheckout();
    expect(
      (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value,
    ).toBe(contact.name);
    expect(window.localStorage.getItem(contactKey)).toBe(
      JSON.stringify(contact),
    );
    expect(
      screen
        .getByRole("checkbox", { name: "Entrega" })
        .getAttribute("aria-checked"),
    ).toBe("false");
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    expect(
      screen
        .getByRole("checkbox", {
          name: "Chácara São José, Sem número, Localidade",
        })
        .getAttribute("aria-checked"),
    ).toBe("true");
    expect(screen.queryByRole("textbox", { name: "Endereço" })).toBeNull();
    expect(screen.queryByText("Linha não salva")).toBeNull();
    await reviewWithCredit();
    expectTotals("5,00", "14,00");
    expect(useMutationMock).not.toHaveBeenCalled();
  });

  it("does not mark a customer rural for a canceled edit or a reference", async () => {
    await openCheckout();
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    fireEvent.change(
      screen.getByRole("textbox", {
        name: "Referência / Ponto de entrega (opcional)",
      }),
      {
        target: { value: "Perto da Linha 12" },
      },
    );
    await enterAddress("Loteamento Centro", "10", "Centro");
    await returnToCustomerFromPayment();
    fireEvent.click(
      screen.getByRole("button", { name: "Cadastrar outro endereço" }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Endereço" }), {
      target: { value: "Linha 12" },
    });
    expect(screen.queryByRole("button", { name: "Cancelar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Voltar para seus dados" }));
    await reviewWithCredit();
    expectTotals("3,00", "12,00");
    const saved = JSON.parse(
      window.localStorage.getItem(checkoutAddressBookStorageKey)!,
    );
    expect(saved.ruralCustomer).toBe(false);
    expect(saved.addresses).toHaveLength(1);
  });

  it("keeps the address editor open when saving fails and allows retry", async () => {
    await openCheckout();
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    const blocked = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("Storage full");
      });
    await enterAddress("Linha 12", "Sem número", "Localidade");
    expect(screen.getByRole("textbox", { name: "Endereço" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Salvar endereço" })).toBeTruthy();
    expect(
      window.localStorage.getItem(checkoutAddressBookStorageKey),
    ).toBeNull();
    expect(toast.error).toHaveBeenCalledWith(
      "Não foi possível salvar. Tente novamente.",
    );
    blocked.mockRestore();
    await clickCheckoutAction("Salvar endereço");
    expect(screen.queryByRole("textbox", { name: "Endereço" })).toBeNull();
    expect(
      JSON.parse(window.localStorage.getItem(checkoutAddressBookStorageKey)!)
        .ruralCustomer,
    ).toBe(true);
  });
});

describe("checkout progressive field scrolling", () => {
  it("reveals the neighborhood below the number instead of the selector in the same row", async () => {
    const dialog = await openCheckout();
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(dialog).getByRole("heading", { name: "Seus dados" }),
      ),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    const field = screen.getByRole("textbox", { name: "Número" });
    const selector = screen.getByRole("checkbox", { name: "Sem número" });
    const next = screen.getByRole("textbox", { name: "Bairro ou localidade" });
    const body = field.closest(".overflow-y-auto") as HTMLDivElement;
    const rect = (top: number, bottom: number) => ({
      top,
      bottom,
      height: bottom - top,
      left: 0,
      right: 320,
      width: 320,
      x: 0,
      y: top,
      toJSON: () => ({}),
    });
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue(rect(100, 280));
    vi.spyOn(field, "getBoundingClientRect").mockReturnValue(rect(240, 276));
    vi.spyOn(selector, "getBoundingClientRect").mockReturnValue(rect(236, 280));
    vi.spyOn(next, "getBoundingClientRect").mockReturnValue(rect(288, 324));
    const scroll = vi.spyOn(body, "scrollTo");
    scroll.mockClear();
    vi.mocked(window.scrollTo).mockClear();
    act(() => field.focus());
    fireEvent.change(field, { target: { value: "10" } });
    await waitFor(() =>
      expect(scroll).toHaveBeenCalledWith({ top: 56, behavior: "auto" }),
    );
    expect(document.activeElement).toBe(field);
    fireEvent.keyDown(field, { key: "Enter" });
    expect(document.activeElement).toBe(next);
  });

  it("reveals the next field while typing and rechecks visibility when the keyboard shrinks the body", async () => {
    const viewport = Object.assign(new EventTarget(), {
      height: 500,
      offsetTop: 0,
    });
    vi.stubGlobal("visualViewport", viewport);
    vi.stubGlobal("innerHeight", 768);
    const dialog = await openCheckout();
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(dialog).getByRole("heading", { name: "Seus dados" }),
      ),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    const field = screen.getByRole("textbox", { name: "Bairro ou localidade" });
    const next = screen.getByRole("textbox", {
      name: "Complemento (opcional)",
    });
    const body = field.closest(".overflow-y-auto") as HTMLDivElement;
    let bodyBottom = 280;
    const rect = (top: number, bottom: number) => ({
      top,
      bottom,
      height: bottom - top,
      left: 0,
      right: 360,
      width: 360,
      x: 0,
      y: top,
      toJSON: () => ({}),
    });
    vi.spyOn(body, "getBoundingClientRect").mockImplementation(() =>
      rect(100, bodyBottom),
    );
    vi.spyOn(field, "getBoundingClientRect").mockReturnValue(rect(240, 276));
    vi.spyOn(next, "getBoundingClientRect").mockReturnValue(rect(288, 324));
    const scroll = vi.spyOn(body, "scrollTo");
    scroll.mockClear();
    vi.mocked(window.scrollTo).mockClear();
    act(() => field.focus());
    fireEvent.change(field, { target: { value: "Centro" } });
    await waitFor(() =>
      expect(scroll).toHaveBeenCalledWith({ top: 56, behavior: "auto" }),
    );
    expect(document.activeElement).toBe(field);
    expect((field as HTMLInputElement).value).toBe("Centro");
    expect(window.scrollTo).not.toHaveBeenCalled();
    expect(body.contains(screen.getByRole("button", { name: "Salvar endereço" }))).toBe(
      false,
    );

    scroll.mockClear();
    bodyBottom = 200;
    act(() => {
      viewport.height = 320;
      viewport.dispatchEvent(new Event("resize"));
    });
    await waitFor(() =>
      expect(scroll).toHaveBeenCalledWith({ top: 88, behavior: "auto" }),
    );
    expect(dialog.style.bottom).toBe("448px");
    expect(document.activeElement).toBe(field);
  });

  it("advances through optional address fields with Enter without saving at the neighborhood field", async () => {
    await openCheckout();
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    const address = screen.getByRole("textbox", { name: "Endereço" });
    const number = screen.getByRole("textbox", { name: "Número" });
    const locality = screen.getByRole("textbox", {
      name: "Bairro ou localidade",
    });
    const complement = screen.getByRole("textbox", {
      name: "Complemento (opcional)",
    });
    const reference = screen.getByRole("textbox", {
      name: "Referência / Ponto de entrega (opcional)",
    });
    fireEvent.change(address, { target: { value: "Rua de teste" } });
    fireEvent.change(number, { target: { value: "10" } });
    fireEvent.change(locality, { target: { value: "Centro" } });
    act(() => locality.focus());
    fireEvent.keyDown(locality, { key: "Enter" });
    expect(document.activeElement).toBe(complement);
    expect(screen.getByRole("button", { name: "Salvar endereço" })).toBeTruthy();
    expect(
      screen.queryByRole("checkbox", { name: "Rua de teste, 10, Centro" }),
    ).toBeNull();
    fireEvent.change(complement, { target: { value: "Casa" } });
    expect(document.activeElement).toBe(complement);
    fireEvent.keyDown(complement, { key: "Enter", isComposing: true });
    expect(document.activeElement).toBe(complement);
    fireEvent.keyDown(complement, { key: "Enter" });
    expect(document.activeElement).toBe(reference);
    expect(complement.getAttribute("enterkeyhint")).toBe("next");
    expect(reference.getAttribute("enterkeyhint")).toBe("done");
    fireEvent.change(reference, { target: { value: "Portão de teste" } });
    await clickCheckoutAction("Salvar endereço");
    await returnToCustomerFromPayment();
    expect(
      screen.getByRole("checkbox", { name: "Rua de teste, 10, Centro" }),
    ).toBeTruthy();
  });

  it("skips the disabled number field when using the keyboard with Sem número", async () => {
    await openCheckout();
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Sem número" }));
    const address = screen.getByRole("textbox", { name: "Endereço" });
    act(() => address.focus());
    fireEvent.keyDown(address, { key: "Enter" });
    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "Bairro ou localidade" }),
    );
  });

  it("keeps the inline selector unique and saves Sem número while allowing number entry again", async () => {
    await openCheckout();
    fireEvent.click(screen.getByRole("checkbox", { name: "Entrega" }));
    const group = screen.getByRole("group", { name: "Número" });
    const number = within(group).getByRole("textbox", {
      name: "Número",
    }) as HTMLInputElement;
    const selector = within(group).getByRole("checkbox", {
      name: "Sem número",
    });
    expect(
      screen.getAllByRole("checkbox", { name: "Sem número" }),
    ).toHaveLength(1);
    fireEvent.change(number, { target: { value: "10" } });
    fireEvent.click(selector);
    expect(selector.getAttribute("aria-checked")).toBe("true");
    expect(number.disabled).toBe(true);
    expect(number.value).toBe("");
    fireEvent.click(selector);
    expect(selector.getAttribute("aria-checked")).toBe("false");
    expect(number.disabled).toBe(false);
    expect(number.value).toBe("");
    fireEvent.change(number, { target: { value: "20" } });
    expect(number.value).toBe("20");
    fireEvent.click(selector);
    fireEvent.change(screen.getByRole("textbox", { name: "Endereço" }), {
      target: { value: "Linha de teste" },
    });
    fireEvent.change(
      screen.getByRole("textbox", { name: "Bairro ou localidade" }),
      {
        target: { value: "Localidade" },
      },
    );
    await clickCheckoutAction("Salvar endereço");
    await returnToCustomerFromPayment();
    expect(
      screen
        .getByRole("checkbox", {
          name: "Linha de teste, Sem número, Localidade",
        })
        .getAttribute("aria-checked"),
    ).toBe("true");
    fireEvent.click(
      screen.getByRole("button", { name: "Editar endereço Linha de teste" }),
    );
    expect(
      (screen.getByRole("textbox", { name: "Número" }) as HTMLInputElement)
        .disabled,
    ).toBe(true);
    expect(
      screen
        .getByRole("checkbox", { name: "Sem número" })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });
});
