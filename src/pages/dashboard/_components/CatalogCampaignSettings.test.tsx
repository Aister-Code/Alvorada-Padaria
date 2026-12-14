// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { Store } from "lucide-react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import CatalogCampaignSettings from "./CatalogCampaignSettings";
import { CatalogSettingsSection } from "./CatalogSettingsSection";

vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0]) =>
    getFunctionName(ref) === "catalog/campaigns:management"
      ? {
          canManage: true,
          units: ["matriz"],
          board: { enabled: true, includeCover: false, version: 1 },
          campaigns: [],
          accounts: [],
          assets: [],
        }
      : [
          { _id: "pamonha", name: "Pamonhas frescas", sellable: true },
          { _id: "pao", name: "Pão de queijo", sellable: true },
          { _id: "inativo", name: "Pão integral", sellable: false },
        ],
  useMutation: () => vi.fn(),
  useAction: () => vi.fn(),
}));

const scroll = vi.fn();
const originalScroll = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  "scrollIntoView",
);

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  scroll.mockClear();
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: scroll,
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  if (originalScroll) {
    Object.defineProperty(
      HTMLElement.prototype,
      "scrollIntoView",
      originalScroll,
    );
  } else {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  }
});

function disclosure(title: string) {
  return screen.getByText(title).closest("details")!;
}

function toggle(section: HTMLDetailsElement) {
  fireEvent.click(section.querySelector("summary")!);
}

it("alinha Nova campanha e mantém o rascunho ao recolher e reabrir a seção", async () => {
  render(
    <>
      <CatalogSettingsSection
        id="attendance"
        title="Atendimento do cardápio"
        icon={Store}
        disclosure="page"
      >
        <input aria-label="Contato" />
      </CatalogSettingsSection>
      <CatalogCampaignSettings credential="fixture" />
    </>,
  );
  const campaign = disclosure("Campanhas do cardápio");
  const attendance = disclosure("Atendimento do cardápio");
  expect(campaign.open).toBe(false);
  expect(attendance.open).toBe(false);
  expect(campaign.getAttribute("name")).toBe(attendance.getAttribute("name"));

  toggle(campaign);
  fireEvent.click(await screen.findByRole("button", { name: "Nova campanha" }));
  const title = screen.getByRole("textbox", {
    name: "Campanha",
  }) as HTMLInputElement;
  expect(document.activeElement).toBe(title);
  expect(scroll.mock.contexts.at(-1)).toBe(campaign);
  expect(scroll).toHaveBeenLastCalledWith(
    expect.objectContaining({ block: "start" }),
  );

  scroll.mockClear();
  fireEvent.change(title, { target: { value: "Pamonhas frescas" } });
  expect(scroll).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /Ao tocar/ }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Pamonhas frescas" }),
  );

  toggle(campaign);
  expect(campaign.open).toBe(false);
  toggle(campaign);
  expect(campaign.open).toBe(true);
  expect(screen.getByRole("textbox", { name: "Campanha" })).toBe(title);
  expect(title.value).toBe("Pamonhas frescas");
  expect(
    screen.getByRole("button", { name: "Ao tocar Pamonhas frescas" }),
  ).toBeTruthy();

  const media = disclosure("Mídias da vitrine");
  expect(media.open).toBe(false);
  toggle(media);
  await waitFor(() =>
    expect(scroll.mock.contexts).toContain(media.querySelector("label")),
  );
});

it("filtra pelo nome sem acentos e preserva a seleção até confirmar outra", async () => {
  render(<CatalogCampaignSettings credential="fixture" />);
  toggle(disclosure("Campanhas do cardápio"));
  fireEvent.click(await screen.findByRole("button", { name: "Nova campanha" }));
  const trigger = screen.getByRole("button", { name: /Ao tocar/ });
  fireEvent.click(trigger);
  const picker = within(
    await screen.findByRole("dialog", { name: "Escolha o produto" }),
  );
  const search = picker.getByRole("textbox", { name: "Buscar produto" });
  expect(picker.getByRole("button", { name: "Pamonhas frescas" })).toBeTruthy();
  expect(picker.queryByRole("button", { name: "Pão integral" })).toBeNull();
  fireEvent.change(search, { target: { value: "pao" } });
  expect(picker.queryByRole("button", { name: "Pamonhas frescas" })).toBeNull();
  fireEvent.click(picker.getByRole("button", { name: "Pão de queijo" }));
  expect(screen.getByRole("button", { name: "Ao tocar Pão de queijo" })).toBe(
    trigger,
  );
  expect(screen.queryByRole("dialog")).toBeNull();

  fireEvent.click(trigger);
  const reopened = within(await screen.findByRole("dialog"));
  expect(
    reopened.getByRole("button", { name: "Pão de queijo", pressed: true }),
  ).toBeTruthy();
  fireEvent.change(reopened.getByRole("textbox", { name: "Buscar produto" }), {
    target: { value: "xis" },
  });
  expect(reopened.getByRole("status").textContent).toBe(
    "Nenhum produto encontrado.",
  );
  fireEvent.click(reopened.getByRole("button", { name: "Limpar pesquisa" }));
  fireEvent.click(reopened.getByRole("button", { name: "Limpar seleção" }));
  expect(
    screen.getByRole("button", { name: /Ao tocar Escolha o produto/ }),
  ).toBe(trigger);
});
