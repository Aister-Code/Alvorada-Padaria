// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { PendingEntry } from "@/convex/administration/pendingQueue";
import { PendingCatalogResolution } from "./PendingCatalogResolution";

const query = vi.hoisted(() => vi.fn());
vi.mock("convex/react", () => ({ useQuery: query }));
vi.mock("./ManagerIssueDetail", () => ({
  ManagerIssueDetail: () => <p>Revisão técnica</p>,
}));
vi.mock("./ProductReviewWorkspace", () => ({
  ProductReviewWorkspace: ({ initialProductId, inline }: { initialProductId: string; inline: boolean }) =>
    <p>{inline ? "Cadastro na ficha" : "Cadastro separado"} · {initialProductId}</p>,
}));
afterEach(() => {
  cleanup();
  query.mockReset();
});

it("DEC-ERP-716 abre a revisão completa do produto exato a partir da pendência de foto e disponibilidade", () => {
  query.mockImplementation((_ref, args) => args === "skip" ? undefined : [
    { productId: "water", source: "catalog", type: "disponibilidade", status: "open" },
    { productId: "water", source: "catalog", type: "fotos", status: "open" },
  ]);
  render(<PendingCatalogResolution
    entry={{ originKeys: ["water:availability", "water:photo"] } as PendingEntry}
    scope={{ credential: "test", unit: "matriz" }} onClose={vi.fn()} onBusyChange={vi.fn()} />);
  expect(screen.getByText("Cadastro na ficha · water")).toBeTruthy();
  expect(screen.queryByText("Revisão técnica")).toBeNull();
});
