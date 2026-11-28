// @vitest-environment jsdom
import { useRef, useState } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OperatorIdField from "./operator-id-field";

type OperatorResponse = { name: string } | null | undefined;
type HarnessProps = {
  responses: Record<string, OperatorResponse>;
  initialValue?: string;
  initialFinalized?: boolean;
};

function Harness({
  responses,
  initialValue = "",
  initialFinalized = false,
}: HarnessProps) {
  const [value, setValue] = useState(initialValue);
  const [finalized, setFinalized] = useState(initialFinalized);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <OperatorIdField
        value={value}
        operator={responses[value]}
        finalized={finalized}
        inputRef={inputRef}
        onValueChange={setValue}
        onFinalizedChange={setFinalized}
        onNext={() => nextRef.current?.focus()}
      />
      <input ref={nextRef} aria-label="Próximo campo" />
    </>
  );
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe("DEC-CATALOGO-329: identificação real no campo canônico", () => {
  it("exibe o nome quando a consulta pendente responde, sem redigitar o ID", () => {
    const { rerender } = render(<Harness responses={{}} />);
    const input = screen.getByLabelText("Usuário") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "001" } });
    expect(input.value).toBe("001");
    expect(screen.queryByText("Ruth")).toBeNull();

    act(() => vi.advanceTimersByTime(50));
    expect(document.activeElement).toBe(screen.getByLabelText("Próximo campo"));
    rerender(<Harness responses={{ "001": { name: "Ruth" } }} />);
    expect(screen.getByText("Ruth")).toBeTruthy();
    expect(input.value).toBe("001");
  });

  it("remove o nome anterior ao trocar o ID e usa somente a nova resposta", () => {
    const { rerender } = render(
      <Harness
        responses={{ "001": { name: "Ruth" } }}
        initialValue="001"
        initialFinalized
      />,
    );
    const input = screen.getByLabelText("Usuário") as HTMLInputElement;
    expect(screen.getByText("Ruth")).toBeTruthy();
    fireEvent.change(input, { target: { value: "002" } });
    expect(screen.queryByText("Ruth")).toBeNull();
    expect(screen.queryByText("Jailson")).toBeNull();

    rerender(
      <Harness
        responses={{ "001": { name: "Ruth" }, "002": { name: "Jailson" } }}
        initialValue="001"
        initialFinalized
      />,
    );
    expect(screen.getByText("Jailson")).toBeTruthy();
    expect(screen.queryByText("Ruth")).toBeNull();
    expect(input.value).toBe("002");
  });

  it.each(["blur", "Enter"])(
    "tocar no nome permite reeditar e %s confirma novamente ID e nome",
    (confirmation) => {
      render(
        <Harness
          responses={{ "001": { name: "Ruth" } }}
          initialValue="001"
          initialFinalized
        />,
      );
      const input = screen.getByLabelText("Usuário") as HTMLInputElement;
      fireEvent.pointerDown(screen.getByText("Ruth"));
      expect(screen.queryByText("Ruth")).toBeNull();
      expect(input.value).toBe("001");
      act(() => vi.advanceTimersByTime(20));
      expect(document.activeElement).toBe(input);

      if (confirmation === "blur") fireEvent.blur(input);
      else fireEvent.keyDown(input, { key: "Enter" });

      expect(screen.getByText("Ruth")).toBeTruthy();
      expect(input.value).toBe("001");
      if (confirmation === "Enter")
        expect(document.activeElement).toBe(
          screen.getByLabelText("Próximo campo"),
        );
    },
  );

  it("ID incompleto elimina o nome e não avança por Enter", () => {
    render(
      <Harness
        responses={{ "001": { name: "Ruth" } }}
        initialValue="001"
        initialFinalized
      />,
    );
    const input = screen.getByLabelText("Usuário") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "00" } });
    fireEvent.keyDown(input, { key: "Enter" });
    act(() => vi.advanceTimersByTime(100));
    expect(screen.queryByText("Ruth")).toBeNull();
    expect(input.value).toBe("00");
    expect(document.activeElement).not.toBe(
      screen.getByLabelText("Próximo campo"),
    );
  });

  it("consulta sem operador não mantém nome de outro ID", () => {
    render(
      <Harness
        responses={{ "001": { name: "Ruth" }, "099": null }}
        initialValue="001"
        initialFinalized
      />,
    );
    const input = screen.getByLabelText("Usuário") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "099" } });
    fireEvent.blur(input);
    expect(screen.queryByText("Ruth")).toBeNull();
    expect(input.value).toBe("099");
  });
});
