import { Bike } from "lucide-react";
import { EditIconButton } from "@/components/ui/EditIconButton";
import { CatalogSettingsSection } from "./CatalogSettingsSection";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import { ConvexHttpClient } from "convex/browser";
import { ConvexError } from "convex/values";
import { resolveConvexClientUrl } from "@/components/providers/convexUrl";
import { api } from "@/convex/_generated/api";
import {
  useOperatorAccess,
  newOperatorCredential,
} from "@/auth/sessionCredential";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  formatCheckoutMoney,
  parseCheckoutMoney,
} from "@/pages/catalog/_components/checkoutPayment";
import { toast } from "@/components/providers/operationToast";

export default function CatalogDeliverySettings({
  collapsible,
}: { collapsible?: boolean } = {}) {
  const { credential, operator } = useOperatorAccess();
  const permitted = Boolean(
    credential &&
    isManagerRole(operator?.role) &&
    (operator.units.includes("matriz") || operator.units.includes("*")),
  );
  const rates = useQuery(api.catalog.delivery.getRates, {});
  const [edit, setEdit] = useState<{
    version: number;
    urban: string;
    rural: string;
    reason: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const history = useQuery(
    api.catalog.delivery.history,
    permitted && showHistory
      ? {
          credential: credential!,
          unit: "matriz",
          paginationOpts: { numItems: 20, cursor },
        }
      : "skip",
  );
  const pending = useRef<{ key: string; requestId: string } | null>(null);
  const saving = useRef(false);
  if (!permitted) return null;
  const values =
    edit ??
    (rates
      ? {
          version: rates.version,
          urban: (rates.urbanCents / 100).toFixed(2).replace(".", ","),
          rural: (rates.ruralCents / 100).toFixed(2).replace(".", ","),
          reason: "",
        }
      : null);
  const urbanCents = values ? parseCheckoutMoney(values.urban) : null;
  const ruralCents = values ? parseCheckoutMoney(values.rural) : null;
  const request =
    values && urbanCents !== null && ruralCents !== null && values.reason.trim()
      ? {
          credential: credential!,
          unit: "matriz",
          expectedVersion: values.version,
          urbanCents,
          ruralCents,
          reason: values.reason.trim(),
        }
      : null;
  const retryPending = Boolean(
    request && pending.current?.key === JSON.stringify(request),
  );
  const update = (key: "urban" | "rural" | "reason", value: string) => {
    if (values) setEdit({ ...values, [key]: value });
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!request || !edit || saving.current) return;
    const args = request;
    const key = JSON.stringify(args);
    if (pending.current?.key !== key)
      pending.current = {
        key,
        requestId: newOperatorCredential(window.crypto),
      };
    saving.current = true;
    setBusy(true);
    try {
      if (!window.navigator.onLine) throw new Error("offline");
      const http = new ConvexHttpClient(
        resolveConvexClientUrl(
          import.meta.env.VITE_CONVEX_URL,
          import.meta.env.DEV,
          window.location.origin,
        ),
        { logger: false },
      );
      const saved = await http.mutation(api.catalog.delivery.saveRates, {
        ...args,
        requestId: pending.current.requestId,
      });
      setEdit({
        version: saved.version,
        urban: (saved.urbanCents / 100).toFixed(2).replace(".", ","),
        rural: (saved.ruralCents / 100).toFixed(2).replace(".", ","),
        reason: "",
      });
      pending.current = null;
      toast.success("Entrega atualizada.");
    } catch (error) {
      // A server rejection rolls back the mutation. A lost transport response may have committed.
      if (error instanceof ConvexError) pending.current = null;
      toast.error(
        error instanceof ConvexError &&
          error.data === "delivery_settings_conflict"
          ? "Configuração atualizada. Revise os valores."
          : "Não foi possível salvar. Tente novamente.",
      );
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };
  return (
    <CatalogSettingsSection
      id="catalog-delivery"
      title="Entrega do cardápio"
      icon={Bike}
      disclosure={collapsible ? "page" : undefined}
    >
      <p className="mt-1 text-sm text-muted-foreground">Matriz · Unidade 1</p>
      {!values ? (
        <p className="mt-4 text-sm">Carregando…</p>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-4">
          <fieldset className="space-y-2 rounded-lg border p-3" disabled={busy}>
            <label className="block text-sm">
              Entrega urbana
              <Input
                inputMode="decimal"
                value={values.urban}
                required
                onChange={(e) => update("urban", e.target.value)}
              />
            </label>
            <label className="block text-sm">
              Entrega rural
              <Input
                inputMode="decimal"
                value={values.rural}
                required
                onChange={(e) => update("rural", e.target.value)}
              />
            </label>
            <label className="block text-sm">
              Motivo
              <Input
                value={values.reason}
                required
                maxLength={300}
                onChange={(e) => update("reason", e.target.value)}
              />
            </label>
          </fieldset>
          {edit && rates && edit.version < rates.version && !retryPending && (
            <div role="alert" className="text-sm text-muted-foreground">
              <p>Configuração atualizada. Revise os valores.</p>
              <EditIconButton
                label="Editar taxas de entrega"
                disabled={busy}
                onClick={() => {
                  setEdit(null);
                  pending.current = null;
                }}
              />
            </div>
          )}
          <Button
            type="submit"
            disabled={
              busy ||
              !edit ||
              !values.reason.trim() ||
              parseCheckoutMoney(values.urban) === null ||
              parseCheckoutMoney(values.rural) === null ||
              (rates && values.version < rates.version && !retryPending)
            }
            aria-busy={busy}
          >
            {busy ? "Salvando…" : "Salvar"}
          </Button>
        </form>
      )}
      <Button
        type="button"
        variant="ghost"
        className="mt-4"
        onClick={() => {
          setShowHistory(!showHistory);
          setCursor(null);
        }}
      >
        Histórico
      </Button>
      {showHistory && (
        <div className="mt-2 space-y-3 text-sm">
          {!history ? (
            <p>Carregando…</p>
          ) : (
            <>
              {history.page.length === 0 && (
                <p>Nenhuma alteração registrada.</p>
              )}
              {history.page.map((event, index) => (
                <article
                  key={`${event.after.version}-${index}`}
                  className="space-y-1 rounded-lg border p-3"
                >
                  <p className="font-medium">
                    {event.actorName} ·{" "}
                    {new Date(event.timestamp).toLocaleString("pt-BR")}
                  </p>
                  <p>
                    Entrega urbana:{" "}
                    {formatCheckoutMoney(event.before.urbanCents)} →{" "}
                    {formatCheckoutMoney(event.after.urbanCents)}
                  </p>
                  <p>
                    Entrega rural:{" "}
                    {formatCheckoutMoney(event.before.ruralCents)} →{" "}
                    {formatCheckoutMoney(event.after.ruralCents)}
                  </p>
                  <p className="break-words text-muted-foreground">
                    {event.reason}
                  </p>
                </article>
              ))}
              {!history.isDone && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCursor(history.continueCursor)}
                >
                  Mais
                </Button>
              )}
              {cursor && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setCursor(null)}
                >
                  Voltar
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </CatalogSettingsSection>
  );
}
