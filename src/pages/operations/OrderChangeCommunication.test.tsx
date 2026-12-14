// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ComponentProps, ReactNode } from "react";
import type { Id } from "@/convex/_generated/dataModel";
import { OrderChangeCommunication } from "./OrderChangeCommunication";
const mocks = vi.hoisted(() => ({
  write: vi.fn(),
  show: vi.fn(),
  data: undefined as unknown,
}));
vi.mock("convex/react", () => ({ useQuery: () => mocks.data }));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: mocks.write }),
  clientRequestId: () => "5".repeat(64),
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({ show: mocks.show, node: null }),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    title,
    children,
    footer,
  }: {
    title: string;
    children: ReactNode;
    footer: ReactNode;
  }) => (
    <section role="dialog" aria-label={title}>
      {children}
      {footer}
    </section>
  ),
}));
const close = vi.fn();
const props: ComponentProps<typeof OrderChangeCommunication> = {
  scope: { credential: "x", unit: "matriz" },
  order: { kind: "presencial", pedidoId: "order" as Id<"pedidos"> },
  changeId: "change" as Id<"orderChanges">,
  onClose: close,
};
const data = () => ({
  number: "#000022",
  customer: "Aister",
  fingerprint: "current",
  printingAvailable: true,
  items: [
    {
      key: "changed",
      name: "Fanta → Coca",
      request: "Trocar Fanta por Coca",
      completed: "Substituição concluída: Fanta → Coca",
      registered: false,
      forwarded: true,
      preferredRecipient: "separacao:person",
      recipients: [
        {
          id: "person",
          code: "001",
          name: "Ruth",
          station: "separacao",
          label: "Separação",
        },
      ],
    },
    {
      key: "registered",
      name: "Alteração já comunicada",
      request: "Anterior",
      registered: true,
      forwarded: true,
      preferredRecipient: null,
      recipients: [],
    },
  ],
});
beforeEach(() => {
  mocks.data = data();
  mocks.write.mockReset().mockResolvedValue({ count: 1, queuedForSend: false });
  mocks.show.mockReset();
  close.mockReset();
});
afterEach(cleanup);
it("pergunta após salvar, sem caixinhas na pergunta, e Não retorna diretamente", () => {
  render(<OrderChangeCommunication {...props} />);
  expect(
    screen.getByRole("dialog", { name: "Alterações salvas" }),
  ).toBeTruthy();
  expect(screen.queryByRole("checkbox")).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Não, voltar ao pedido" }),
  );
  expect(close).toHaveBeenCalledOnce();
  expect(mocks.write).not.toHaveBeenCalled();
});
it("mostra apenas diferenças não comunicadas e grava instrução sem presumir confirmação pessoal", async () => {
  const editorScope = { ...props.scope, mode: "atendimento" };
  render(<OrderChangeCommunication {...props} scope={editorScope} />);
  fireEvent.click(screen.getByRole("button", { name: "Sim, comunicar" }));
  expect(
    screen.getByRole("checkbox", {
      name: "Comunicar alteração de Fanta → Coca",
    }),
  ).toBeTruthy();
  expect(screen.queryByText("Alteração já comunicada")).toBeNull();
  expect(screen.getByText("Trocar Fanta por Coca")).toBeTruthy();
  expect(
    screen
      .getByRole("checkbox", { name: "Já comuniquei o setor responsável" })
      .getAttribute("aria-checked"),
  ).toBe("false");
  fireEvent.click(
    screen.getByRole("button", { name: "Registrar comunicação" }),
  );
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(mocks.write.mock.calls[0][1]).toMatchObject({
    selected: [{ key: "changed", recipientId: "person", station: "separacao" }],
    personallyCommunicated: false,
    print: false,
  });
  expect(mocks.write.mock.calls[0][1]).not.toHaveProperty("mode");
  expect(mocks.show).toHaveBeenCalledWith({
    kind: "success",
    message: "Alteração encaminhada ao responsável.",
  });
});
it("resposta perdida permite repetir a mesma operação sem novo identificador", async () => {
  mocks.write.mockRejectedValueOnce(new Error("offline"));
  render(<OrderChangeCommunication {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Sim, comunicar" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Registrar comunicação" }),
  );
  await screen.findByRole("alert");
  fireEvent.click(
    screen.getByRole("button", { name: "Registrar comunicação" }),
  );
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(mocks.write.mock.calls[0][1].operationId).toBe(
    mocks.write.mock.calls[1][1].operationId,
  );
});
