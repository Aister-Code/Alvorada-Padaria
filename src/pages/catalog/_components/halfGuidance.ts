/** Approved half tones; also used to identify arrival at an order found in search. */
export const halfPulseRgb = {
  flavor1: { day: "166, 83, 18", night: "224, 130, 74" },
  flavor2: { day: "98, 106, 73", night: "148, 161, 105" },
} as const;

const start = (rgb: string) =>
  `box-shadow: inset 0 0 0 1px rgba(${rgb}, 0.32), 0 0 0 0 rgba(${rgb}, 0.28), 0 2px 8px rgba(${rgb}, 0.12);`;
const peak = (rgb: string) =>
  `box-shadow: inset 0 0 0 1px rgba(${rgb}, 0.38), 0 0 0 8px rgba(${rgb}, 0.06), 0 3px 10px rgba(${rgb}, 0.14);`;
const end = (rgb: string) =>
  `box-shadow: inset 0 0 0 1px rgba(${rgb}, 0.18), 0 0 0 0 rgba(${rgb}, 0), 0 2px 8px rgba(${rgb}, 0.10);`;
export const orderSearchArrivalGuidanceMs = 1800;
export const orderArrivalPulseRgb = {
  day: "242, 71, 36",
  night: "255, 117, 79",
} as const;
export const halfGuidancePulseCss = `
  @keyframes pizzaHalfGuidancePulse {
    0% { ${start("var(--pizza-half-pulse-rgb)")} }
    68% { ${peak("var(--pizza-half-pulse-rgb)")} }
    100% { ${end("var(--pizza-half-pulse-rgb)")} }
  }
  [data-order-search-arrival="true"] {
    --order-arrival-first-rgb: ${orderArrivalPulseRgb.day};
    --order-arrival-second-rgb: ${orderArrivalPulseRgb.day};
  }
  .dark [data-order-search-arrival="true"] {
    --order-arrival-first-rgb: ${orderArrivalPulseRgb.night};
    --order-arrival-second-rgb: ${orderArrivalPulseRgb.night};
  }
  @media (prefers-reduced-motion: no-preference) {
    [data-order-search-arrival="true"] { animation: orderSearchArrivalGuidance ${orderSearchArrivalGuidanceMs}ms ease-out 1; }
  }
  @media (prefers-reduced-motion: reduce) {
    [data-order-search-arrival="true"] { box-shadow: 0 0 0 2px rgba(var(--order-arrival-first-rgb),0.28), 0 0 0 5px rgba(var(--order-arrival-second-rgb),0.18); }
  }
  @keyframes orderSearchArrivalGuidance {
    0% { ${start("var(--order-arrival-first-rgb)")} }
    34% { ${peak("var(--order-arrival-first-rgb)")} }
    49% { ${end("var(--order-arrival-first-rgb)")} }
    50% { ${start("var(--order-arrival-second-rgb)")} }
    84% { ${peak("var(--order-arrival-second-rgb)")} }
    100% { ${end("var(--order-arrival-second-rgb)")} }
  }
`;
