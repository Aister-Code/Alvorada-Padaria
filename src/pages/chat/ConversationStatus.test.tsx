// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ConversationStatus } from "./ConversationStatus";
import {
  conversationState,
  conversationStyles,
} from "./conversationPresentation";
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});
it.each([false, true])(
  "DEC383: estados e leitura separados no modo noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    for (const status of [null, "pending", "active", "done"] as const) {
      const state = conversationState({ status, unreadCount: 0 });
      const view = render(
        <ConversationStatus data={{ status, unreadCount: 0 }} />,
      );
      expect(screen.getByText(conversationStyles[state].label)).toBeTruthy();
      view.unmount();
    }
    const data = {
      status: "active" as const,
      unreadCount: 0,
      responsibleName: "Responsável diferente",
      lastReply: { authorName: "Autora real", at: 10, seen: false },
    };
    const view = render(<ConversationStatus data={data} />);
    expect(
      screen.getByText(/Autora real respondeu · aguardando leitura do cliente/),
    ).toBeTruthy();
    expect(screen.queryByText("Responsável diferente")).toBeNull();
    view.rerender(
      <ConversationStatus
        data={{ ...data, lastReply: { ...data.lastReply, seen: true } }}
      />,
    );
    expect(screen.getByText(/visualizada pelo cliente/)).toBeTruthy();
    expect(screen.getByText("Em atendimento")).toBeTruthy();
    view.rerender(<ConversationStatus data={{ ...data, unreadCount: 1 }} />);
    expect(screen.getByText("A responder")).toBeTruthy();
  },
);
