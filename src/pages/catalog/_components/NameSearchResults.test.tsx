// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { rankNameMatch } from "@/convex/textSearch";
import { NameSearchResults } from "./NameSearchResults";
afterEach(cleanup);
it.each([false, true])(
  "resultados fracos se distinguem, a ordem é factual e a escolha é manual; noite=%s",
  (night) => {
    const open = vi.fn();
    render(
      <div className={night ? "dark" : undefined}>
        <NameSearchResults
          rows={["Aister", "Aiter", "Walter", "Water"]}
          rank={(name) => rankNameMatch(name, "water")}
        >
          {(rows) => (
            <ul>
              {rows.map((name) => (
                <li key={name}>
                  <button onClick={() => open(name)}>{name}</button>
                </li>
              ))}
            </ul>
          )}
        </NameSearchResults>
      </div>,
    );
    expect(
      screen.getAllByRole("button").map((button) => button.textContent),
    ).toEqual(["Water", "Walter", "Aiter", "Aister"]);
    expect(
      screen.getByRole("region", { name: "Outras aproximações" }).textContent,
    ).toContain("Aister");
    expect(
      screen.getByRole("region", { name: "Outras aproximações" }).textContent,
    ).not.toContain("Walter");
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Aister" }));
    expect(open).toHaveBeenCalledWith("Aister");
  },
);
