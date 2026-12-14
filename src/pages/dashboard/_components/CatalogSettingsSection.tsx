import { ChevronDown, type LucideIcon } from "lucide-react";
import type { ReactNode, Ref } from "react";

export function CatalogSettingsSection({
  id,
  title,
  icon: Icon,
  disclosure,
  sectionRef,
  onOpen,
  children,
}: {
  id: string;
  title: string;
  icon: LucideIcon;
  disclosure?: "page" | "form";
  sectionRef?: Ref<HTMLDetailsElement>;
  onOpen?: (section: HTMLDetailsElement) => void;
  children: ReactNode;
}) {
  const titleId = `${id}-title`;
  if (!disclosure) {
    return (
      <section
        className="rounded-xl border bg-card p-4"
        aria-labelledby={titleId}
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        {children}
      </section>
    );
  }

  const Heading = disclosure === "page" ? "h2" : "h3";
  return (
    <details
      ref={sectionRef}
      name={disclosure === "page" ? "catalog-settings" : undefined}
      className="min-w-0 rounded-xl border bg-card open:border-foreground/30 [&[open]>summary_svg:last-child]:rotate-180"
      onToggle={(event) => {
        if (event.currentTarget.open) onOpen?.(event.currentTarget);
      }}
    >
      <summary className="list-none rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <Heading
          id={titleId}
          className="flex min-h-12 cursor-pointer items-center gap-2.5 px-3 py-2 text-sm font-semibold"
        >
          <Icon
            className="size-[18px] shrink-0 text-muted-foreground"
            aria-hidden
          />
          <span className="min-w-0 flex-1">{title}</span>
          <ChevronDown
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden
          />
        </Heading>
      </summary>
      <div className="min-w-0 border-t p-3">{children}</div>
    </details>
  );
}
