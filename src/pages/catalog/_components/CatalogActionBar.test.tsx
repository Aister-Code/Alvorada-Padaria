// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogPanelHeader } from "./CatalogPanelHeader";
import { CatalogHelpButton } from "./CatalogHelpButton";
import {
  CatalogActionBar,
  CatalogActionLabel,
  catalogPrimaryActionClassName,
} from "./CatalogActionBar";
import { CatalogItemQuantity } from "./CatalogItemActions";
import { CatalogContactFields } from "./CatalogContactFields";
import { CheckoutAddressFields } from "./CheckoutCustomerStep";
import { CheckoutSubmissionStatus } from "./CheckoutSubmissionStatus";

afterEach(cleanup);

describe("DEC-319: accessible purchase controls", () => {
  it.each(["Salvar alterações", "Solicitar alteração"])(
    "preserva o rótulo completo de %s sem uma cópia abreviada",
    (label) => {
      render(
        <button>
          <CatalogActionLabel label={label} />
        </button>,
      );
      const content = screen.getByRole("button", { name: label });
      expect(content.textContent).toBe(label);
    },
  );
  it.each([false, true])(
    "keeps integrated Help independent from purchase and removes the header copy (night=%s)",
    (night) => {
      const back = vi.fn(),
        help = vi.fn(),
        purchase = vi.fn();
      render(
        <div className={night ? "dark" : ""}>
          <CatalogPanelHeader
            title="Pagamento"
            onBack={back}
            backLabel="Voltar para seus dados"
          />
          <CatalogActionBar helpControl={<CatalogHelpButton onOpen={help} />}>
            <button
              className={catalogPrimaryActionClassName}
              onClick={purchase}
            >
              Revisar pedido
            </button>
          </CatalogActionBar>
        </div>,
      );
      expect(
        screen.getAllByRole("heading", { name: "Pagamento" }),
      ).toHaveLength(1);
      const action = screen.getByRole("button", { name: "Revisar pedido" });
      expect(action.querySelector("button,svg")).toBeNull();
      expect(screen.queryByRole("button", { name: /Fechar/ })).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: "Voltar para seus dados" }),
      );
      expect(back).toHaveBeenCalledOnce();
      const helpButton = screen.getByRole("button", { name: "Ajuda" });
      const integrated = helpButton.closest("[data-catalog-integrated-action]");
      expect(integrated?.contains(action)).toBe(true);
      expect(helpButton.closest("header")).toBeNull();
      fireEvent.click(helpButton);
      expect(help).toHaveBeenCalledWith(helpButton);
      expect(purchase).not.toHaveBeenCalled();
      fireEvent.click(action);
      expect(purchase).toHaveBeenCalledOnce();
      expect(help).toHaveBeenCalledOnce();
    },
  );

  it("preserves unit quantities, minimum quantity and the complete action price", () => {
    const change = vi.fn();
    render(
      <CatalogActionBar
        quantity={
          <CatalogItemQuantity name="Pizza" quantity={1} onChange={change} />
        }
      >
        <button className={catalogPrimaryActionClassName}>
          Incluir · R$ 150,00
        </button>
      </CatalogActionBar>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Diminuir quantidade de Pizza" }),
    );
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Aumentar quantidade de Pizza" }),
    );
    expect(change).toHaveBeenCalledWith(2);
    expect(
      screen.getByRole("button", { name: "Incluir · R$ 150,00" }).textContent,
    ).toBe("Incluir · R$ 150,00");
  });

  it("preserves kilograms and prevents invalid weight from changing the purchase", () => {
    const change = vi.fn(),
      valid = vi.fn();
    render(
      <CatalogItemQuantity
        name="Pão"
        quantity={0.25}
        saleUnit="kg"
        onChange={change}
        onValidityChange={valid}
      />,
    );
    const input = screen.getByRole("textbox", { name: "Peso em kg de Pão" });
    fireEvent.change(input, { target: { value: "0,375" } });
    expect(change).toHaveBeenCalledWith(0.375);
    fireEvent.change(input, { target: { value: "-1" } });
    expect(change).toHaveBeenCalledTimes(1);
    expect(valid).toHaveBeenLastCalledWith(false);
  });

  it("shows a field error on leaving an empty contact field without a header legend", () => {
    render(
      <CatalogContactFields
        idPrefix="customer"
        name=""
        phone=""
        onNameChange={vi.fn()}
        onPhoneChange={vi.fn()}
        showRequiredLabels
      />,
    );
    const name = screen.getByRole("textbox", { name: "Nome" });
    expect(name.getAttribute("aria-required")).toBe("true");
    expect(name.getAttribute("aria-invalid")).toBeNull();
    fireEvent.blur(name);
    expect(name.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Informe seu nome.").id).toBe(
      name.getAttribute("aria-describedby"),
    );
    expect(screen.queryByText(/Campos obrigatórios|\*/)).toBeNull();
  });

  it("identifies optional address fields and keeps required errors local", () => {
    render(
      <CheckoutAddressFields
        address={{
          logradouro: "",
          numero: "",
          bairro: "",
          complemento: "",
          referencia: "",
        }}
        onChange={vi.fn()}
      />,
    );
    expect(
      screen
        .getByRole("textbox", { name: "Complemento (opcional)" })
        .getAttribute("aria-required"),
    ).toBeNull();
    const street = screen.getByRole("textbox", { name: "Endereço" });
    fireEvent.blur(street);
    expect(street.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Informe o endereço de entrega.").id).toBe(
      street.getAttribute("aria-describedby"),
    );
  });

  it("never presents success while submission is still pending", () => {
    const view = render(<CheckoutSubmissionStatus />);
    expect(screen.getByRole("status").textContent).toBe("Enviando seu pedido…");
    expect(screen.queryByText("Pedido enviado!")).toBeNull();
    view.rerender(<CheckoutSubmissionStatus protocol="#000001" />);
    expect(screen.getByRole("status").textContent).toBe(
      "Pedido enviado!Pedido #000001",
    );
    expect(screen.queryByText("Enviando seu pedido…")).toBeNull();
  });
});
