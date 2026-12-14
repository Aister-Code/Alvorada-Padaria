// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, it, expect } from "vitest";
import { ConferenceIdentity } from "./ConferenceIdentity";
afterEach(cleanup);
it("prioriza cliente e reúne número e ID público do conferente sem substituir pelo atendente", () => {
  render(
    <ConferenceIdentity
      customer="Ana fictícia"
      number="#000024"
      reviewer={{ id: "002", name: "Ruth" }}
    />,
  );
  expect(screen.getByLabelText("Conferente: 002 | Ruth")).toBeTruthy();
  expect(screen.getByText("Ana fictícia").className).toContain(
    "font-extrabold",
  );
  expect(
    screen
      .getByText("#000024")
      .parentElement?.contains(screen.getByLabelText("Conferente: 002 | Ruth")),
  ).toBe(true);
});
