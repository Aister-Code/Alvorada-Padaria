// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { OperatorContext } from "@/auth/sessionCredential";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { OperationalHelpSearch } from "./OperationalHelpSearch";

const reads = vi.hoisted(() => vi.fn());
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : reads(getFunctionName(ref), args),
}));
vi.mock("../../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: vi.fn() }),
}));

afterEach(cleanup);

it.each([["caixa", true], ["proprietaria", true], ["atendente", false]] as const)(
  "DEC-ERP-713 encontra Equipamentos do turno para %s conforme autorização",
  (role, allowed) => {
    reads.mockReset();
    render(<OperatorContext.Provider value={{
      operator: { operatorId: "1", name: "Operador", role, units: ["matriz"] },
      ready: true, credential: "teste", login: vi.fn(), logout: vi.fn(),
    }}>
      <OperationalNavigationContext.Provider value={{ page: "dashboard", navigate: vi.fn() }}>
        <OperationalHelpSearch unit="matriz" />
      </OperationalNavigationContext.Provider>
    </OperatorContext.Provider>);
    fireEvent.click(screen.getByRole("button", { name: "Busca geral" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "equipamentos do turno" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar opções" }));
    const result = screen.queryByRole("button", { name: "Abrir Equipamentos do turno" });
    expect(Boolean(result)).toBe(allowed);
    if (result) {
      fireEvent.click(result);
      expect(screen.getByRole("dialog", { name: "Equipamentos do turno" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Impressoras" })).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Fundo de troco" })).toBeNull();
    }
  },
);

it.each([["gerente", true], ["proprietaria", true], ["atendente", false]] as const)(
  "DEC-CATALOGO-710 a busca abre diretamente Prazos por etapa para %s quando autorizado",
  (role, permitted) => {
    reads.mockClear().mockImplementation(name => name === "operations/deliveryEstimates:settings"
      ? { version: 0, periods: [], categories: [], products: [], rules: { categories: [], products: [], minutesPerQueuedOrder: 2 } }
      : undefined);
    const openReceivingSettings = vi.fn();
    render(<OperatorContext.Provider value={{
      operator: { operatorId: "1", name: "Operador", role, units: ["matriz"] },
      ready: true, credential: "teste", login: vi.fn(), logout: vi.fn(),
    }}>
      <OperationalNavigationContext.Provider value={{ page: "dashboard", navigate: vi.fn(), openReceivingSettings }}>
        <OperationalHelpSearch unit="matriz" />
      </OperationalNavigationContext.Provider>
    </OperatorContext.Provider>);
    fireEvent.click(screen.getByRole("button", { name: "Busca geral" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "prazos por etapa" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar opções" }));
    const result = screen.queryByRole("button", { name: "Abrir Configurar prazos por etapa e previsão no carrinho" });
    expect(Boolean(result)).toBe(permitted);
    if (result) {
      expect(reads).not.toHaveBeenCalled();
      fireEvent.click(result);
      expect(screen.getByRole("dialog", { name: "Prazos por etapa" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Salvar prazos" })).toBeTruthy();
      expect(screen.queryByRole("searchbox")).toBeNull();
      expect(reads).toHaveBeenCalledWith("operations/deliveryEstimates:settings", { unit: "matriz", credential: "teste" });
    }
    expect(openReceivingSettings).not.toHaveBeenCalled();
  },
);

it.each([["gerente", true], ["proprietaria", true], ["atendente", false]] as const)(
  "encontra a Escala no acesso %s e mantém a administração técnica fora da busca",
  (role, canManage) => {
    const openTeam = vi.fn();
    render(<OperatorContext.Provider value={{
      operator: { operatorId: "1", name: "Operador", role, units: ["matriz"] },
      ready: true, credential: "teste", login: vi.fn(), logout: vi.fn(),
    }}>
      <OperationalNavigationContext.Provider value={{ page: "dashboard", navigate: vi.fn(), openTeam }}>
        <OperationalHelpSearch unit="matriz" />
      </OperationalNavigationContext.Provider>
    </OperatorContext.Provider>);
    fireEvent.click(screen.getByRole("button", { name: "Busca geral" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "administração técnica rondonia" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar opções" }));
    expect(screen.queryByRole("button", { name: /RondonIA/i })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "escala" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar opções" }));
    const match = screen.queryByRole("button", { name: "Abrir Escala de colaboradores" });
    expect(Boolean(match)).toBe(canManage);
    if (match) fireEvent.click(match);
    if (canManage) expect(openTeam).toHaveBeenCalledWith("matriz", "schedule");
  },
);
it.each([false, true])("foca o campo ao abrir e reabrir a busca (rótulo visível: %s)", (showLabel) => {
  render(<OperatorContext.Provider value={{
    operator: { operatorId: "1", name: "Operador", role: "caixa", units: ["matriz"] },
    ready: true, credential: "teste", login: vi.fn(), logout: vi.fn(),
  }}>
    <OperationalNavigationContext.Provider value={{ page: "dashboard", navigate: vi.fn() }}>
      <OperationalHelpSearch unit="matriz" showLabel={showLabel} />
    </OperationalNavigationContext.Provider>
  </OperatorContext.Provider>);

  const trigger = screen.getByRole("button", { name: "Busca geral" });
  trigger.focus();
  fireEvent.click(trigger);
  expect(document.activeElement).toBe(screen.getByRole("searchbox"));
  fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Escape" });
  expect(screen.queryByRole("searchbox")).toBeNull();

  fireEvent.click(trigger);
  expect(document.activeElement).toBe(screen.getByRole("searchbox"));
});

it.each([["caixa", true], ["atendente", false]] as const)("limita o atalho de maquineta ao perfil %s", (role, permitted) => {
  const openCashSection = vi.fn();
  render(<OperatorContext.Provider value={{
    operator: { operatorId: "1", name: "Operador", role, units: ["matriz"] },
    ready: true, credential: "teste", login: vi.fn(), logout: vi.fn(),
  }}>
    <OperationalNavigationContext.Provider value={{ page: "dashboard", navigate: vi.fn(), openCashSection }}>
      <OperationalHelpSearch unit="matriz" />
    </OperationalNavigationContext.Provider>
  </OperatorContext.Provider>);
  fireEvent.click(screen.getByRole("button", { name: "Busca geral" }));
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "a maquininha não aparece" } });
  fireEvent.click(screen.getByRole("button", { name: "Buscar opções" }));
  const entry = screen.queryByRole("button", { name: "Abrir Vincular maquineta ao entregador" });
  expect(Boolean(entry)).toBe(permitted);
  if (entry) {
    fireEvent.click(entry);
    expect(openCashSection).toHaveBeenCalledWith("matriz", "expedition");
  }
});

it.each([["gerente", false], ["proprietaria", false], ["producao", true]] as const)(
  "DEC685 limita o resultado de busca que abre a fila de Produção no perfil %s",
  (role, sector) => {
    const navigate = vi.fn();
    render(<OperatorContext.Provider value={{
      operator: { operatorId: "1", name: "Operador", role, units: ["matriz"] },
      ready: true, credential: "teste", login: vi.fn(), logout: vi.fn(),
    }}>
      <OperationalNavigationContext.Provider value={{ page: "dashboard", navigate }}>
        <OperationalHelpSearch unit="matriz" />
      </OperationalNavigationContext.Provider>
    </OperatorContext.Provider>);
    fireEvent.click(screen.getByRole("button", { name: "Busca geral" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "personalizações cozinha" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar opções" }));
    const entry = screen.queryByRole("button", { name: "Abrir Ver itens e personalizações" });
    expect(Boolean(entry)).toBe(sector);
    if (entry) {
      fireEvent.click(entry);
      expect(navigate).toHaveBeenCalledWith("producao");
    }
  },
);
