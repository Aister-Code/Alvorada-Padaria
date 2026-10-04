// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import CatalogPage from "./page";

vi.mock("convex/react", () => ({ useQuery: () => undefined }));
vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
const { setTheme } = vi.hoisted(() => ({ setTheme: vi.fn() }));

const key = "alvorada_catalog_visitor_contact";
const original = { name: "Cliente Inicial", phone: "69999990000" };
const changed = { name: "Cliente Editado", phone: "69999991111" };

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/cardapio");
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({
    media,
    matches: media.includes("prefers-reduced-motion"),
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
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

async function openEditor() {
  fireEvent.click(
    screen.getByRole("button", { name: "Abrir Área de Membros de Cliente" }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Editar dados" }));
  await screen.findByRole("textbox", { name: "Nome" });
}

function fill(contact: typeof original) {
  fireEvent.change(screen.getByRole("textbox", { name: "Nome" }), {
    target: { value: contact.name },
  });
  fireEvent.change(screen.getByRole("textbox", { name: "Celular" }), {
    target: { value: contact.phone },
  });
}

describe("contact save and edit journey", () => {
  it("offers Editar beside the greeting and preserves the full name for accessibility", async () => {
    const name = "Alexandremuitolongo Sobrenome";
    window.localStorage.setItem(key, JSON.stringify({ ...original, name }));
    render(<CatalogPage />);
    fireEvent.click(
      screen.getByRole("button", {
        name: "Abrir Área de Membros de Alexandremuitolongo",
      }),
    );
    const heading = await screen.findByRole("heading", {
      name: "Olá, Alexandremuitolongo!",
    });
    const edit = screen.getByRole("button", { name: "Editar dados" });
    const close = screen.getByRole("button", { name: "Fechar painel" });
    expect(edit.textContent?.trim()).toBe("Editar");
    expect(heading.getAttribute("title")).toBe("Olá, Alexandremuitolongo!");
    expect(heading.parentElement?.parentElement?.contains(edit)).toBe(true);
    expect(heading.parentElement?.parentElement?.contains(close)).toBe(true);
  });

  it("confirms the initial save only after persistence and recognizes the contact", async () => {
    render(<CatalogPage />);
    fireEvent.click(
      screen.getByRole("button", { name: "Identificar cliente" }),
    );
    await screen.findByRole("textbox", { name: "Nome" });
    fill(original);
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(JSON.parse(window.localStorage.getItem(key)!)).toEqual(original);
    expect(toast.success).toHaveBeenCalledWith("Dados salvos!");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Área de Membros de Cliente" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Olá, Cliente!" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Editar dados" })).toBeTruthy();
  });

  it("prefills the editor and cancels without changing the saved contact or showing success", async () => {
    window.localStorage.setItem(key, JSON.stringify(original));
    render(<CatalogPage />);
    await openEditor();
    expect(
      (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value,
    ).toBe(original.name);
    expect(
      (screen.getByRole("textbox", { name: "Celular" }) as HTMLInputElement)
        .value,
    ).toBe(original.phone);
    fill(changed);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(JSON.parse(window.localStorage.getItem(key)!)).toEqual(original);
    expect(toast.success).not.toHaveBeenCalled();
    expect(
      await screen.findByRole("heading", { name: "Olá, Cliente!" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Editar dados" }));
    expect(
      (
        (await screen.findByRole("textbox", {
          name: "Nome",
        })) as HTMLInputElement
      ).value,
    ).toBe(original.name);
  });

  it("saves both edited fields, confirms success and recovers them on a new mount", async () => {
    window.localStorage.setItem(key, JSON.stringify(original));
    const page = render(<CatalogPage />);
    await openEditor();
    fill(changed);
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(JSON.parse(window.localStorage.getItem(key)!)).toEqual(changed);
    expect(toast.success).toHaveBeenCalledTimes(1);
    page.unmount();
    render(<CatalogPage />);
    await openEditor();
    expect(
      (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value,
    ).toBe(changed.name);
    expect(
      (screen.getByRole("textbox", { name: "Celular" }) as HTMLInputElement)
        .value,
    ).toBe(changed.phone);
  });

  it("keeps edited fields open when saving fails and never reports success", async () => {
    window.localStorage.setItem(key, JSON.stringify(original));
    render(<CatalogPage />);
    await openEditor();
    fill(changed);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage unavailable");
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(toast.error).toHaveBeenCalledWith(
      "Não foi possível salvar neste navegador. Tente novamente.",
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(
      (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value,
    ).toBe(changed.name);
    expect(JSON.parse(window.localStorage.getItem(key)!)).toEqual(original);
  });

  it("uses the latest draft when Escape closes the editor", async () => {
    window.localStorage.setItem(key, JSON.stringify(original));
    render(<CatalogPage />);
    await openEditor();
    fill(changed);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(await screen.findByText("Descartar dados?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(
      (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value,
    ).toBe(changed.name);
    fill(original);
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(JSON.parse(window.localStorage.getItem(key)!)).toEqual(original);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("protects a modified edit on close and discards without changing stored data", async () => {
    window.localStorage.setItem(key, JSON.stringify(original));
    render(<CatalogPage />);
    await openEditor();
    fill(changed);
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
    expect(await screen.findByText("Descartar dados?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(
      (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value,
    ).toBe(changed.name);
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
    fireEvent.click(await screen.findByRole("button", { name: "Descartar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(JSON.parse(window.localStorage.getItem(key)!)).toEqual(original);
    await openEditor();
    expect(
      (screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value,
    ).toBe(original.name);
  });
});
