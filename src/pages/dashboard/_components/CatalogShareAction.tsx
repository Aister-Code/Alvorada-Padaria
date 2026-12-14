import { useState } from "react";
import { Popover } from "radix-ui";
import { BookOpen, Copy, ExternalLink, Share2 } from "lucide-react";
import { toast } from "@/components/providers/operationToast";
import { Button } from "@/components/ui/button";
import { HeaderSurfaceCloseButton } from "@/pages/catalog/page";

export function CatalogShareAction({
  catalogUrl,
  viewHref,
  actionLabel,
  allowSharing = true,
}: {
  catalogUrl: string;
  viewHref?: string;
  actionLabel: string;
  allowSharing?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const openHref = catalogUrl || viewHref;

  async function share(copy = false) {
    if (!allowSharing || !catalogUrl) return;
    try {
      if (!copy && navigator.share) {
        await navigator.share({
          title: "Cardápio Alvorada",
          text: "Confira nosso cardápio e faça seu pedido.",
          url: catalogUrl,
        });
      } else {
        await navigator.clipboard.writeText(catalogUrl);
        toast.success("Link do cardápio copiado.");
      }
      setOpen(false);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        toast.error("Não foi possível compartilhar. Tente copiar o link.");
    }
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={actionLabel}
          title={actionLabel}
          className="h-11 w-11 shrink-0 bg-transparent text-current hover:bg-white/10 hover:text-current dark:bg-transparent dark:text-current dark:hover:bg-white/10 dark:hover:text-current"
        >
          <BookOpen aria-hidden="true" className="h-5 w-5 stroke-[1.8]" />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={8}
          aria-label="Opções do cardápio"
          className="z-[70] max-h-[var(--radix-popover-content-available-height)] w-[min(22rem,calc(100vw-24px))] overflow-y-auto rounded-2xl border border-[#ded9cf] bg-[#fffdfa] p-2 text-[#27251f] shadow-xl dark:border-white/15 dark:bg-[#171712] dark:text-[#f4eee4]"
        >
          <div className="sticky top-0 z-10 flex items-center gap-2 bg-[#fffdfa] px-3 py-2 dark:bg-[#171712]">
            <h2 className="min-w-0 flex-1 font-extrabold">Cardápio online</h2>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center">
              <HeaderSurfaceCloseButton onClose={() => setOpen(false)} />
            </div>
          </div>
          {allowSharing && !catalogUrl && (
            <p
              role="status"
              className="mx-3 mb-2 rounded-lg bg-[#f8e7d5] p-2 text-sm text-[#8e421b] dark:bg-[var(--surface-expanded)] dark:text-[#f7c6a8]"
            >
              Endereço público pendente
            </p>
          )}
          {allowSharing && (
            <>
              <Button
                type="button"
                variant="ghost"
                className="min-h-12 w-full justify-start gap-3"
                disabled={!catalogUrl}
                onClick={() => void share()}
              >
                <Share2 aria-hidden="true" className="h-5 w-5" />
                Compartilhar
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="min-h-12 w-full justify-start gap-3"
                disabled={!catalogUrl}
                onClick={() => void share(true)}
              >
                <Copy aria-hidden="true" className="h-5 w-5" />
                Copiar link
              </Button>
            </>
          )}
          {openHref ? (
            <Button
              asChild
              variant="ghost"
              className="min-h-12 w-full justify-start gap-3"
            >
              <a
                href={openHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
              >
                <ExternalLink aria-hidden="true" className="h-5 w-5" />
                Abrir cardápio
              </a>
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              disabled
              className="min-h-12 w-full justify-start gap-3"
            >
              <ExternalLink aria-hidden="true" className="h-5 w-5" />
              Abrir cardápio
            </Button>
          )}
          {allowSharing && !catalogUrl && (
            <p className="px-3 py-2 text-sm">
              O gerente configura o endereço em WhatsApp manual.
            </p>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
