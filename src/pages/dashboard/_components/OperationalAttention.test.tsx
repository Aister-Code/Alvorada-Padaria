// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useMemo } from "react";
import {
  attentionLevel,
  OperationalAttentionProvider,
  OperationalAttentionSource,
  type OperationalAttentionItem,
} from "./OperationalAttention";
import { OperationalAppearanceMenu } from "./OperationalAppearanceMenu";
import { OperationalViewport } from "./OperationalViewport";
vi.mock("@/components/providers/operatorAppearance", () => ({
  useOperatorAppearance: () => null,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const open = vi.fn();
const urgent: OperationalAttentionItem = {
  key: "request:financial",
  fingerprint: "1",
  level: "urgent",
  title: "Ajuste financeiro",
  open,
};
const pending: OperationalAttentionItem = {
  key: "task:correction",
  fingerprint: "1",
  level: "pending",
  title: "Corrigir bebida",
  open,
};
const info: OperationalAttentionItem = {
  key: "result:reply",
  fingerprint: "1",
  level: "informative",
  title: "Resultado recebido",
  open,
};
function Fixture({ items }: { items: OperationalAttentionItem[] }) {
  const entries = useMemo(() => items, [items]);
  return (
    <OperationalAttentionProvider>
      <OperationalViewport
        notice={<OperationalAttentionSource items={entries} />}
      >
        <OperationalAppearanceMenu title="Menu do teste" />
        <input aria-label="Rascunho" defaultValue="15 pães" />
      </OperationalViewport>
    </OperationalAttentionProvider>
  );
}
it("classifica urgência por autorização financeira factual, nunca por palavras ou prioridade genérica", () => {
  const entry = {
    key: "m1",
    fingerprint: "1",
    title: "URGENTE CPF desconto",
    sender: "Ana",
    date: "2026-10-23T12:00:00Z",
    kind: "request" as const,
    area: "pedidos" as const,
    acknowledged: false,
    requiresAuthorization: true,
    priority: 0,
  };
  expect(attentionLevel(entry)).toBe("pending");
  expect(attentionLevel({ ...entry, financialAuthorization: true })).toBe(
    "urgent",
  );
  expect(
    attentionLevel({
      ...entry,
      requiresAuthorization: false,
      financialAuthorization: true,
      kind: "result",
    }),
  ).toBe("informative");
  expect(
    attentionLevel({
      ...entry,
      kind: "notice",
      requiresAuthorization: false,
      conferenceDifference: true,
    }),
  ).toBe("pending");
});
it.each([false, true])(
  "recolher mantém sinal, acesso e rascunho; remover a ocorrência real elimina o sinal, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const { rerender } = render(<Fixture items={[urgent, pending, info]} />);
    expect(screen.getByLabelText("Urgente: há assuntos no menu")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Recolher avisos para o menu" }),
    );
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(open).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Urgente: há assuntos no menu")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Menu do teste" }));
    const menu = screen.getByLabelText("Pendências e avisos");
    fireEvent.click(within(menu).getByRole("button", { name: "Pendente" }));
    expect(
      within(menu).getByRole("button", { name: /Pendente · Corrigir bebida/ }),
    ).toBeTruthy();
    fireEvent.click(within(menu).getByRole("button", { name: "Urgente" }));
    fireEvent.click(
      within(menu).getByRole("button", { name: /Urgente · Ajuste financeiro/ }),
    );
    expect(open).toHaveBeenCalledOnce();
    expect(screen.queryByLabelText("Pendências e avisos")).toBeNull();
    expect(
      (screen.getByRole("textbox", { name: "Rascunho" }) as HTMLInputElement)
        .value,
    ).toBe("15 pães");
    rerender(<Fixture items={[pending, info]} />);
    expect(screen.getByLabelText("Pendente: há assuntos no menu")).toBeTruthy();
    rerender(<Fixture items={[info]} />);
    expect(
      screen.getByLabelText("Informativo: há assuntos no menu"),
    ).toBeTruthy();
    rerender(<Fixture items={[]} />);
    expect(screen.queryByLabelText(/há assuntos no menu/)).toBeNull();
    document.documentElement.classList.remove("dark");
  },
);
it("atualização factual reaparece sem concluir nem autorizar a ocorrência anterior", () => {
  const { rerender } = render(<Fixture items={[pending]} />);
  fireEvent.click(
    screen.getByRole("button", { name: "Recolher avisos para o menu" }),
  );
  rerender(<Fixture items={[{ ...pending, fingerprint: "2" }]} />);
  expect(
    screen.getByRole("button", { name: /Pendente · Corrigir bebida/ }),
  ).toBeTruthy();
  expect(open).not.toHaveBeenCalled();
});

