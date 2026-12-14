// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import {
  CorrectionRecipient,
  correctionRecipientKey,
  selectedCorrectionRecipient,
} from "./CorrectionRecipient";
import type { CorrectionRecipientOption } from "@/convex/operations/correctionRouting";
const option = {
  id: "substituto",
  name: "Bruno",
  role: "atendente",
  target: "separacao",
  label: "Separação",
  originalId: "original",
  originalName: "Rafael",
  requiresReturn: false,
} as CorrectionRecipientOption;
afterEach(cleanup);
it("uma opção é automática e mostra quem substitui; várias exigem escolha sem escolher o primeiro", () => {
  const change = vi.fn(),
    view = render(
      <CorrectionRecipient options={[option]} value="" onChange={change} />,
    );
  expect(screen.getByText("Bruno · Separação")).toBeTruthy();
  expect(screen.getByText("No lugar de Rafael")).toBeTruthy();
  expect(change).not.toHaveBeenCalled();
  expect(selectedCorrectionRecipient([option], "")).toBe(option);
  const second = { ...option, id: "second" as never, name: "Luiza" };
  view.rerender(
    <CorrectionRecipient
      options={[option, second]}
      value=""
      onChange={change}
    />,
  );
  expect(selectedCorrectionRecipient([option, second], "")).toBeUndefined();
  fireEvent.change(screen.getByRole("combobox"), {
    target: { value: correctionRecipientKey(second) },
  });
  expect(change).toHaveBeenCalledWith(correctionRecipientKey(second));
});
it("sem configuração não inventa destinatário", () => {
  render(<CorrectionRecipient options={[]} value="" onChange={vi.fn()} />);
  expect(screen.getByRole("status").textContent).toContain("gerência");
  expect(screen.queryByRole("combobox")).toBeNull();
});
