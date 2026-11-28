import { useState } from "react";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { OperationalMenuGroup } from "./OperationalMenuSection";
import { operationalWorker } from "@/pages/operations/deliveryPushBrowser";
import {
  authorizationPreferences,
  saveAuthorizationPreferences,
} from "./authorizationFeedback";

export function AuthorizationAlertSettings({ guide = true }: { guide?: boolean } = {}) {
  const [preferences, setPreferences] = useState(authorizationPreferences);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const supported =
    typeof Notification !== "undefined" && window.isSecureContext;
  const [permission, setPermission] = useState(() =>
    supported ? Notification.permission : "denied",
  );
  const save = (next: typeof preferences) => {
    setPreferences(next);
    saveAuthorizationPreferences(next);
  };
  return (
    <OperationalMenuGroup title="Alertas de autorização" guide={guide} icon={guide ? undefined : BellRing}>
      <div className="space-y-3 px-2 text-sm">
        <label className="flex min-h-11 items-center justify-between gap-3">
          <span>Solicitar vibração</span>
          <Switch
            aria-label="Vibração nas autorizações"
            checked={preferences.vibration}
            onCheckedChange={(vibration) => save({ ...preferences, vibration })}
          />
        </label>
        {supported && permission === "granted" ? (
          <label className="flex min-h-11 items-center justify-between gap-3">
            <span>Usar aviso do celular</span>
            <Switch
              aria-label="Aviso do celular nas autorizações"
              checked={preferences.system}
              onCheckedChange={(system) => save({ ...preferences, system })}
            />
          </label>
        ) : (
          <Button
            type="button"
            variant="contextual"
            className="min-h-11 h-auto w-full whitespace-normal"
            disabled={!supported || busy}
            onClick={async () => {
              if (!supported || busy) return;
              // Permission is requested only by this explicit click.
              const request = Notification.requestPermission();
              setBusy(true);
              setMessage("");
              try {
                const result = await request;
                setPermission(result);
                if (result === "granted") {
                  save({ ...preferences, system: true });
                  try {
                    await operationalWorker();
                  } catch {
                    /* desktop Notification may still be supported */
                  }
                  setMessage("Aviso do celular ativado.");
                } else
                  setMessage(
                    "Permita as notificações nas configurações do navegador. O alerta na tela continua ativo.",
                  );
              } catch {
                setMessage(
                  "Não foi possível ativar o aviso do celular. O alerta na tela continua ativo.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Ativando…" : "Ativar aviso no celular"}
          </Button>
        )}
        <p className="text-muted-foreground">
          Vibração conforme o aparelho. O som segue as configurações do celular.
          Com o sistema aberto e conectado.
        </p>
        {message && <p role="status">{message}</p>}
      </div>
    </OperationalMenuGroup>
  );
}
