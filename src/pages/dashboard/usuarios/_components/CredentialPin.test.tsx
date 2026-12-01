// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OperatorFormModal from "./OperatorFormModal";
import PinResetModal from "./PinResetModal";
const transport = vi.hoisted(() => ({ write: vi.fn() }));
vi.mock("convex/react", () => ({ useMutation: () => transport.write }));
vi.mock("@/auth/sessionCredential", () => ({
  useOperatorAccess: () => ({ credential: "a".repeat(64) }),
}));
beforeEach(() => {
  vi.clearAllMocks();
  transport.write.mockResolvedValue({ success: true, operatorId: "010" });
});
afterEach(cleanup);
it("DEC-ERP-705 redefine o PIN a partir da edição e preserva o rascunho do cadastro", async () => {
  render(<OperatorFormModal open onClose={vi.fn()} mode="edit" unit="matriz" sessionOperatorId="001"
    initial={{ operatorId: "010", name: "Nome inicial", role: "caixa", active: true }} />);
  fireEvent.change(screen.getByPlaceholderText("Nome completo"), { target: { value: "Nome alterado" } });
  fireEvent.click(screen.getByRole("button", { name: "Redefinir PIN" }));
  deliveryPin("Novo PIN");
  deliveryPin("Confirmar PIN");
  fireEvent.click(screen.getByRole("button", { name: "Salvar PIN" }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
  await waitFor(() => expect(screen.getByRole("button", { name: "Salvar Alterações" })).toBeTruthy());
  expect((screen.getByPlaceholderText("Nome completo") as HTMLInputElement).value).toBe("Nome alterado");
});

it("DEC-ERP-705 usa máscara brasileira ao colar o telefone com código do país no cadastro", async () => {
  render(<OperatorFormModal open onClose={vi.fn()} mode="create" unit="matriz" sessionOperatorId="001" />);
  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Exemplo fictício" } });
  const phone = screen.getByRole<HTMLInputElement>("textbox", { name: "Telefone" });
  expect(phone.inputMode).toBe("tel");
  expect(phone.placeholder).toBe("(69) 99999-9999");
  fireEvent.change(phone, { target: { value: "+55 (69) 98765-4321" } });
  expect(phone.value).toBe("(69) 98765-4321");
  fireEvent.click(screen.getByRole("button", { name: "Criar Operador" }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledWith(expect.objectContaining({
    unit: "matriz", phone: "(69) 98765-4321",
  })));
});

it.each([false, true])("DEC-ERP-705 preserva telefone legado ou salva o novo número ao editar (%s)", async change => {
  render(<OperatorFormModal open onClose={vi.fn()} mode="edit" unit="filial-1" sessionOperatorId="001"
    initial={{ operatorId: "010", name: "Exemplo", role: "caixa", phone: "6933331234", active: true }} />);
  const phone = screen.getByRole<HTMLInputElement>("textbox", { name: "Telefone" });
  expect(phone.value).toBe("(69) 3333-1234");
  if (change) {
    fireEvent.change(phone, { target: { value: "69912345678" } });
    expect(phone.value).toBe("(69) 91234-5678");
  }
  fireEvent.click(screen.getByRole("button", { name: "Salvar Alterações" }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledWith(expect.objectContaining({
    operatorId: "010", unit: "filial-1", phone: change ? "(69) 91234-5678" : "6933331234",
  })));
});

function deliveryPin(label: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value: "4826" } });
}

describe("DEC388: cadastro e redefinição preservam quatro e oito dígitos", () => {
  it.each(["4826", "12345678"])(
    "cria com %s sem alterar a autorização enviada",
    async (pin) => {
      render(
        <OperatorFormModal
          open
          onClose={vi.fn()}
          mode="create"
          unit="matriz"
          sessionOperatorId="001"
        />,
      );
      fireEvent.change(screen.getByPlaceholderText("Nome completo"), {
        target: { value: "Exemplo fictício" },
      });
      fireEvent.change(screen.getByPlaceholderText("••••"), {
        target: { value: pin },
      });
      fireEvent.click(screen.getByRole("button", { name: "Criar Operador" }));
      await waitFor(() =>
        expect(transport.write).toHaveBeenCalledWith(
          expect.objectContaining({
            credential: "a".repeat(64),
            unit: "matriz",
            pinHash: `pin_${pin}`,
            role: "caixa",
          }),
        ),
      );
    },
  );
  it.each(["12345", "1234567"])("impede salvar PIN intermediário %s", (pin) => {
    render(
      <OperatorFormModal
        open
        onClose={vi.fn()}
        mode="create"
        unit="matriz"
        sessionOperatorId="001"
      />,
    );
    fireEvent.change(screen.getByPlaceholderText("Nome completo"), {
      target: { value: "Exemplo fictício" },
    });
    fireEvent.change(screen.getByPlaceholderText("••••"), {
      target: { value: pin },
    });
    expect(
      (
        screen.getByRole("button", {
          name: "Criar Operador",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(transport.write).not.toHaveBeenCalled();
  });
  it.each(["4826", "12345678"])("redefinição aceita PIN válido com confirmação igual", async (pin) => {
    render(
      <PinResetModal
        open
        onClose={vi.fn()}
        operatorId="010"
        operatorName="Exemplo fictício"
        sessionOperatorId="001"
        unit="matriz"
      />,
    );
    const newPin = screen.getByLabelText("Novo PIN") as HTMLInputElement;
    const confirmation = screen.getByLabelText("Confirmar PIN") as HTMLInputElement;
    const save = screen.getByRole("button", { name: "Salvar PIN" }) as HTMLButtonElement;
    expect(newPin.value).toBe("");
    expect(confirmation.value).toBe("");
    expect(save.disabled).toBe(true);
    fireEvent.change(newPin, { target: { value: pin } });
    expect(save.disabled).toBe(true);
    expect(screen.getByRole("status").textContent).toMatch(/Repita o novo PIN/);
    fireEvent.change(confirmation, { target: { value: pin } });
    expect(save.disabled).toBe(false);
    fireEvent.click(save);
    await waitFor(() =>
      expect(transport.write).toHaveBeenCalledWith(
        expect.objectContaining({
          credential: "a".repeat(64),
          unit: "matriz",
          operatorId: "010",
          newPinHash: `pin_${pin}`,
        }),
      ),
    );
  });

  it("identifica o bloqueio de seis dígitos e alterna a visibilidade de cada campo", () => {
    render(
      <PinResetModal
        open
        onClose={vi.fn()}
        operatorId="010"
        operatorName="Exemplo fictício"
        sessionOperatorId="001"
        unit="matriz"
      />,
    );
    const newPin = screen.getByLabelText("Novo PIN") as HTMLInputElement;
    const confirmation = screen.getByLabelText("Confirmar PIN") as HTMLInputElement;
    const save = screen.getByRole("button", { name: "Salvar PIN" }) as HTMLButtonElement;
    fireEvent.change(newPin, { target: { value: "482614" } });
    fireEvent.change(confirmation, { target: { value: "482614" } });
    expect(save.disabled).toBe(true);
    expect(screen.getByRole("status").textContent).toMatch(/4 ou 8 dígitos/);
    expect(newPin.type).toBe("password");
    expect(confirmation.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Mostrar novo PIN" }));
    expect(newPin.type).toBe("text");
    expect(confirmation.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Mostrar confirmação do PIN" }));
    fireEvent.click(screen.getByRole("button", { name: "Ocultar novo PIN" }));
    expect(newPin.type).toBe("password");
    expect(confirmation.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "Ocultar confirmação do PIN" }));
    expect(confirmation.type).toBe("password");
    fireEvent.change(newPin, { target: { value: "4826" } });
    expect(screen.getByRole("status").textContent).toBe("A confirmação precisa ter 4 dígitos.");
    fireEvent.change(confirmation, { target: { value: "4827" } });
    expect(screen.getByRole("status").textContent).toBe("Os PINs não coincidem.");
    expect(save.disabled).toBe(true);
    expect(transport.write).not.toHaveBeenCalled();
  });
});
