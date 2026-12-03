// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { OwnerFirstSaleSetup } from "./OwnerFirstSaleSetup";

const transport = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("convex/react", () => ({ useQuery: () => transport.read(), useMutation: () => transport.write }));
const scope = { credential: "a".repeat(64), unit: "matriz" };
const ready = {
  company: true, catalog: true, payments: true, equipment: true, team: true, schedule: true,
  prices: true, recipe: true, costs: true, commissions: true, inventory: true,
};
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("DEC-ERP-727 abre a ação real do passo pendente e só habilita a simulação após o inventário", async () => {
  const openDestination = vi.fn();
  transport.read.mockReturnValue({ checks: { ...ready, inventory: false }, rehearsalAt: null });
  const view = render(<OwnerFirstSaleSetup scope={scope} openDestination={openDestination} />);
  expect(screen.getAllByText(/Pendente/)).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Abrir inventário inicial" }));
  expect(openDestination).toHaveBeenCalledWith("inventory");
  const simulation = within(screen.getByRole("region", { name: "7. Teste da Primeira Venda" }));
  fireEvent.click(simulation.getByRole("button", { name: "7. Teste da Primeira Venda" }));
  expect(simulation.getByRole<HTMLButtonElement>("button", { name: "Iniciar simulação" }).disabled).toBe(true);
  transport.read.mockReturnValue({ checks: ready, rehearsalAt: null });
  view.rerender(<OwnerFirstSaleSetup scope={scope} openDestination={openDestination} />);
  fireEvent.click(simulation.getByRole("button", { name: "Iniciar simulação" }));
  for (const name of ["Enviar para preparo", "Enviar para conferência", "Liberar para retirada", "Confirmar pagamento"]) {
    fireEvent.click(simulation.getByRole("button", { name }));
  }
  expect(transport.write).not.toHaveBeenCalled();
  transport.write.mockResolvedValue(1);
  fireEvent.click(simulation.getByRole("button", { name: "Concluir simulação" }));
  await waitFor(() => expect(simulation.getByText("Simulação concluída nesta unidade.")).toBeTruthy());
  expect(transport.write).toHaveBeenCalledExactlyOnceWith(scope);
});
