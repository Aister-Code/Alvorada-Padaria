// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCatalogCategoryRail } from "./useCatalogCategoryRail";

const categories = [
  "Destaques",
  "Lanches",
  "Pizzas",
  "Bebidas",
  "Padaria",
  "Porções",
  "Caldos",
  "Conveniência",
];
let observers: { disconnect: ReturnType<typeof vi.fn> }[];
beforeEach(() => {
  observers = [];
  Object.defineProperty(HTMLElement.prototype, "scrollTo", {
    configurable: true,
    value: vi.fn(),
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
      constructor() {
        observers.push(this);
      }
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function Harness({
  visible = true,
  onSelect = () => {},
}: {
  visible?: boolean;
  onSelect?: (value: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [active, setActive] = useState(categories[0]);
  const primary = useRef<HTMLDivElement | null>(null),
    secondary = useRef<HTMLDivElement | null>(null);
  const first = useCatalogCategoryRail({
    railRef: primary,
    activeKey: active,
    expanded,
    visible,
    items: categories,
  });
  const second = useCatalogCategoryRail({
    railRef: secondary,
    activeKey: active,
    expanded,
    visible: visible && expanded,
    items: categories,
  });
  const choice = (name: string) => (
    <button
      key={name}
      aria-pressed={active === name}
      onClick={() => {
        setActive(name);
        onSelect(name);
      }}
    >
      {name}
    </button>
  );
  return visible ? (
    <nav aria-label="Categorias">
      <div ref={primary} data-testid="primary" {...first}>
        {(expanded ? categories.slice(0, 4) : categories).map(choice)}
      </div>
      <button onClick={() => setExpanded((value) => !value)}>
        {expanded ? "Recolher" : "Expandir"}
      </button>
      {expanded && (
        <div ref={secondary} data-testid="secondary" {...second}>
          {categories.slice(4).map(choice)}
        </div>
      )}
    </nav>
  ) : null;
}

function geometry(rail: HTMLDivElement, last: HTMLButtonElement) {
  Object.defineProperties(rail, {
    clientWidth: { configurable: true, value: 200 },
    scrollWidth: { configurable: true, value: 600 },
  });
  vi.spyOn(rail, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 200, 48),
  );
  vi.spyOn(last, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(300 - rail.scrollLeft, 0, 80, 44),
  );
  const scrollTo = vi.fn((options: ScrollToOptions) => {
    rail.scrollLeft = options.left ?? rail.scrollLeft;
  });
  Object.defineProperty(rail, "scrollTo", {
    configurable: true,
    value: scrollTo,
  });
  return scrollTo;
}

describe("DEC522 interação canônica das faixas de categorias", () => {
  it("alterna faixa completa e duas linhas sem duplicar opções nem perder seleção", () => {
    const onSelect = vi.fn();
    render(<Harness onSelect={onSelect} />);
    for (const name of categories)
      expect(screen.getAllByRole("button", { name })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Conveniência" }));
    fireEvent.click(screen.getByRole("button", { name: "Expandir" }));
    expect(
      within(screen.getByTestId("primary")).getAllByRole("button"),
    ).toHaveLength(4);
    expect(
      within(screen.getByTestId("secondary")).getAllByRole("button"),
    ).toHaveLength(4);
    for (const name of categories)
      expect(screen.getAllByRole("button", { name })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Recolher" }));
    expect(screen.queryByTestId("secondary")).toBeNull();
    expect(
      screen
        .getByRole("button", { name: "Conveniência" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("Conveniência");
  });

  it("revela a seleção exclusivamente na horizontal", () => {
    render(<Harness />);
    const rail = screen.getByTestId("primary") as HTMLDivElement;
    const last = screen.getByRole("button", {
      name: "Conveniência",
    }) as HTMLButtonElement;
    const scrollTo = geometry(rail, last),
      pageScroll = vi.spyOn(window, "scrollTo");
    const scrollIntoView = vi.fn();
    Object.defineProperty(last, "scrollIntoView", { value: scrollIntoView });
    fireEvent.click(last);
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 192, behavior: "auto" });
    expect(pageScroll).not.toHaveBeenCalled();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("Home e End movem foco e faixa sem selecionar uma categoria", () => {
    const onSelect = vi.fn();
    render(<Harness onSelect={onSelect} />);
    const rail = screen.getByTestId("primary") as HTMLDivElement;
    const first = screen.getByRole("button", {
      name: "Destaques",
    }) as HTMLButtonElement;
    const last = screen.getByRole("button", {
      name: "Conveniência",
    }) as HTMLButtonElement;
    const scrollTo = geometry(rail, last);
    vi.spyOn(first, "getBoundingClientRect").mockImplementation(
      () => new DOMRect(-rail.scrollLeft, 0, 44, 44),
    );
    act(() => first.focus({ preventScroll: true }));
    fireEvent.keyDown(first, { key: "End" });
    expect(document.activeElement).toBe(last);
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 192, behavior: "auto" });
    fireEvent.keyDown(last, { key: "Home" });
    expect(document.activeElement).toBe(first);
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: "auto" });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("explorar horizontalmente conserva seleção e não puxa a faixa de volta", () => {
    const onSelect = vi.fn();
    render(<Harness onSelect={onSelect} />);
    const rail = screen.getByTestId("primary") as HTMLDivElement;
    const scrollTo = geometry(
      rail,
      screen.getByRole("button", { name: "Conveniência" }) as HTMLButtonElement,
    );
    rail.scrollLeft = 250;
    fireEvent.scroll(rail);
    expect(rail.scrollLeft).toBe(250);
    expect(scrollTo).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
    expect(
      screen
        .getByRole("button", { name: "Destaques" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("remove a indicação de continuidade quando o conteúdo passa a caber", () => {
    const rail = document.createElement("div");
    Object.defineProperties(rail, {
      clientWidth: { configurable: true, value: 200 },
      scrollWidth: { configurable: true, value: 600 },
    });
    const { result } = renderHook(() =>
      useCatalogCategoryRail({
        railRef: { current: rail },
        activeKey: "highlights",
        expanded: false,
        visible: true,
        items: categories,
      }),
    );
    expect(result.current.style.maskImage).toContain("transparent");
    Object.defineProperty(rail, "clientWidth", {
      configurable: true,
      value: 600,
    });
    fireEvent.resize(window);
    expect(result.current.style.maskImage).toBeUndefined();
  });

  it("remove observadores ao ocultar e mantém a seleção quando a faixa volta", () => {
    const view = render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Conveniência" }));
    view.rerender(<Harness visible={false} />);
    expect(
      observers.every((observer) => observer.disconnect.mock.calls.length > 0),
    ).toBe(true);
    view.rerender(<Harness />);
    expect(
      screen
        .getByRole("button", { name: "Conveniência" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
});
