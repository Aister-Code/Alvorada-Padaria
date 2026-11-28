// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import type { CSSProperties } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { OperationalQueueBadge } from "./OperationalQueueBadge";
import {
  operationalStageTone,
  type OperationalStage,
} from "./operationalStageTone";

afterEach(cleanup);

describe("DEC-CATALOGO-349: cápsula canônica da seleção ativa", () => {
  it.each(
    [false, true].flatMap((night) =>
      ["0.94", "1", "1.08"].map((scale) => [night, scale] as const),
    ),
  )(
    "mantém nome e contador completos, fonte e contraste por tema (noite=%s, escala=%s)",
    (night, scale) => {
      const label = "Em separação e conferência · Balcão e mesas";
      const { container } = render(
        <div
          className={night ? "dark" : undefined}
          style={{ "--catalog-text-scale": scale } as CSSProperties}
        >
          <OperationalQueueBadge label={label} count={1234} />
        </div>,
      );
      const badge = container.querySelector<HTMLElement>(
        '[data-operational-queue-badge="true"]',
      )!;
      expect(badge.textContent).toBe(`${label} · 1234`);
      expect(badge.className).toContain("font-semibold");
      expect(badge.className).toContain(
        "text-[length:calc(15px*var(--catalog-text-scale,1))]",
      );
      expect(badge.className).toContain("bg-[#f7c6a8]");
      expect(badge.className).toContain("text-[#27251f]");
      expect(badge.className).toContain("dark:bg-[#9c452d]");
      expect(badge.className).toContain("dark:text-[#fff1e8]");
      expect(badge.className).toContain("whitespace-normal");
      expect(badge.className).toContain("max-w-full");
      expect(badge.className).not.toMatch(
        /truncate|line-clamp|overflow-hidden/,
      );
      expect(badge.querySelector(".tabular-nums")?.className).toContain(
        "whitespace-nowrap",
      );
      expect(badge.closest("[style]")?.getAttribute("style")).toContain(scale);
      expect(badge.closest(".dark") !== null).toBe(night);
      expect(screen.queryByRole("button")).toBeNull();
      expect(screen.queryByRole("status")).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();
    },
  );

  it.each([0, 7, null, undefined])(
    "zero factual e ausência de contagem não se confundem (contagem=%s)",
    (count) => {
      const { container } = render(
        <OperationalQueueBadge label="Recebidos" count={count} />,
      );
      const badge = container.firstElementChild!;
      expect(badge.textContent).toBe(
        count == null ? "Recebidos" : `Recebidos · ${count}`,
      );
      expect(badge.querySelector(".tabular-nums") !== null).toBe(count != null);
    },
  );

  it("permite a descrição acessível existente ser a única leitura do seletor", () => {
    const { container, rerender } = render(
      <OperationalQueueBadge label="Recebidos" count={3} aria-hidden />,
    );
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe(
      "true",
    );
    rerender(<OperationalQueueBadge label="Fila" />);
    expect(container.firstElementChild?.hasAttribute("aria-hidden")).toBe(
      false,
    );
    expect(container.textContent).toBe("Fila");
  });
});

describe("DEC-CATALOGO-491: cores de etapa na cápsula canônica", () => {
  const groups: OperationalStage[][] = [
    ["open", "received", "confirm"],
    ["scheduled"],
    ["preparing"],
    ["ready", "assigned"],
    ["delivery", "en_route"],
    ["delivered", "served"],
    ["completed", "finalized", "history"],
    ["cancelled"],
    ["draft"],
  ];

  it("aliases de módulos diferentes usam a mesma cor e etapas distintas se diferenciam", () => {
    expect(
      new Set(groups.map(([stage]) => operationalStageTone(stage))).size,
    ).toBe(groups.length);
    for (const group of groups) {
      expect(new Set(group.map(operationalStageTone)).size).toBe(1);
    }
  });

  it.each(groups.flat())(
    "%s mantém geometria, texto e contraste nos dois temas",
    (stage) => {
      const { container, rerender } = render(
        <OperationalQueueBadge label="Etapa factual" count={12} />,
      );
      const base = container.firstElementChild!.className;
      rerender(
        <OperationalQueueBadge
          label="Etapa factual"
          count={12}
          stage={stage}
        />,
      );
      const badge = container.firstElementChild!;
      const geometry = (classes: string) =>
        classes
          .split(" ")
          .filter((value) => !/^(dark:)?(bg|text)-\[#[\da-f]{6}\]$/.test(value))
          .join(" ");
      expect(geometry(badge.className)).toBe(geometry(base));
      expect(badge.textContent).toBe("Etapa factual · 12");
      expect(badge.getAttribute("data-operational-stage")).toBe(stage);
      // WCAG relative luminance of the exact foreground/background classes.
      const luminance = (hex: string) =>
        hex
          .match(/[\da-f]{2}/g)!
          .map((value) => parseInt(value, 16) / 255)
          .map((value) =>
            value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
          )
          .reduce(
            (sum, value, index) =>
              sum + value * [0.2126, 0.7152, 0.0722][index],
            0,
          );
      for (const prefix of ["", "dark:"]) {
        const color = (property: string) =>
          badge.className
            .match(
              new RegExp(`(?:^| )${prefix}${property}-\\[(#[\\da-f]{6})\\]`),
            )![1]
            .slice(1);
        const values = [luminance(color("text")), luminance(color("bg"))];
        expect(
          (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05),
        ).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});
