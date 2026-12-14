// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OperatorContext } from "@/auth/sessionCredential";
import { NativeChatProvider } from "../chat/NativeChatProvider";
import { ThemeProvider } from "@/components/providers/theme";
import CatalogPage from "./page";

vi.mock("convex/react", () => ({ useQuery: () => undefined }));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, "", "/cardapio");
  document.documentElement.className = "";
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
    matches: media.includes("prefers-color-scheme: dark"),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  HTMLElement.prototype.scrollTo = vi.fn();
  window.scrollTo = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.className = "";
});

function openCatalog() {
  return render(
    <ThemeProvider>
      <OperatorContext.Provider value={{
        operator: null, credential: null, ready: true, login: vi.fn(), logout: vi.fn(),
      }}>
        <NativeChatProvider>
          <CatalogPage />
        </NativeChatProvider>
      </OperatorContext.Provider>
    </ThemeProvider>,
  );
}

describe("catalog entry in day and night", () => {
  it.each([null, "system"])(
    "defaults to day on a dark device with preference %s",
    async (saved) => {
      if (saved) localStorage.setItem("theme", saved);
      openCatalog();
      await waitFor(() =>
        expect(document.documentElement.classList.contains("light")).toBe(true),
      );
      expect(localStorage.getItem("theme")).toBe("light");
    },
  );

  it.each(["light", "dark"])(
    "preserves a manual %s choice and reveals Help after scrolling",
    async (saved) => {
      localStorage.setItem("theme", saved);
      const view = openCatalog();
      await waitFor(() =>
        expect(document.documentElement.classList.contains(saved)).toBe(true),
      );
      const scroll =
        view.container.querySelector<HTMLDivElement>("[data-text-scale]")!;
      expect(scroll.scrollTop).toBe(0);
      expect(screen.queryByRole("button", { name: "Abrir ajuda" })).toBeNull();
      fireEvent.scroll(scroll, { target: { scrollTop: 150 } });
      expect(screen.getByRole("button", { name: "Abrir ajuda" })).toBeTruthy();
      fireEvent.scroll(scroll, { target: { scrollTop: 0 } });
      expect(screen.getByRole("button", { name: "Abrir ajuda" })).toBeTruthy();
      expect(localStorage.getItem("theme")).toBe(saved);
    },
  );

  it("preserves the explicit night preview URL", async () => {
    history.replaceState(null, "", "/cardapio?theme=dark");
    openCatalog();
    await waitFor(() =>
      expect(document.documentElement.classList.contains("dark")).toBe(true),
    );
  });
});
