// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  OperationalRequestFilters,
  type RequestQueueSelection,
} from "./OperationalRequestFilters";
vi.mock("convex/react", () => ({
  useQuery: () => [{ id: "ruth", name: "Ruth", code: "001" }],
}));
afterEach(cleanup);
const selection: RequestQueueSelection = {
  unit: "matriz",
  sector: "Delivery",
  view: "sector",
  urgent: false,
  filters: {},
};
const props = {
  id: "filters",
  credential: "fixture",
  units: ["matriz", "filial-1"],
  moduleSector: "Delivery",
  canSeeSector: true,
  status: "closed" as const,
  selection,
  defaults: selection,
};
it("DEC629 mantém Tipo e refinamentos no rascunho até aplicar tudo junto", () => {
  const apply = vi.fn();
  render(<OperationalRequestFilters {...props} onApply={apply} />);
  fireEvent.change(screen.getByLabelText("Tipo"), {
    target: { value: "correction" },
  });
  fireEvent.change(screen.getByLabelText("Etapa do pedido"), {
    target: { value: "Prontos" },
  });
  fireEvent.change(screen.getByLabelText("Período"), {
    target: { value: "custom" },
  });
  fireEvent.change(screen.getByLabelText("De"), {
    target: { value: "2026-11-01" },
  });
  fireEvent.change(screen.getByLabelText("Até"), {
    target: { value: "2026-11-18" },
  });
  expect(screen.queryByLabelText("Participação")).toBeNull();
  fireEvent.change(screen.getByLabelText("Colaborador"), {
    target: { value: "ruth" },
  });
  fireEvent.change(screen.getByLabelText("Participação"), {
    target: { value: "owner" },
  });
  expect(apply).not.toHaveBeenCalled();
  fireEvent.submit(
    screen.getByRole("form", { name: "Filtros das pendências" }),
  );
  expect(apply).toHaveBeenCalledWith(
    expect.objectContaining({
      type: "correction",
      period: "custom",
      personLabel: "Ruth",
      filters: {
        stage: "Prontos",
        from: "2026-11-01",
        through: "2026-11-18",
        person: "ruth",
        role: "owner",
      },
    }),
  );
  expect(screen.queryByLabelText("Prioridade")).toBeNull();
});
it("DEC629 rejeita datas invertidas e Limpar também exige aplicação explícita", () => {
  const apply = vi.fn();
  render(
    <OperationalRequestFilters
      {...props}
      selection={{ ...selection, type: "refund", urgent: true }}
      onApply={apply}
    />,
  );
  fireEvent.change(screen.getByLabelText("Período"), {
    target: { value: "custom" },
  });
  fireEvent.change(screen.getByLabelText("De"), {
    target: { value: "2026-11-18" },
  });
  fireEvent.change(screen.getByLabelText("Até"), {
    target: { value: "2026-11-01" },
  });
  fireEvent.submit(screen.getByRole("form"));
  expect(screen.getByRole("alert").textContent).toContain("data final");
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
  expect(apply).not.toHaveBeenCalled();
  fireEvent.submit(screen.getByRole("form"));
  expect(apply).toHaveBeenCalledWith(
    expect.objectContaining({
      type: "all",
      period: "all",
      urgent: false,
      filters: {},
    }),
  );
});
it("DEC629 oculta escolhas indisponíveis e não amplia o setor ou a visão do colaborador", () => {
  const apply = vi.fn();
  render(
    <OperationalRequestFilters
      {...props}
      units={["matriz"]}
      canSeeSector={false}
      status="active"
      onApply={apply}
    />,
  );
  expect(screen.queryByRole("button", { name: "Do setor" })).toBeNull();
  expect(screen.queryByLabelText("Unidade")).toBeNull();
  expect(screen.queryByLabelText("Setor")).toBeNull();
  expect(screen.queryByLabelText("Resultado")).toBeNull();
  fireEvent.submit(screen.getByRole("form"));
  expect(apply).toHaveBeenCalledWith(
    expect.objectContaining({ view: "mine", sector: "Delivery" }),
  );
});
it("DEC629 trocar unidade descarta colaborador anterior; trocar setor descarta etapa anterior", () => {
  const apply = vi.fn();
  render(
    <OperationalRequestFilters
      {...props}
      moduleSector={undefined}
      selection={{
        ...selection,
        filters: { person: "ruth" as never, role: "owner", stage: "Prontos" },
      }}
      onApply={apply}
    />,
  );
  fireEvent.change(screen.getByLabelText("Unidade"), {
    target: { value: "filial-1" },
  });
  expect(screen.queryByLabelText("Participação")).toBeNull();
  fireEvent.change(screen.getByLabelText("Setor"), {
    target: { value: "Caixa" },
  });
  fireEvent.submit(screen.getByRole("form"));
  expect(apply).toHaveBeenCalledWith(
    expect.objectContaining({
      unit: "filial-1",
      sector: "Caixa",
      filters: { person: undefined, role: undefined, stage: undefined },
    }),
  );
});
