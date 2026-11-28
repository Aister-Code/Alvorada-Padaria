// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { PendingCatalogResolution } from "./PendingCatalogResolution";
import type { PendingEntry } from "@/convex/administration/pendingQueue";
const transport = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
  useMutation:
    (ref: Parameters<typeof getFunctionName>[0]) => (args: unknown) =>
      transport.write(getFunctionName(ref), args),
}));
vi.mock("@/pages/catalog/page", () => ({
  CatalogReadingSurface: ({
    children,
  }: {
    children: import("react").ReactNode;
  }) => <div>{children}</div>,
  HeaderSurfaceCloseButton: () => null,
}));
const product = {
  _id: "water",
  name: "Água Mineral",
  documentKey: "CATALOG-ALVORADA:PRODUCT:BEB-004",
  categoryId: "category",
  origin: "revendido",
  description: "Água com gás",
  imageUrl: "/foto-antiga.jpg",
  active: true,
  featured: false,
  basePrice: 4,
  priceStatus: "confirmado",
  version: "1",
  hasOptions: false,
  options: [],
  source: "structured",
};
const issue = {
  key: "water:availability",
  type: "disponibilidade",
  source: "catalog",
  productId: "water",
  title: "Água Mineral",
  note: "Disponibilidade da Matriz pendente de conferência.",
  area: "catalogo",
  status: "open",
  priority: "review",
  version: 0,
  date: "2026-11-18",
  collaborator: "Ruth",
  collaboratorId: "1",
  groupKey: "water",
  reason: "",
  updatedAt: "",
  updatedByName: "",
};
const entry = {
  key: "issue:water:live",
  originKeys: [issue.key],
} as PendingEntry;
beforeEach(() => {
  vi.clearAllMocks();
  transport.write.mockResolvedValue(undefined);
  transport.read.mockImplementation((name) =>
    name === "catalog/managerIssues:detail"
      ? [
          issue,
          {
            ...issue,
            key: "water:photo",
            type: "fotos",
            recommendedImageUrl: "/catalog/bebidas/lote-295/lindagua-com-gas-500ml-foto-real-v1.jpg",
            note: "Conferir foto da água com gás",
          },
        ]
      : name === "catalog/products:listForManagement"
        ? [product]
        : name === "catalog/list:listCategories"
          ? [{ _id: "category", name: "Bebidas" }]
          : name === "catalog/products:availabilityForManagement"
            ? { fingerprint: "[]", activeCount: 0 }
            : [],
  );
  window.matchMedia = vi
    .fn()
    .mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
});
afterEach(cleanup);
it("DEC629 abre o produto exato dentro da ficha e só resolve depois de salvar a escolha na origem", async () => {
  const close = vi.fn();
  render(
    <PendingCatalogResolution
      entry={entry}
      scope={{ credential: "fixture", unit: "matriz" }}
      onClose={close}
      onBusyChange={vi.fn()}
    />,
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(
    screen.getByRole("textbox", { name: "Foto (URL)" }).getAttribute("value"),
  ).toBe("/foto-antiga.jpg");
  expect(screen.queryByRole("button", { name: "Ciente" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Salvar e resolver" }));
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain(
      "Confirme a disponibilidade",
    ),
  );
  expect(transport.write).not.toHaveBeenCalled();
  fireEvent.change(
    screen.getByRole("combobox", { name: "Disponibilidade na Matriz" }),
    { target: { value: "available" } },
  );
  fireEvent.click(screen.getByRole("button", { name: "Usar foto aprovada" }));
  fireEvent.click(screen.getByRole("button", { name: "Salvar e resolver" }));
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(transport.write.mock.calls.map((call) => call[0])).toEqual([
    "catalog/managerIssues:change",
    "catalog/products:editForManagement",
    "catalog/managerIssues:change",
  ]);
  expect(transport.write.mock.calls[1][1]).toMatchObject({
    productId: "water",
    expectedVersion: "1",
    imageUrl:
      "/catalog/bebidas/lote-295/lindagua-com-gas-500ml-foto-real-v1.jpg",
    availability: { available: true, expectedFingerprint: "[]" },
  });
  expect(transport.write.mock.calls[2][1]).toMatchObject({
    key: issue.key,
    expectedVersion: 1,
    status: "resolved",
  });
});
it("DEC629 falha na gravação não fecha nem conclui a revisão", async () => {
  transport.write.mockImplementation(async (name) => {
    if (name === "catalog/products:editForManagement")
      throw new Error("Falha ao salvar");
  });
  const close = vi.fn();
  render(
    <PendingCatalogResolution
      entry={entry}
      scope={{ credential: "fixture", unit: "matriz" }}
      onClose={close}
      onBusyChange={vi.fn()}
    />,
  );
  fireEvent.change(
    screen.getByRole("combobox", { name: "Disponibilidade na Matriz" }),
    { target: { value: "unavailable" } },
  );
  fireEvent.change(
    screen.getByRole("textbox", { name: "Motivo da indisponibilidade" }),
    { target: { value: "Sem estoque" } },
  );
  fireEvent.click(screen.getByRole("button", { name: "Salvar e resolver" }));
  await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
  expect(close).not.toHaveBeenCalled();
  expect(
    transport.write.mock.calls.filter((call) => call[1].status === "resolved"),
  ).toHaveLength(0);
  expect(screen.getByRole("textbox", { name: "Foto (URL)" })).toBeTruthy();
});