it.each([false, true])(
  "DEC519 reúne fontes em uma tarja com destinos independentes e recolhe só a apresentação, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const correct = vi.fn();
    const correction: OperationalAttentionItem = {
      ...pending,
      key: "corrections:matriz",
      group: "correction",
      count: 2,
      title: "2 pedidos",
      actionLabel: "A corrigir, 2 pedidos",
      open: correct,
    };
    const show = (rows: OperationalAttentionItem[]) => (
      <OperationalAttentionProvider>
        <OperationalViewport
          notice={
            <>
              <OperationalAttentionSource items={[urgent]} />
              <OperationalAttentionSource items={rows} />
            </>
          }
        >
          <OperationalAppearanceMenu title="Menu do teste" />
          <input aria-label="Rascunho" defaultValue="15 pães" />
        </OperationalViewport>
      </OperationalAttentionProvider>
    );
    const view = render(show([correction]));
    expect(screen.getAllByRole("complementary")).toHaveLength(1);
    expect(
      screen.getAllByRole("button", { name: "Recolher avisos para o menu" }),
    ).toHaveLength(1);
    expect(screen.getByText("Urgente · 1")).toBeTruthy();
    expect(screen.getByText("A corrigir · 2")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "A corrigir, 2 pedidos" }),
    );
    expect(correct).toHaveBeenCalledOnce();
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Recolher avisos para o menu" }),
    );
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(screen.getByLabelText("Urgente: há assuntos no menu")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Menu do teste" }));
    fireEvent.click(screen.getByRole("button", { name: "A corrigir" }));
    expect(
      screen.getByRole("button", { name: "A corrigir · 2 pedidos" }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "A corrigir · 2 pedidos" }),
    );
    expect(correct).toHaveBeenCalledTimes(2);
    view.rerender(show([{ ...correction, fingerprint: "2", pulse: true }]));
    expect(screen.getByText("A corrigir · 2")).toBeTruthy();
    expect(screen.queryByText("Urgente · 1")).toBeNull();
    expect(
      (screen.getByRole("textbox", { name: "Rascunho" }) as HTMLInputElement)
        .value,
    ).toBe("15 pães");
    view.rerender(show([{ ...correction, count: 0 }]));
    expect(screen.queryByText("A corrigir · 0")).toBeNull();
    expect(screen.queryByRole("complementary")).toBeNull();
    document.documentElement.classList.remove("dark");
  },
);

it("DEC519 permite escolher entre urgências de fontes distintas sem executar uma ao abrir a lista", () => {
  const secondOpen = vi.fn();
  render(
    <Fixture
      items={[
        urgent,
        {
          ...urgent,
          key: "cancellation:2",
          title: "Cancelamento",
          open: secondOpen,
        },
      ]}
    />,
  );
  expect(screen.getByText("Urgente · 2")).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: /Urgente · Ajuste financeiro/ }),
  );
  const dialog = screen.getByRole("dialog", { name: "Urgente" });
  expect(open).not.toHaveBeenCalled();
  expect(secondOpen).not.toHaveBeenCalled();
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Urgente · Cancelamento" }),
  );
  expect(secondOpen).toHaveBeenCalledOnce();
  expect(screen.queryByRole("dialog", { name: "Urgente" })).toBeNull();
});
