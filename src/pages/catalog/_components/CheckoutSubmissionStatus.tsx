import { CircleCheckIcon, LoaderCircleIcon } from "lucide-react";
import {
  catalogPanelTitleClassName,
  catalogReadingTextClassName,
} from "./CatalogChoicePrimitives";

export function CheckoutSubmissionStatus({ protocol }: { protocol?: string }) {
  const confirmed = Boolean(protocol);
  const Icon = confirmed ? CircleCheckIcon : LoaderCircleIcon;
  return (
    <section
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="flex flex-col items-center gap-3 px-4 py-8 text-center"
    >
      <span
        className={
          confirmed
            ? "rounded-full bg-emerald-50 p-4 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
            : "rounded-full bg-[#f2eee8] p-4 text-[#515735] dark:bg-white/10 dark:text-foreground"
        }
      >
        <Icon
          aria-hidden="true"
          className={`h-9 w-9 ${confirmed ? "" : "animate-spin motion-reduce:animate-none"}`}
        />
      </span>
      <h3 className={catalogPanelTitleClassName}>
        {confirmed ? "Pedido enviado!" : "Enviando seu pedido…"}
      </h3>
      {confirmed && (
        <p className={catalogReadingTextClassName}>Pedido {protocol}</p>
      )}
    </section>
  );
}
