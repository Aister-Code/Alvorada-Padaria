// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { OperatorContext, OperatorDelegationContext } from "@/auth/sessionCredential";
import { DelegationBanner } from "./OperatorDelegation";

afterEach(cleanup);

it("DEC675 mantém na faixa compacta o aviso da delegação e o retorno ao próprio perfil", async () => {
  const stop = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
  render(
    <OperatorContext.Provider value={{
      credential: "session", ready: true,
      operator: { operatorId: "008", name: "Caixa 01", role: "caixa", units: ["matriz"] },
      login: vi.fn(), logout: vi.fn(),
    }}>
      <OperatorDelegationContext.Provider value={{
        active: { actorName: "Ruth", unit: "matriz", access: "Operar" },
        start: vi.fn(), stop, changeUnit: vi.fn(),
      }}>
        <DelegationBanner inline />
      </OperatorDelegationContext.Provider>
    </OperatorContext.Provider>,
  );
  const banner = within(screen.getByRole("complementary", { name: "Representação ativa" }));
  expect(banner.getByText("Ruth")).toBeTruthy();
  expect(banner.getByText("Caixa 01")).toBeTruthy();
  expect(banner.getByText(/Operar/)).toBeTruthy();
  const back = banner.getByRole("button", { name: "Voltar ao perfil de Ruth" });
  expect(back.textContent?.trim()).toBe("Voltar");
  fireEvent.click(back);
  expect(await banner.findByRole("alert")).toBeTruthy();
  fireEvent.click(back);
  expect(stop).toHaveBeenCalledTimes(2);
});
