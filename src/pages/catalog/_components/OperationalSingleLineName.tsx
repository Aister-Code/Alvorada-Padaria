import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../../dashboard/_components/OperationalDialog";
import { catalogReadingTextClassName } from "./CatalogChoicePrimitives";

/** One readable identity line; the full customer name remains available by touch. */
export function OperationalSingleLineName({ name }: { name: string }) {
  const container = useRef<HTMLSpanElement>(null),
    natural = useRef<HTMLSpanElement>(null),
    floor = useRef<HTMLSpanElement>(null);
  const [fit, setFit] = useState({ ratio: 1, truncated: false }),
    [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    let active = true;
    const measure = () => {
      if (!active || !container.current || !natural.current || !floor.current)
        return;
      const available = container.current.getBoundingClientRect().width,
        width = natural.current.getBoundingClientRect().width;
      const maximum = parseFloat(getComputedStyle(natural.current).fontSize),
        minimum = parseFloat(getComputedStyle(floor.current).fontSize);
      if (!(available > 0 && width > 0 && maximum > 0 && minimum > 0)) return;
      const ratio = Math.min(1, available / width),
        truncated =
          (width * Math.min(minimum, maximum)) / maximum > available + 1;
      setFit((previous) =>
        Math.abs(previous.ratio - ratio) < 0.001 &&
        previous.truncated === truncated
          ? previous
          : { ratio, truncated },
      );
    };
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    for (const element of [container.current, natural.current, floor.current])
      if (element) observer?.observe(element);
    void document.fonts?.ready.then(measure);
    document.fonts?.addEventListener("loadingdone", measure);
    return () => {
      active = false;
      observer?.disconnect();
      document.fonts?.removeEventListener("loadingdone", measure);
    };
  }, [name]);
  const text = (
    <span
      className="block min-w-0 truncate"
      style={{
        fontSize: `clamp(var(--catalog-reading-text), calc(var(--catalog-text-title) * ${fit.ratio}), var(--catalog-text-title))`,
      }}
    >
      {name}
    </span>
  );
  return (
    <>
      <span
        ref={container}
        data-order-customer-name
        className="relative block min-w-0 overflow-hidden"
        title={name}
      >
        <span
          ref={natural}
          aria-hidden="true"
          data-order-name-measure
          data-measure-text={name}
          className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap before:content-[attr(data-measure-text)]"
          style={{ fontSize: "var(--catalog-text-title)" }}
        />
        <span
          ref={floor}
          aria-hidden="true"
          data-order-name-floor
          className="pointer-events-none invisible absolute left-0 top-0"
          style={{ fontSize: "var(--catalog-reading-text)" }}
        />
        {fit.truncated ? (
          <Button
            type="button"
            variant="ghost"
            aria-label={name}
            className="h-11 w-full min-w-0 justify-start overflow-hidden rounded-none p-0 text-left font-extrabold text-inherit hover:bg-transparent"
            onClick={(event) => {
              event.stopPropagation();
              setOpen(true);
            }}
          >
            {text}
          </Button>
        ) : (
          text
        )}
      </span>
      <OperationalDialog
        open={open}
        title="Nome completo"
        onClose={() => setOpen(false)}
      >
        <p className={`break-words ${catalogReadingTextClassName}`}>{name}</p>
      </OperationalDialog>
    </>
  );
}
