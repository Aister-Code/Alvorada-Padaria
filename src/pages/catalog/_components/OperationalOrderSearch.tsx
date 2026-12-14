import { Search } from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import {
  OrderSearchContext,
  useOrderSearchVisit,
} from "@/pages/operations/OrderSearchContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { catalogReadingTextClassName } from "./CatalogChoicePrimitives";
import { AdministrativeArrivalSlot } from "@/pages/dashboard/_components/AdministrativeArrivalPlacement";
import {
  SearchFieldAction,
  searchFieldNativeClearClassName,
} from "./SearchFieldAction";

const SearchDisplayContext = createContext<{
  open: boolean;
  id: string;
  onClose: () => void;
} | null>(null);

/** The sector shortcut reveals the same search field and preserves its search session. */
export function OperationalOrderSearchDisplay({
  open,
  id,
  onClose,
  children,
}: {
  open: boolean;
  id: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <SearchDisplayContext.Provider value={{ open, id, onClose }}>
      {children}
    </SearchDisplayContext.Provider>
  );
}

export function OperationalOrderSearch({
  value,
  onChange,
  label = "Nome, celular ou pedido",
  placeholder,
  arrivalSlot = true,
  id,
  onClose,
  closeOnClear = false,
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  arrivalSlot?: boolean;
  id?: string;
  onClose?: () => void;
  closeOnClear?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const display = useContext(SearchDisplayContext);
  id ??= display?.id;
  onClose ??= display
    ? () => {
        onChange("");
        display.onClose();
      }
    : undefined;
  const session = useContext(OrderSearchContext);
  const visit = useOrderSearchVisit();
  const change = (next: string) =>
    session ? session.change(next, input.current, onClose) : onChange(next);
  const close =
    session && onClose
      ? () => {
          if (session.search) session.close();
          else onClose?.();
        }
      : onClose;
  if (visit || display?.open === false) return null;
  value = session?.search ?? value;
  return (
    <div className="min-w-0 space-y-2">
      <div className="relative min-w-0">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#596442] dark:text-[#d6dfbd]"
        />
        <Input
          ref={input}
          id={id}
          type="search"
          autoFocus={Boolean(onClose)}
          value={value}
          maxLength={100}
          autoComplete="off"
          aria-label={label}
          placeholder={
            placeholder ??
            (label === "Nome, celular ou pedido"
              ? "Nome, celular, pedido ou produto"
              : label)
          }
          aria-description={
            label === "Nome, celular ou pedido"
              ? "Também pesquisa produtos e sabores do pedido."
              : undefined
          }
          onChange={(e) => change(e.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && close) {
              event.preventDefault();
              close();
            }
          }}
          className={`min-h-12 min-w-0 rounded-[14px] bg-white pl-10 pr-12 dark:bg-card ${onClose ? "border border-[#d5d9ce] dark:border-[#444c46]" : ""} ${catalogReadingTextClassName} ${searchFieldNativeClearClassName}`}
        />
        <SearchFieldAction
          value={value}
          inputRef={input}
          onClear={() => change("")}
          onClose={close}
          closeOnClear={closeOnClear}
        />
      </div>
      {arrivalSlot && <AdministrativeArrivalSlot />}
    </div>
  );
}

/** Reveals the existing search field; closing restores focus to this shortcut. */
export function OperationalOrderSearchToggle({
  open,
  onToggle,
  controls,
  className,
}: {
  open: boolean;
  onToggle: () => void;
  controls: string;
  className?: string;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const previousOpen = useRef(open);
  const visit = useOrderSearchVisit();
  const openWorkspace = useContext(OrderSearchContext)?.openWorkspace;
  useEffect(() => {
    const closing = previousOpen.current && !open;
    previousOpen.current = open;
    if (!closing) return;
    trigger.current?.focus({ preventScroll: true });
    // A workspace back button disappears during the click; restore after that
    // browser focus step as well, without changing the preserved scroll.
    if (typeof requestAnimationFrame !== "function") return;
    const frame = requestAnimationFrame(() =>
      trigger.current?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [open]);
  if (visit) return null;
  return (
    <Button
      ref={trigger}
      type="button"
      variant="ghost"
      size="icon"
      aria-label="Pesquisar nome ou pedido"
      title="Pesquisar nome, celular, pedido ou produto"
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
      onClick={(event) => {
        if (openWorkspace) openWorkspace(controls, event.currentTarget);
        else onToggle();
      }}
      className={cn("h-11 w-11 shrink-0 rounded-full text-current hover:bg-white/10 hover:text-current", className)}
    >
      <Search aria-hidden="true" className="h-5 w-5 stroke-[1.8]" />
    </Button>
  );
}
