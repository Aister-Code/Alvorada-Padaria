import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import { MapPin } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { DispatchScope } from "@/convex/operations/dispatchAccess";
import type { OrderCardSummary } from "@/convex/operations/orderCardContracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { useClientRequests } from "../clientes/clientRequests";
import { DeliveryRouteControl } from "./DeliveryRouteControl";

type Placement = "flag" | "destination" | "menu" | "review";
type ChangeAction =
  "flag" | "unflag" | "submit" | "withdraw" | "approve" | "reject";
const labels = {
  flag: "Localização imprecisa",
  unflag: "Sinalização retirada",
  submit: "Correção enviada",
  approve: "Localização validada",
  reject: "Correção recusada",
  withdraw: "Correção retirada",
};
const suggestionLabels = {
  pending: "Correção em análise",
  approved: "Localização validada",
  rejected: "Correção recusada",
  withdrawn: "Correção retirada",
};

export function DeliveryLocationControl({
  scope,
  order,
  address,
  placement,
  routeBlocked = false,
  routeInHeading = false,
}: {
  scope: DispatchScope;
  order: BasketOrder;
  address?: OrderCardSummary["deliveryAddress"];
  placement: Placement;
  routeBlocked?: boolean;
  routeInHeading?: boolean;
}) {
  const args = { ...scope, order };
  const data = useQuery(api.operations.deliveryCorrections.detail, args);
  const http = useClientRequests();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const positionRequest = useRef(0);
  const hasPoint = Boolean(latitude.trim() || longitude.trim());
  const point =
    hasPoint && latitude.trim() && longitude.trim()
      ? {
          latitude: Number(latitude.replace(",", ".")),
          longitude: Number(longitude.replace(",", ".")),
        }
      : undefined;
  const validPoint =
    point &&
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    Math.abs(point.latitude) <= 90 &&
    Math.abs(point.longitude) <= 180;
  async function save(action: ChangeAction) {
    if (busy || !data) return;
    setFeedback("");
    setBusy(true);
    try {
      await http.mutation(api.operations.deliveryCorrections.change, {
        ...args,
        expectedVersion: data.version,
        action,
        note,
        ...(action === "submit" && validPoint ? { point } : {}),
      });
      close();
      setFeedback(labels[action]);
    } catch {
      setFeedback(
        "Não foi possível salvar. Confira a solicitação atual e tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  function show(value = "") {
    setNote(value);
    setLatitude("");
    setLongitude("");
    setFeedback("");
    setOpen(true);
  }
  function close() {
    positionRequest.current += 1;
    setOpen(false);
  }
  function usePosition() {
    if (!navigator.geolocation) {
      setFeedback(
        "Localização indisponível. Informe a referência ou as coordenadas.",
      );
      return;
    }
    const request = ++positionRequest.current;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request !== positionRequest.current) return;
        setLatitude(coords.latitude.toFixed(6));
        setLongitude(coords.longitude.toFixed(6));
        setFeedback("Confira o ponto antes de enviar.");
      },
      () => {
        if (request === positionRequest.current)
          setFeedback(
            "Não foi possível obter a localização. Informe a referência ou as coordenadas.",
          );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }
  const route =
    placement === "destination" && !routeBlocked && !routeInHeading ? (
      <DeliveryRouteControl address={address} point={data?.approved?.point} />
    ) : null;
  if (!data) return route;
  const flag = placement === "flag";
  const review = placement === "review";
  const suggestion = data.suggestion;
  const menu = placement === "menu";
  const status = feedback && (
    <p className="text-sm" role="status">
      {feedback}
    </p>
  );
  return (
    <div className="min-w-0 space-y-2">
      {route}
      {flag && data.canFlag && (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full whitespace-normal"
          onClick={() => show(data.flag?.note)}
        >
          <MapPin aria-hidden="true" className="size-4" />
          {data.flag
            ? "Localização imprecisa · Editar"
            : "Assinalar localização imprecisa"}
        </Button>
      )}
      {placement === "destination" && data.flag && (
        <div className="space-y-1 rounded-lg bg-amber-50 p-2 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-100">
          <p className="font-semibold">Correção solicitada pelo atendimento</p>
          {data.flag.note && <p className="break-words">{data.flag.note}</p>}
        </div>
      )}
      {(menu || (placement === "destination" && (data.flag || routeBlocked))) &&
        data.canSubmit && (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full"
            onClick={() => show()}
          >
            <MapPin aria-hidden="true" className="size-4" /> Corrigir
            localização
          </Button>
        )}
      {suggestion && !flag && (
        <div className="space-y-2 text-sm">
          <p className="font-semibold">{suggestionLabels[suggestion.state]}</p>
          {(review || menu) && (
            <>
              <p>
                Referência registrada ·{" "}
                {data.originalReference || "Sem referência"}
              </p>
              {suggestion.reference && (
                <p className="break-words">
                  Referência sugerida · {suggestion.reference}
                </p>
              )}
              {suggestion.point && (
                <DeliveryRouteControl
                  address={undefined}
                  point={suggestion.point}
                  label="Conferir ponto sugerido"
                />
              )}
              <p>Enviada por {suggestion.submitted.actor.name}</p>
            </>
          )}
          {(review || menu) && data.canDecide && (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={busy || !data.canApprove}
                onClick={() => void save("approve")}
              >
                Validar correção
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => void save("reject")}
              >
                Recusar correção
              </Button>
              {!data.canApprove && (
                <p>O endereço do pedido mudou. Confira o destino vigente.</p>
              )}
            </div>
          )}
        </div>
      )}
      {menu && data.canWithdraw && (
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => void save("withdraw")}
        >
          Retirar correção enviada
        </Button>
      )}
      {menu && data.hasHistory && (
        <InlineOrderSection title="Registros de localização">
          <LocationHistory scope={scope} order={order} />
        </InlineOrderSection>
      )}
      {!open && status}
      <OperationalDialog
        open={open}
        onClose={close}
        title={flag ? "Localização imprecisa" : "Corrigir localização"}
      >
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (flag || !hasPoint || validPoint)
              void save(flag ? "flag" : "submit");
          }}
        >
          {!flag && (
            <p className="text-sm">
              Referência registrada ·{" "}
              {data.originalReference || "Sem referência"}
            </p>
          )}
          <label className="block space-y-1">
            <span>
              {flag ? "O que precisa ser conferido?" : "Nova referência"}
            </span>
            <Textarea
              value={note}
              maxLength={400}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          {!flag && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <label className="min-w-0">
                  Latitude
                  <Input
                    inputMode="decimal"
                    value={latitude}
                    onChange={(event) => setLatitude(event.target.value)}
                  />
                </label>
                <label className="min-w-0">
                  Longitude
                  <Input
                    inputMode="decimal"
                    value={longitude}
                    onChange={(event) => setLongitude(event.target.value)}
                  />
                </label>
              </div>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 w-full"
                onClick={usePosition}
              >
                Usar minha localização
              </Button>
              {hasPoint && !validPoint && (
                <p className="text-sm">Confira a latitude e a longitude.</p>
              )}
              {validPoint && (
                <DeliveryRouteControl
                  address={undefined}
                  point={point}
                  label="Conferir ponto no mapa"
                />
              )}
            </>
          )}
          {status}
          <Button
            className="min-h-11 w-full"
            type="submit"
            disabled={
              busy ||
              (!flag &&
                ((!note.trim() && !validPoint) || (hasPoint && !validPoint)))
            }
          >
            {flag ? "Solicitar correção" : "Enviar correção"}
          </Button>
          {flag && data.flag && (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full"
              disabled={busy}
              onClick={() => void save("unflag")}
            >
              Retirar sinalização
            </Button>
          )}
        </form>
      </OperationalDialog>
    </div>
  );
}

function LocationHistory({
  scope,
  order,
}: {
  scope: DispatchScope;
  order: BasketOrder;
}) {
  const events = useQuery(api.operations.deliveryCorrections.history, {
    ...scope,
    order,
  });
  return (
    <ul className="divide-y divide-border text-sm">
      {events?.map((event) => (
        <li key={event._id} className="break-words py-2">
          <p className="font-semibold">
            {labels[event.action as ChangeAction]}
          </p>
          <p>
            {event.fact.actor.name} ·{" "}
            {new Date(event.fact.at).toLocaleString("pt-BR")}
          </p>
          {event.note && <p>{event.note}</p>}
        </li>
      ))}
    </ul>
  );
}
