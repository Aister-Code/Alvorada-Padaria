import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { useContext, useState } from "react";
import { useQuery } from "convex/react";
import { Popover } from "radix-ui";
import { Repeat2, MessageCircle } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { OperatorContext } from "@/auth/sessionCredential";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import { chatContext } from "@/pages/chat/api";
import { Button } from "@/components/ui/button";
import { CatalogChoiceMarker } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { HeaderSurfaceCloseButton } from "@/pages/catalog/page";
import { hasProductionFunction } from "../_lib/modules";
import { formatRoleLabel } from "../_lib/roleLabel";
import { CatalogShareAction } from "./CatalogShareAction";

export function StaffActions({
  unit,
  activeFunction,
  catalogOnly = false,
  catalogViewHref,
}: {
  unit: string;
  activeFunction?: string;
  catalogOnly?: boolean;
  catalogViewHref?: string;
}) {
  const access = useContext(OperatorContext);
  if (!access?.credential || !access.operator) return null;
  return (
    <Actions
      credential={access.credential}
      unit={unit}
      operator={access.operator}
      activeFunction={activeFunction}
      catalogOnly={catalogOnly}
      catalogViewHref={catalogViewHref}
    />
  );
}
function Actions({
  credential,
  unit,
  operator,
  activeFunction,
  catalogOnly,
  catalogViewHref,
}: {
  credential: string;
  unit: string;
  activeFunction?: string;
  catalogOnly: boolean;
  catalogViewHref?: string;
  operator: NonNullable<
    NonNullable<React.ContextType<typeof OperatorContext>>["operator"]
  >;
}) {
  const navigation = useContext(OperationalNavigationContext);
  const [open, setOpen] = useState(false);
  const channel = useQuery(api.operations.manualChannels.read, {
    credential,
    unit,
  });
  const chat = useQuery(
    chatContext,
    catalogOnly
      ? "skip"
      : {
          scope: { audience: "operator", credential, unit },
        },
  );
  const posts = useQuery(
    api.production.stations.access,
    catalogOnly ? "skip" : { credential, unit },
  );
  const modes = [
    {
      page: "venda" as const,
      label: "Atendimento · PDV",
      roles: ["atendente", "caixa", "gerente"],
    },
    { page: "caixa" as const, label: "Caixa", roles: ["caixa", "gerente"] },
    {
      page: "producao" as const,
      label: "Produção",
      roles: ["producao"],
    },
    {
      page: "separacao" as const,
      label: "Separação e conferência",
      roles: ["separacao", "atendente", "caixa", "gerente"],
    },
    {
      page: "entregas" as const,
      label: "Entregas",
      roles: ["delivery", "gerente"],
    },
    {
      page: "estoque" as const,
      label: "Estoque",
      roles: ["estoque", "atendente", "caixa", "gerente"],
    },
  ].filter((mode) => {
    if (mode.page === "producao") return hasProductionFunction(operator, unit);
    if (mode.page === "separacao") {
      return Boolean(posts?.manager || posts?.stations.includes("separacao"));
    }
    return hasOperationalRole(operator, mode.roles, unit);
  });
  const currentFunction = activeFunction ?? navigation?.page ?? "dashboard";
  const currentMode = modes.find(
    (mode) => mode.page === currentFunction || mode.label === currentFunction,
  );
  const functionLabel =
    currentMode?.label ??
    (
      {
        dashboard: "Centro de Operações",
        whatsapp: "Conversas",
        presencial: "Balcão e mesas",
        delivery: "Pedidos para entrega",
        producao: "Produção",
      } as Record<string, string>
    )[currentFunction] ??
    currentFunction;
  const viewHref =
    unit === "matriz" &&
    (operator.units.includes("matriz") || operator.units.includes("*"))
      ? (catalogViewHref ?? "/cardapio")
      : undefined;
  const catalogAction =
    channel?.share || viewHref ? (
      <CatalogShareAction
        key={unit}
        catalogUrl={channel?.share ? channel.catalogUrl : ""}
        allowSharing={Boolean(channel?.share)}
        viewHref={viewHref}
        actionLabel={
          channel?.share && !catalogViewHref
            ? "Compartilhar cardápio"
            : "Cardápio"
        }
      />
    ) : null;
  if (catalogOnly) return catalogAction;
  return (
    <>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 shrink-0 rounded-full text-current"
            aria-label="Funções disponíveis"
            title="Funções disponíveis"
          >
            <Repeat2 className="h-5 w-5" />
          </Button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="end"
            sideOffset={8}
            collisionPadding={8}
            className="z-[70] max-h-[var(--radix-popover-content-available-height)] w-[min(22rem,calc(100vw-24px))] overflow-y-auto rounded-2xl border border-[#ded9cf] bg-[#fffdfa] p-2 text-[#27251f] shadow-xl dark:border-white/15 dark:bg-[#171712] dark:text-[#f4eee4]"
          >
            <div className="sticky top-0 z-10 flex items-start gap-2 border-b border-border bg-[#fffdfa] px-3 py-2 dark:bg-[#171712]">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="break-words font-extrabold">{operator.name}</p>
                <p className="text-sm">
                  Perfil: {formatRoleLabel(operator.role)}
                </p>
                <p className="text-sm">Função aberta: {functionLabel}</p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center">
                <HeaderSurfaceCloseButton onClose={() => setOpen(false)} />
              </div>
            </div>
            <p className="px-3 py-2 font-extrabold">Funções disponíveis</p>
            {navigation &&
              modes.map((m) => (
                <button
                  type="button"
                  key={m.page}
                  aria-current={
                    currentMode?.page === m.page ? "page" : undefined
                  }
                  className="flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left font-semibold hover:bg-black/5 dark:hover:bg-white/5"
                  onClick={() => {
                    navigation.navigate(m.page);
                    setOpen(false);
                  }}
                >
                  <CatalogChoiceMarker active={currentMode?.page === m.page} />
                  {m.label}
                </button>
              ))}
            {chat?.available && navigation && (
              <button
                type="button"
                className="flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left font-semibold"
                onClick={() => {
                  navigation.navigate("whatsapp");
                  setOpen(false);
                }}
              >
                <MessageCircle className="h-5 w-5" />
                Conversas
              </button>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {catalogAction}
    </>
  );
}
