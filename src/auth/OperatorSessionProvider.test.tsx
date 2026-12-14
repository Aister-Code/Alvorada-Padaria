// @vitest-environment jsdom
import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { OperatorSessionProvider } from "./OperatorSessionProvider";
import { useOperatorAccess } from "./sessionCredential";
import { useContext } from "react";
import App from "../App";
import {
  operatorSessionStorageKey,
  OperatorDelegationContext,
  readDelegatedSelection,
  writeDelegatedSelection,
  saveOperatorCredential,
} from "./sessionCredential";

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  mutation: vi.fn(),
  acknowledgeNotification: vi.fn(),
}));
vi.mock("@/components/providers/default.tsx", () => ({
  DefaultProviders: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/pages/dashboard/page.tsx", () => ({
  default: ({
    operator,
    onNavigate,
  }: {
    operator: { name: string };
    onNavigate: (page: string) => void;
  }) => (
    <>
      <p>{operator.name}</p>
      <button onClick={() => onNavigate("caixa")}>Abrir caixa teste</button>
    </>
  ),
}));
vi.mock("@/pages/caixa/page.tsx", () => ({
  default: () => <p>Caixa teste aberto</p>,
}));
vi.mock("@/pages/login/page.tsx", () => ({
  default: () => <p>Login teste</p>,
}));
vi.mock("@/pages/auth/Callback.tsx", () => ({ default: () => null }));
vi.mock("@/pages/dashboard/usuarios/page.tsx", () => ({ default: () => null }));
vi.mock("@/pages/venda/page.tsx", () => ({ default: () => null }));
vi.mock("@/pages/admin/page.tsx", () => ({ default: () => null }));
vi.mock("@/pages/acompanhamento/page.tsx", () => ({ default: () => null }));
vi.mock("@/pages/NotFound.tsx", () => ({ default: () => null }));
vi.mock("@/pages/whatsapp/page.tsx", () => ({ default: () => null }));
vi.mock("@/pages/catalog/page.tsx", () => ({
  default: () => null,
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button type="button" onClick={onClose}>Fechar painel</button>
  ),
}));
const emptyRows: never[] = [];
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    const name = getFunctionName(ref);
    if (name === "auth/sessions:read") return mocks.query(ref, args);
    if (args !== "skip" && (
      name === "administration/central:notificationSnapshot" ||
      name === "operations/dineIn:inbox"
    )) return emptyRows;
    return undefined;
  },
  useMutation: () => mocks.acknowledgeNotification,
  useQueries: () => ({}),
  usePaginatedQuery: () => ({ results: [], status: "Exhausted", loadMore: vi.fn() }),
}));
vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    mutation = mocks.mutation;
  },
}));
const credential = "a".repeat(64);
const serverSession = () => ({
  createdAt: Date.now(),
  expiresAt: Date.now() + 12 * 60 * 60 * 1000,
  operator: {
    operatorId: "010",
    name: "Gerente servidor",
    role: "gerente",
    units: ["matriz"],
  },
});
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllMocks();
  mocks.query.mockReturnValue(undefined);
  mocks.mutation.mockResolvedValue({ success: true });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
const mount = () =>
  renderHook(() => useOperatorAccess(), { wrapper: OperatorSessionProvider });

it("DEC608 mantém a representação ao remontar a mesma aba e a encerra ao voltar", async () => {
  saveOperatorCredential(localStorage, credential);
  let delegatedCredential = "";
  mocks.mutation.mockImplementation(async (_ref, args) => {
    if (args.delegatedCredential) delegatedCredential = args.delegatedCredential;
    return { success: true };
  });
  mocks.query.mockImplementation((_ref, args) =>
    args === "skip" ? undefined : args.credential === delegatedCredential ? {
      ...serverSession(),
      operator: { operatorId: "027", name: "Entregador", role: "delivery", units: ["matriz"] },
      delegation: { actorName: "Gerente servidor", unit: "matriz", access: "Operar" },
    } : serverSession());
  const mountTab = () => renderHook(() => ({
    operator: useOperatorAccess(),
    delegation: useContext(OperatorDelegationContext)!,
  }), { wrapper: OperatorSessionProvider });
  const first = mountTab();
  await act(() => first.result.current.delegation.start("matriz", "courier" as never));
  expect(readDelegatedSelection()).toEqual({ owner: credential, credential: delegatedCredential });
  first.unmount();
  const reloaded = mountTab();
  expect(reloaded.result.current.operator.operator?.name).toBe("Entregador");
  expect(mocks.query.mock.calls.some(([, args]) =>
    args.credential === delegatedCredential && args.parentCredential === credential)).toBe(true);
  await act(() => reloaded.result.current.delegation.stop());
  expect(readDelegatedSelection()).toBeNull();
  expect(reloaded.result.current.operator.operator?.role).toBe("gerente");
});

it("DEC608 descarta a representação recusada pelo servidor ao recarregar", async () => {
  const token = "b".repeat(64);
  saveOperatorCredential(localStorage, credential);
  writeDelegatedSelection({ owner: credential, credential: token });
  mocks.query.mockImplementation((_ref, args) => args.credential === token ? null : serverSession());
  const { result } = mount();
  await waitFor(() => expect(readDelegatedSelection()).toBeNull());
  expect(result.current.operator?.role).toBe("gerente");
});

