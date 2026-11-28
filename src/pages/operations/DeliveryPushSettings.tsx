import { useContext, useEffect, useState } from "react";
import { useQuery } from "convex/react";
import { OperatorContext } from "@/auth/sessionCredential";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { OperationalMenuGroup } from "../dashboard/_components/OperationalMenuSection";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import { useClientRequests } from "../clientes/clientRequests";
import {
  pushPreference,
  pushBindDevice,
  pushStatus,
  pushSubscribe,
  pushUnsubscribe,
} from "./deliveryPushApi";
import {
  createOperationalSubscription,
  existingPushDeviceId,
  pushDeviceId,
  pushVibrationStorageKey,
  savedPushVibration,
  supportsOperationalPush,
} from "./deliveryPushBrowser";
export function DeliveryPushDeviceBinding({
  credential,
}: {
  credential: string | null;
}) {
  const deviceId = existingPushDeviceId();
  return credential && deviceId ? (
    <DeviceBinding
      key={credential}
      credential={credential}
      deviceId={deviceId}
    />
  ) : null;
}
function DeviceBinding({
  credential,
  deviceId,
}: {
  credential: string;
  deviceId: string;
}) {
  const http = useClientRequests();
  useEffect(() => {
    let complete = false,
      disposed = false,
      flight = false;
    const bind = () => {
      if (complete || disposed || flight || !navigator.onLine) return;
      flight = true;
      void http
        .mutation(pushBindDevice, { credential, deviceId })
        .then(() => {
          complete = true;
        })
        .catch(() => {})
        .finally(() => {
          flight = false;
        });
    };
    bind();
    window.addEventListener("online", bind);
    document.addEventListener("visibilitychange", bind);
    return () => {
      disposed = true;
      window.removeEventListener("online", bind);
      document.removeEventListener("visibilitychange", bind);
    };
  }, [credential, deviceId, http]);
  return null;
}
export function DeliveryPushSettings() {
  const access = useContext(OperatorContext);
  const unit = access?.operator?.units.find((u) => u !== "*") ?? "matriz";
  if (
    !access?.credential ||
    !hasOperationalRole(access.operator, ["gerente", "delivery"], unit)
  )
    return null;
  return (
    <OperationalMenuGroup title="Notificações de entrega">
      <TrackingBoundary audience="operator">
        <Settings credential={access.credential} unit={unit} />
      </TrackingBoundary>
    </OperationalMenuGroup>
  );
}
function Settings({ credential, unit }: { credential: string; unit: string }) {
  const [deviceId] = useState(pushDeviceId),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [vibration, setVibration] = useState(savedPushVibration);
  const http = useClientRequests();
  const scope = deviceId ? { credential, unit, deviceId } : null;
  const status = useQuery(pushStatus, scope ?? "skip");
  const supported = supportsOperationalPush();
  const requestedVibration = status?.subscribed ? status.vibration : vibration;
  const active =
    status?.subscribed &&
    status.enabled &&
    supported &&
    Notification.permission === "granted";
  async function enable() {
    if (
      !scope ||
      !status?.enabled ||
      !supported ||
      busy ||
      status.origin !== window.location.origin
    )
      return;
    // The browser permission prompt must remain directly tied to this click.
    const permission = Notification.requestPermission();
    setBusy(true);
    setMessage("");
    try {
      const subscription = await createOperationalSubscription(
        permission,
        status.publicKey,
      );
      await http.mutation(pushSubscribe, {
        ...scope,
        ...subscription,
        origin: window.location.origin,
        vibration: requestedVibration,
      });
      setMessage("Notificações ativadas neste aparelho.");
    } catch (error) {
      setMessage(
        error instanceof Error && error.message === "push_permission_denied"
          ? "Permissão não concedida. Ative as notificações nas configurações do navegador."
          : "Não foi possível ativar. Confira a conexão e tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function disable() {
    if (!scope || busy) return;
    setBusy(true);
    setMessage("");
    try {
      await http.mutation(pushUnsubscribe, scope);
      setMessage("Notificações desativadas neste aparelho.");
    } catch {
      setMessage("Não foi possível desativar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  async function changeVibration(value: boolean) {
    if (busy) return;
    if (status?.subscribed && scope) {
      setBusy(true);
      try {
        await http.mutation(pushPreference, { ...scope, vibration: value });
      } catch {
        setMessage("Não foi possível salvar a preferência. Tente novamente.");
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    setVibration(value);
    try {
      localStorage.setItem(pushVibrationStorageKey, String(value));
    } catch {
      /* the preference remains valid for this view */
    }
  }
  return (
    <div className="space-y-3 px-2 text-sm">
      <p role="status">
        {!deviceId
          ? "Permita o armazenamento deste navegador para configurar o aparelho."
          : !window.isSecureContext
            ? "Disponível após habilitar um endereço HTTPS para o sistema."
            : !supported
              ? "Este navegador não oferece push. No iPhone, adicione o sistema à Tela de Início e abra pelo ícone."
              : !status
                ? "Carregando..."
                : !status.enabled
                  ? "Comunicação externa em espera. As notificações serão habilitadas junto com o HTTPS."
                  : status.origin !== window.location.origin
                    ? "Abra o endereço HTTPS configurado para ativar as notificações."
                    : active
                      ? "Ativas neste aparelho, enquanto seu acesso estiver válido."
                      : "Ative para receber avisos de entrega neste aparelho."}
      </p>
      <Button
        className="min-h-11 h-auto w-full whitespace-normal"
        disabled={
          busy ||
          !status?.enabled ||
          !supported ||
          !scope ||
          status.origin !== window.location.origin
        }
        onClick={() => void (active ? disable() : enable())}
      >
        {busy
          ? "Salvando…"
          : active
            ? "Desativar neste aparelho"
            : "Ativar notificações neste aparelho"}
      </Button>
      {status?.subscribed && !active && (
        <Button
          variant="outline"
          disabled={busy}
          className="min-h-11 h-auto w-full whitespace-normal"
          onClick={() => void disable()}
        >
          Desativar neste aparelho
        </Button>
      )}
      <label className="flex min-h-11 items-center justify-between gap-3">
        <span>Solicitar vibração</span>
        <Switch
          aria-label="Solicitar vibração"
          checked={requestedVibration}
          disabled={busy}
          onCheckedChange={(value) => void changeVibration(value)}
        />
      </label>
      <p className="text-muted-foreground">
        Som e vibração dependem do aparelho, do navegador e do modo Não
        Perturbe. O aviso não confirma recebimento nem saída.
      </p>
      {message && (
        <p role="status" className="font-semibold">
          {message}
        </p>
      )}
    </div>
  );
}
