// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ClipboardList } from "lucide-react";
import { OperationalQueueCounter } from "./OperationalQueueCounter";
afterEach(cleanup);
it("preserva contagem mínima, zero factual e carregamento sem criar outro botão", () => {
  const ui = render(
    <OperationalQueueCounter icon={ClipboardList} count={undefined} />,
  );
  expect(screen.getByText("—")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
  ui.rerender(<OperationalQueueCounter icon={ClipboardList} count={0} />);
  expect(screen.getByText("0")).toBeTruthy();
  ui.rerender(
    <OperationalQueueCounter icon={ClipboardList} count={50} limited />,
  );
  expect(screen.getByText("50+")).toBeTruthy();
});
