// @vitest-environment jsdom
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
  act,
} from "@testing-library/react";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { CorrectionCoverage } from "./CorrectionCoverage";
const transport = vi.hoisted(() => ({ write: vi.fn(), nonce: 0 }));
vi.mock("convex/react", () => ({
  useQuery: () => ({
    people: [
      { id: "primary", name: "Rafael", active: true, stations: ["pizzas"] },
      { id: "one", name: "Bruno", active: true, stations: ["pizzas"] },
      { id: "two", name: "Luiza", active: true, stations: ["pizzas"] },
      {
        id: "other",
        name: "Outro posto",
        active: true,
        stations: ["separacao"],
      },
      { id: "inactive", name: "Inativo", active: false, stations: ["pizzas"] },
    ],
    rows: [],
  }),
}));
vi.mock("@/pages/clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (_: unknown, args: unknown) => transport.write(args),
  }),
  clientRequestId: () => String(++transport.nonce).padStart(64, "0"),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
beforeEach(() => {
  vi.clearAllMocks();
  transport.nonce = 0;
});
afterEach(cleanup);
it("não presume disponibilidade; somente habilitados ativos podem ser substitutos e o envio é único", async () => {
  let resolve!: () => void;
  transport.write.mockImplementation(
    () =>
      new Promise<void>((done) => {
        resolve = done;
      }),
  );
  render(<CorrectionCoverage credential="sessao-gerencia" unit="matriz" />);
  fireEvent.change(
    screen.getByRole("combobox", { name: "Colaborador da correção" }),
    { target: { value: "primary" } },
  );
  expect(
    (
      screen.getByRole("combobox", {
        name: "Disponibilidade para correção",
      }) as HTMLSelectElement
    ).value,
  ).toBe("");
  expect(
    (screen.getByRole("button", { name: "Salvar" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  expect(transport.write).not.toHaveBeenCalled();
  fireEvent.change(
    screen.getByRole("combobox", { name: "Disponibilidade para correção" }),
    { target: { value: "no" } },
  );
  expect(screen.queryByRole("checkbox", { name: "Outro posto" })).toBeNull();
  expect(screen.queryByRole("checkbox", { name: "Inativo" })).toBeNull();
  fireEvent.click(screen.getByRole("checkbox", { name: "Bruno" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Luiza" }));
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  fireEvent.click(screen.getByRole("button", { name: "Salvando…" }));
  expect(transport.write).toHaveBeenCalledOnce();
  expect(transport.write).toHaveBeenCalledWith(
    expect.objectContaining({
      credential: "sessao-gerencia",
      unit: "matriz",
      operatorRef: "primary",
      station: "pizzas",
      available: false,
      substituteIds: ["one", "two"],
      expectedVersion: 0,
    }),
  );
  await act(async () => resolve());
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Salvar" })).toBeTruthy(),
  );
});