describe("DEC-CATALOGO-239: restauração e saída do colaborador", () => {
  it("troca de colaborador em outra aba volta ao próprio painel sem herdar a área anterior", () => {
    saveOperatorCredential(localStorage, credential);
    mocks.query.mockReturnValue(serverSession());
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir caixa teste" }));
    expect(screen.queryByText("Caixa teste aberto")).not.toBeNull();
    mocks.query.mockReturnValue({
      ...serverSession(),
      operator: {
        operatorId: "011",
        name: "Atendente servidor",
        role: "atendente",
        units: ["matriz"],
      },
    });
    act(() => {
      saveOperatorCredential(localStorage, "b".repeat(64));
      window.dispatchEvent(
        new StorageEvent("storage", { key: operatorSessionStorageKey }),
      );
    });
    expect(screen.queryByText("Atendente servidor")).not.toBeNull();
    expect(screen.queryByText("Caixa teste aberto")).toBeNull();
  });
  it("revogação confirmada limpa memória mesmo quando o armazenamento bloqueia a remoção", async () => {
    saveOperatorCredential(localStorage, credential);
    mocks.query.mockReturnValue(serverSession());
    const { result } = mount();
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw Error("blocked");
    });
    await act(async () => {
      await result.current.logout();
    });
    expect(result.current.operator).toBeNull();
    expect(result.current.credential).toBeNull();
  });
  it("ignora identidade local antiga e não restaura acesso por role/ID", () => {
    localStorage.setItem(
      operatorSessionStorageKey,
      JSON.stringify({
        operatorId: "010",
        name: "Falso",
        role: "gerente",
        units: ["*"],
      }),
    );
    const { result } = mount();
    expect(result.current.operator).toBeNull();
    expect(result.current.credential).toBeNull();
    expect(mocks.query.mock.calls.at(-1)?.[1]).toBe("skip");
  });
  it("aguarda servidor e não apresenta acesso enquanto a sessão está em validação", () => {
    saveOperatorCredential(localStorage, credential);
    const { result } = mount();
    expect(result.current.ready).toBe(false);
    expect(result.current.operator).toBeNull();
  });
  it("usa somente perfil/unidades confirmados pelo servidor", () => {
    localStorage.setItem(
      operatorSessionStorageKey,
      JSON.stringify({
        version: 1,
        credential,
        role: "superadmin",
        units: ["*"],
      }),
    );
    const session = serverSession();
    mocks.query.mockReturnValue(session);
    const { result } = mount();
    expect(result.current.operator).toEqual(session.operator);
    expect(mocks.query.mock.calls.at(-1)?.[1]).toEqual({ credential });
  });
  it("sessão recusada limpa vínculo local sem mexer no cadastro do cliente", async () => {
    saveOperatorCredential(localStorage, credential);
    localStorage.setItem("alvorada_catalog_customer_context", "preserved");
    mocks.query.mockReturnValue(null);
    const { result } = mount();
    await waitFor(() => expect(result.current.credential).toBeNull());
    expect(localStorage.getItem(operatorSessionStorageKey)).toBeNull();
    expect(localStorage.getItem("alvorada_catalog_customer_context")).toBe(
      "preserved",
    );
  });
  it("atingir validade encerra acesso; remontar antes disso mantém o mesmo prazo", () => {
    vi.useFakeTimers();
    const session = serverSession();
    mocks.query.mockReturnValue(session);
    saveOperatorCredential(localStorage, credential);
    const first = mount();
    first.unmount();
    const second = mount();
    act(() => {
      vi.advanceTimersByTime(12 * 60 * 60 * 1000 - 1);
    });
    expect(second.result.current.operator).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(second.result.current.credential).toBeNull();
  });
  it("Sair aguarda confirmação da revogação e depois limpa somente a sessão", async () => {
    saveOperatorCredential(localStorage, credential);
    mocks.query.mockReturnValue(serverSession());
    let finish!: () => void;
    mocks.mutation.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    const { result } = mount();
    let pending!: Promise<void>;
    act(() => {
      pending = result.current.logout();
    });
    expect(result.current.credential).toBe(credential);
    await act(async () => {
      finish();
      await pending;
    });
    expect(result.current.credential).toBeNull();
    expect(mocks.mutation.mock.calls[0][1]).toEqual({ credential });
  });
  it("falha ao revogar conserva vínculo para repetir a saída", async () => {
    saveOperatorCredential(localStorage, credential);
    mocks.query.mockReturnValue(serverSession());
    mocks.mutation.mockRejectedValue(Error("offline"));
    const { result } = mount();
    await act(async () => {
      await expect(result.current.logout()).rejects.toThrow("offline");
    });
    expect(result.current.credential).toBe(credential);
    expect(localStorage.getItem(operatorSessionStorageKey)).not.toBeNull();
  });
  it("saída em outra aba remove acesso desta aba", () => {
    saveOperatorCredential(localStorage, credential);
    mocks.query.mockReturnValue(serverSession());
    const { result } = mount();
    act(() => {
      localStorage.removeItem(operatorSessionStorageKey);
      window.dispatchEvent(
        new StorageEvent("storage", { key: operatorSessionStorageKey }),
      );
    });
    expect(result.current.operator).toBeNull();
  });
  it("resposta de saída antiga não apaga novo login", async () => {
    saveOperatorCredential(localStorage, credential);
    mocks.query.mockReturnValue(serverSession());
    let finish!: () => void;
    mocks.mutation.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    const { result } = mount();
    let pending!: Promise<void>;
    act(() => {
      pending = result.current.logout();
    });
    const next = "b".repeat(64);
    act(() => {
      result.current.login(next);
    });
    await act(async () => {
      finish();
      await pending;
    });
    expect(result.current.credential).toBe(next);
    expect(
      JSON.parse(localStorage.getItem(operatorSessionStorageKey)!).credential,
    ).toBe(next);
  });
});
