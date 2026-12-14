import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import {
  makeFunctionReference,
  type FunctionArgs,
  type FunctionReturnType,
  type ApiFromModules,
} from "convex/server";
import type * as Communication from "@/convex/operations/changeCommunication";
import type { Id } from "@/convex/_generated/dataModel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { ProductionStation } from "@/convex/production/contracts";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { PaymentMethodSelect } from "../catalog/_components/PaymentMethodSelect";
import {
  CatalogChoiceMarker,
  catalogChoiceRowClassName,
  catalogReadingTextClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { operationalSaveErrorMessage } from "../catalog/_components/operationalFeedback";
type Api = ApiFromModules<{
  changeCommunication: typeof Communication;
}>["changeCommunication"];
const contextRef = makeFunctionReference<
  "query",
  FunctionArgs<Api["context"]>,
  FunctionReturnType<Api["context"]>
>("operations/changeCommunication:context");
const recordRef = makeFunctionReference<
  "mutation",
  FunctionArgs<Api["record"]>,
  FunctionReturnType<Api["record"]>
>("operations/changeCommunication:record");
export function OrderChangeCommunication({
  scope,
  order,
  changeId,
  onClose,
}: {
  scope: { credential: string; unit: "matriz" };
  order: BasketOrder;
  changeId: Id<"orderChanges">;
  onClose: () => void;
}) {
  const data = useQuery(contextRef, {
    credential: scope.credential,
    unit: scope.unit,
    order,
    changeId,
  });
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const [step, setStep] = useState<"question" | "options">("question");
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [recipients, setRecipients] = useState<Record<string, string>>({});
  const [print, setPrint] = useState(false),
    [personallyCommunicated, setPersonallyCommunicated] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const flight = useRef(false),
    attempt = useRef<{ signature: string; id: string } | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closed = useRef(false);
  const initialized = useRef("");
  function finish() {
    if (closed.current) return;
    closed.current = true;
    onCloseRef.current();
  }
  const items = data?.items.filter((item) => !item.registered) ?? [];
  useEffect(() => {
    if (!data) return;
    if (!data.items.length || data.items.every((item) => item.registered)) {
      finish();
      return;
    }
    const stateKey = JSON.stringify([
      data.fingerprint,
      data.items.map((item) => [
        item.key,
        item.registered,
        item.preferredRecipient,
        item.recipients,
      ]),
    ]);
    if (initialized.current === stateKey) return;
    initialized.current = stateKey;
    setSelected((old) =>
      Object.fromEntries(
        data.items.map((item) => [
          item.key,
          old[item.key] ?? (!item.registered && item.recipients.length > 0),
        ]),
      ),
    );
    setRecipients((old) =>
      Object.fromEntries(
        data.items.map((item) => [
          item.key,
          old[item.key] ??
            item.preferredRecipient ??
            (item.recipients.length === 1
              ? `${item.recipients[0].station}:${item.recipients[0].id}`
              : ""),
        ]),
      ),
    );
  }, [data]);
  async function save() {
    if (flight.current || !data) return;
    const chosen = items
      .filter((item) => selected[item.key])
      .map((item) => {
        const recipient = item.recipients.find(
          (p) => `${p.station}:${p.id}` === recipients[item.key],
        );
        return recipient
          ? {
              key: item.key,
              recipientId: recipient.id,
              station: recipient.station as ProductionStation,
            }
          : null;
      });
    if (!chosen.length || chosen.some((item) => !item)) {
      setError(
        "Selecione os itens alterados e o responsável por cada comunicação.",
      );
      return;
    }
    const payload = {
      credential: scope.credential,
      unit: scope.unit,
      order,
      changeId,
      expectedFingerprint: data.fingerprint,
      selected: chosen.filter((item) => item !== null),
      print: print && data.printingAvailable,
      personallyCommunicated,
    };
    const signature = JSON.stringify(payload);
    if (attempt.current?.signature !== signature)
      attempt.current = { signature, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await http.mutation(recordRef, {
        ...payload,
        operationId: attempt.current.id,
      });
      feedback.show({
        kind: "success",
        message: result.queuedForSend
          ? "Alteração registrada para o envio ao preparo."
          : personallyCommunicated
            ? "Comunicação ao responsável confirmada."
            : "Alteração encaminhada ao responsável.",
      });
      attempt.current = null;
      finish();
    } catch (e) {
      setError(operationalSaveErrorMessage(e));
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <OperationalDialog
      open
      title={step === "question" ? "Alterações salvas" : "Comunicar alteração"}
      busy={busy}
      onClose={() => !busy && finish()}
      footer={
        step === "question" ? (
          <div className="grid gap-2">
            <Button
              className="min-h-12 w-full font-bold"
              disabled={!data}
              onClick={() => setStep("options")}
            >
              Sim, comunicar
            </Button>
            <Button
              variant="contextual"
              className="min-h-11 w-full"
              onClick={finish}
            >
              Não, voltar ao pedido
            </Button>
          </div>
        ) : (
          <Button
            className="min-h-12 w-full font-bold"
            disabled={busy || !items.some((item) => selected[item.key])}
            onClick={() => void save()}
          >
            {busy ? "Registrando..." : "Registrar comunicação"}
          </Button>
        )
      }
    >
      {feedback.node}
      {!data ? (
        <p role="status">Conferindo itens alterados...</p>
      ) : (
        <div className={`min-w-0 space-y-3 ${catalogReadingTextClassName}`}>
          <p className="font-semibold">
            {data.customer}{" "}
            <span className="whitespace-nowrap">· {data.number}</span>
          </p>
          {step === "question" ? (
            <p className="text-[length:var(--catalog-text-lg,20px)] font-semibold">
              Comunicar esta alteração ao setor responsável?
            </p>
          ) : (
            <>
              {items.map((item) => (
                <div
                  key={item.key}
                  className="border-b border-[var(--catalog-divider)] pb-3"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={!!selected[item.key]}
                    aria-label={`Comunicar alteração de ${item.name}`}
                    disabled={busy || !item.recipients.length}
                    className={`${catalogChoiceRowClassName} flex min-h-11 w-full items-start gap-3 text-left`}
                    onClick={() =>
                      setSelected((old) => ({
                        ...old,
                        [item.key]: !old[item.key],
                      }))
                    }
                  >
                    <CatalogChoiceMarker
                      active={!!selected[item.key]}
                      disabled={busy || !item.recipients.length}
                    />
                    <span className="min-w-0">
                      <strong className="block">{item.name}</strong>
                      <span className="mt-1 block whitespace-pre-line">
                        {item.request}
                      </span>
                    </span>
                  </button>
                  {!item.recipients.length && (
                    <p role="status" className="mt-2 text-sm">
                      Nenhum responsável disponível para este item.
                    </p>
                  )}
                  {selected[item.key] && (
                    <div className="mt-2 space-y-2">
                      {item.recipients.length ? (
                        <label className="block space-y-1">
                          <span className="text-sm font-semibold">
                            Setor e responsável
                          </span>
                          <PaymentMethodSelect
                            value={recipients[item.key] || ""}
                            onChange={(event) =>
                              setRecipients((old) => ({
                                ...old,
                                [item.key]: event.target.value,
                              }))
                            }
                            disabled={busy}
                            aria-label={`Responsável por ${item.name}`}
                          >
                            <option value="" disabled>
                              Escolher responsável
                            </option>
                            {item.recipients.map((p) => (
                              <option
                                key={`${p.station}:${p.id}`}
                                value={`${p.station}:${p.id}`}
                              >
                                {p.label} · {p.code} · {p.name}
                              </option>
                            ))}
                          </PaymentMethodSelect>
                        </label>
                      ) : (
                        <p role="status">
                          Nenhum responsável disponível para este item.
                        </p>
                      )}
                      {!item.forwarded && (
                        <p className="text-sm text-muted-foreground">
                          Segue com o pedido ao enviar para preparo.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {items.some((item) => item.forwarded) && (
                <>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={print}
                    disabled={busy || !data.printingAvailable}
                    onClick={() => setPrint((value) => !value)}
                    className="flex min-h-11 w-full items-center gap-3 text-left"
                  >
                    <CatalogChoiceMarker
                      active={print}
                      disabled={busy || !data.printingAvailable}
                    />
                    <span>
                      Imprimir correção dos itens selecionados
                      {!data.printingAvailable && (
                        <span className="block text-sm text-muted-foreground">
                          Impressora ainda não configurada.
                        </span>
                      )}
                    </span>
                  </button>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={personallyCommunicated}
                    disabled={busy}
                    onClick={() => setPersonallyCommunicated((value) => !value)}
                    className="flex min-h-11 w-full items-center gap-3 text-left"
                  >
                    <CatalogChoiceMarker
                      active={personallyCommunicated}
                      disabled={busy}
                    />
                    <span>Já comuniquei o setor responsável</span>
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </OperationalDialog>
  );
}
