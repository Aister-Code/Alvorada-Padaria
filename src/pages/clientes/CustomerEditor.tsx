import { CustomerAddressFields, ClientChoice } from "./CustomerAddressFields";
import { CustomerRegistrationInfo } from "./CustomerRegistrationInfo";
import { InlineOrderSection } from "@/pages/catalog/_components/InlineOrderSection";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import { useId, useRef, useState } from "react";
import { usePaginatedQuery, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { OperationalDialog } from "@/pages/dashboard/_components/OperationalDialog";
import { catalogContactFieldClassName } from "@/pages/catalog/_components/CatalogContactFields";
import { toast } from "@/components/providers/operationToast";
import { formatExistingBrazilianPhone, maskBrazilianPhone } from "@/lib/brazilianPhone";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import {
  defaultClientCity,
  defaultClientUf,
  defaultClientCep,
  formatClientCode,
  type ClientAddress,
} from "@/convex/clients/contracts";
import {
  clientErrorMessage,
  clientRequestId,
  useClientRequests,
  type ClientProfile,
  type ClientSummary,
} from "./clientRequests";

type Props = {
  unit: string;
  clientId?: Id<"clientRegistrations">;
  onClose: () => void;
  onSaved: (client: ClientSummary) => void;
  saveLabel?: string;
};
export { ClientChoice } from "./CustomerAddressFields";
const actions: Record<string, string> = {
  general_client_created: "Consumidor final cadastrado",
  catalog_client_created: "Cadastro pelo cardápio",
  catalog_client_updated: "Atualização pelo cardápio",
  legacy_client_linked: "Histórico vinculado",
  client_saved: "Dados salvos",
  rural_condition_changed: "Condição de entrega ajustada",
  cpf_exception_authorized: "Cadastro sem CPF autorizado",
  cpf_authorization_requested: "Autorização solicitada",
  client_issue_resolved: "Observação resolvida",
  client_capacity_extended: "Limite ampliado",
  client_selected_for_order: "Cliente selecionado no pedido",
};
function ClientHistory({
  unit,
  clientId,
}: {
  unit: string;
  clientId: Id<"clientRegistrations">;
}) {
  const { credential } = useOperatorAccess();
  const history = usePaginatedQuery(
    api.clients.manage.history,
    credential ? { credential, unit, clientId } : "skip",
    { initialNumItems: 10 },
  );
  return (
    <section className="space-y-2 border-t border-border pt-4">
      <h3 className={catalogSectionTitleClassName}>Histórico</h3>
      {history.results.map((event) => (
        <div
          key={event._id}
          className="text-inherit text-[#4f534a] dark:text-[#d8d1c5]"
        >
          <p className="font-medium text-foreground">
            {actions[event.action] ?? "Atualização cadastral"}
          </p>
          <p>{event.reason}</p>
          <p>
            {event.actor.kind === "system"
              ? "Sistema"
              : `Colaborador ${event.actor.id}`}{" "}
            · {new Date(event.timestamp).toLocaleString("pt-BR")}
          </p>
          {event.nextLimit && (
            <p>
              {event.previousLimit} → {event.nextLimit}
            </p>
          )}
        </div>
      ))}
      {history.status === "CanLoadMore" && (
        <Button
          type="button"
          variant="ghost"
          onClick={() => history.loadMore(10)}
        >
          Ver mais
        </Button>
      )}
    </section>
  );
}

function EditorForm({
  unit,
  initial,
  latest,
  onClose,
  onSaved,
  saveLabel = "Salvar",
}: Props & { initial?: ClientProfile; latest?: ClientProfile }) {
  const { credential, operator } = useOperatorAccess();
  const http = useClientRequests();
  const manager = isManagerRole(operator?.role);
  const [name, setName] = useState(initial?.name ?? "");
  const [phone, setPhone] = useState(formatExistingBrazilianPhone(initial?.phone));
  const [originalPhone, setOriginalPhone] = useState(initial?.phone ?? "");
  const [cpf, setCpf] = useState(initial?.cpf ?? "");
  const [addresses, setAddresses] = useState<ClientAddress[]>(
    initial?.addresses ?? [],
  );
  const [rural, setRural] = useState(initial?.ruralCustomer ?? false);
  const [ruralTouched, setRuralTouched] = useState(false);
  const [authorized, setAuthorized] = useState(initial?.cpfAuthorized ?? false);
  const [authorizationTouched, setAuthorizationTouched] = useState(false);
  const [requestAuthorization, setRequestAuthorization] = useState(false);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cpfError, setCpfError] = useState("");
  const [expectedVersion, setExpectedVersion] = useState(initial?.version);
  const retry = useRef<{ payload: string; id: string } | null>(null);
  const formId = useId();
  const updateAddress = (index: number, patch: Partial<ClientAddress>) =>
    setAddresses((items) =>
      items.map((address, i) =>
        i === index ? { ...address, ...patch } : address,
      ),
    );
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading || !credential) return;
    const data = {
      unit,
      clientId: initial?._id,
      expectedVersion,
      profile: { name, phone: phone === formatExistingBrazilianPhone(originalPhone) ? originalPhone : phone, addresses },
      cpf,
      ...(manager && ruralTouched ? { ruralOverride: rural } : {}),
      ...(manager && authorizationTouched
        ? { authorizeWithoutCpf: authorized }
        : {}),
      ...(requestAuthorization ? { requestAuthorization: true } : {}),
      reason: reason.trim() || undefined,
    };
    const payload = JSON.stringify(data);
    if (retry.current?.payload !== payload)
      retry.current = { payload, id: clientRequestId() };
    setLoading(true);
    setError("");
    setCpfError("");
    try {
      const result = await http.mutation(api.clients.manage.save, {
        ...data,
        credential,
        requestId: retry.current.id,
      });
      toast.success("Dados salvos!");
      onSaved(result);
      onClose();
    } catch (failure) {
      if (
        failure instanceof ConvexError &&
        failure.data === "client_invalid_cpf"
      )
        setCpfError(clientErrorMessage(failure));
      else setError(clientErrorMessage(failure));
    } finally {
      setLoading(false);
    }
  };
  const needsReason = manager && (ruralTouched || authorizationTouched);
  const general = initial?.kind === "general";
  return (
    <OperationalDialog
      open
      title={
        initial
          ? `${formatClientCode(initial.code)} · ${initial.name}`
          : "Novo cliente"
      }
      onClose={onClose}
      busy={loading}
      footer={
        !general && (
          <div className="flex gap-3">
            <Button
              type="submit"
              form={formId}
              className={`min-h-11 flex-1 font-bold ${catalogReadingTextClassName}`}
              disabled={
                loading ||
                !name.trim() ||
                !phone.trim() ||
                (needsReason && !reason.trim())
              }
            >
              {loading ? "Salvando..." : saveLabel}
            </Button>
          </div>
        )
      }
    >
      <form id={formId} onSubmit={save} className={catalogReadingTextClassName}>
        <fieldset disabled={loading} className="space-y-4">
          {!general && (
            <>
              <label className="block space-y-1.5 text-inherit">
                Nome *
                <Input
                  className={catalogContactFieldClassName + " min-h-11"}
                  aria-label="Nome"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  autoComplete="name"
                />
              </label>
              <label className="block space-y-1.5 text-inherit">
                Telefone *
                <Input
                  className={catalogContactFieldClassName + " min-h-11"}
                  aria-label="Telefone"
                  value={phone}
                  onChange={(event) => setPhone(maskBrazilianPhone(event.target.value))}
                  type="tel"
                  inputMode="tel"
                  placeholder="(69) 99999-9999"
                  required
                  autoComplete="tel"
                />
              </label>
              <div className="block space-y-1.5 text-inherit">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={`${formId}-cpf`}>CPF</label>
                  <CustomerRegistrationInfo disabled={loading} />
                </div>
                <Input
                  id={`${formId}-cpf`}
                  className={catalogContactFieldClassName + " min-h-11"}
                  aria-label="CPF"
                  aria-invalid={Boolean(cpfError)}
                  aria-describedby={
                    cpfError ? `${formId}-cpf-error` : undefined
                  }
                  value={cpf}
                  onChange={(event) => {
                    setCpf(event.target.value);
                    setCpfError("");
                  }}
                  inputMode="numeric"
                  placeholder="000.000.000-00"
                />
                {cpfError && (
                  <p
                    id={`${formId}-cpf-error`}
                    role="alert"
                    className="text-destructive"
                  >
                    {cpfError}
                  </p>
                )}
              </div>
              <InlineOrderSection title="Endereço" summary="opcional">
                {addresses.map((address, index) => (
                  <section
                    key={address.id}
                    className="space-y-3 border border-border rounded-xl p-4"
                  >
                    <div className="flex justify-between items-center">
                      <h3 className="text-inherit font-semibold">
                        Endereço {index + 1}
                      </h3>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                          setAddresses((items) =>
                            items.filter((_, i) => i !== index),
                          )
                        }
                      >
                        Remover
                      </Button>
                    </div>
                    <CustomerAddressFields
                      address={address}
                      labelSuffix={` ${index + 1}`}
                      onChange={(patch) => updateAddress(index, patch)}
                    />
                  </section>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setAddresses((items) => [
                      ...items,
                      {
                        id: clientRequestId(),
                        logradouro: "",
                        numero: "",
                        bairro: "",
                        complemento: "",
                        referencia: "",
                        cidade: defaultClientCity,
                        uf: defaultClientUf,
                        cep: defaultClientCep,
                        locationConfirmed: false,
                      },
                    ])
                  }
                >
                  Adicionar endereço
                </Button>
                {manager && (
                  <ClientChoice
                    active={rural}
                    onChange={() => {
                      setRural(!rural);
                      setRuralTouched(true);
                    }}
                  >
                    Zona rural
                  </ClientChoice>
                )}
              </InlineOrderSection>
              <InlineOrderSection title="Opções do cadastro">
                {manager ? (
                  <>
                    <ClientChoice
                      active={authorized}
                      onChange={() => {
                        setAuthorized(!authorized);
                        setAuthorizationTouched(true);
                      }}
                    >
                      Autorizar cadastro sem CPF
                    </ClientChoice>
                  </>
                ) : (
                  !cpf &&
                  !authorized && (
                    <ClientChoice
                      active={requestAuthorization}
                      onChange={() =>
                        setRequestAuthorization(!requestAuthorization)
                      }
                    >
                      Solicitar autorização ao gerente
                    </ClientChoice>
                  )
                )}
              </InlineOrderSection>
              {needsReason && (
                <label className="block space-y-1 text-inherit">
                  Motivo *
                  <Input
                    className={catalogContactFieldClassName + " min-h-11"}
                    aria-label="Motivo"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    required
                  />
                </label>
              )}
            </>
          )}
          {error && (
            <p role="alert" className="text-inherit text-destructive">
              {error}
            </p>
          )}
          {latest && latest.version !== expectedVersion && (
            <section className="space-y-2 border border-border rounded-xl p-3">
              <p className="text-inherit">
                Cadastro atualizado em outra aba. Revise seus dados.
              </p>
              <p className="text-inherit text-[#4f534a] dark:text-[#d8d1c5]">
                Dados atuais: {latest.name} · {latest.phone}
              </p>
              <Button
                type="button"
                variant="outline"
                disabled={loading}
                onClick={() => {
                  setName(latest.name);
                  setOriginalPhone(latest.phone);
                  setPhone(formatExistingBrazilianPhone(latest.phone));
                  setCpf(latest.cpf);
                  setAddresses(latest.addresses);
                  setRural(latest.ruralCustomer);
                  setAuthorized(latest.cpfAuthorized);
                  setRuralTouched(false);
                  setAuthorizationTouched(false);
                  setExpectedVersion(latest.version);
                  setError("");
                  retry.current = null;
                }}
              >
                Usar dados atuais
              </Button>
            </section>
          )}
          {manager && initial && (
            <ClientHistory unit={unit} clientId={initial._id} />
          )}
        </fieldset>
      </form>
    </OperationalDialog>
  );
}
export default function CustomerEditor(props: Props) {
  const { credential } = useOperatorAccess();
  const initial = useQuery(
    api.clients.manage.get,
    props.clientId && credential
      ? { credential, unit: props.unit, clientId: props.clientId }
      : "skip",
  );
  // Mount once from the fetched version; reactive updates cannot overwrite a dirty edit.
  const captured = useRef<ClientProfile | null>(null);
  if (!captured.current && initial) captured.current = initial;
  return props.clientId && !captured.current ? (
    <OperationalDialog open title="Cliente" onClose={props.onClose}>
      <p role="status" className={catalogReadingTextClassName}>
        Carregando cadastro...
      </p>
    </OperationalDialog>
  ) : (
    <EditorForm
      {...props}
      initial={captured.current ?? undefined}
      latest={initial}
    />
  );
}
