import { useId, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import { Building2 } from "lucide-react";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import {
  businessErrors,
  formatCnpj,
  type BusinessIdentity,
} from "@/convex/business/contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { CashPrintStationPanel } from "./CashPrintStationPanel";

type Scope = { credential: string; unit: string };
type Data = FunctionReturnType<typeof api.business.profile.read>;
const blank: BusinessIdentity = {
  legalName: "",
  tradeName: "",
  cnpj: "",
  stateRegistration: "",
  address: {
    street: "",
    number: "",
    complement: "",
    neighborhood: "",
    city: "",
    state: "",
    postalCode: "",
  },
};
const panel =
  "space-y-4 rounded-[14px] border border-[#e6dfd5] bg-white p-4 dark:border-border/50 dark:bg-card";
const fields = [
  ["legalName", "Razão social", true],
  ["tradeName", "Nome fantasia", true],
  ["cnpj", "CNPJ", true],
  ["stateRegistration", "Inscrição estadual (opcional)", false],
  ["address.street", "Logradouro", true],
  ["address.number", "Número", true],
  ["address.complement", "Complemento (opcional)", false],
  ["address.neighborhood", "Bairro", true],
  ["address.city", "Cidade", true],
  ["address.state", "UF", true],
  ["address.postalCode", "CEP", true],
] as const;
function fieldValue(identity: BusinessIdentity, key: string): string {
  return key.startsWith("address.")
    ? identity.address[key.slice(8) as keyof BusinessIdentity["address"]]
    : identity[key as Exclude<keyof BusinessIdentity, "address">];
}
export function BusinessProfilePanel({ scope }: { scope: Scope }) {
  const data = useQuery(api.business.profile.read, scope);
  if (!data)
    return (
      <p role="status" className="p-4">
        Carregando dados da empresa…
      </p>
    );
  return (
    <BusinessProfileEditor
      key={`${scope.credential}:${scope.unit}`}
      scope={scope}
      data={data}
    />
  );
}
export function BusinessProfileEditor({
  scope,
  data,
}: {
  scope: Scope;
  data: Data;
}) {
  const id = useId(),
    http = useClientRequests(),
    working = useRef(false);
  const [draft, setDraft] = useState<{
      identity: BusinessIdentity;
      version: number;
    } | null>(null),
    [errors, setErrors] = useState<Record<string, string>>({}),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [history, setHistory] = useState(false),
    [saved, setSaved] = useState<{
      identity: BusinessIdentity;
      version: number;
    } | null>(null);
  const current =
    saved && saved.version > data.version ? { ...data, ...saved } : data;
  const events = useQuery(
    api.business.profile.history,
    data.manager && history ? scope : "skip",
  );
  const identity = draft?.identity ?? current.identity ?? blank;
  function change(key: string, value: string) {
    setDraft((previous) => {
      const source = previous?.identity ?? current.identity ?? blank;
      return {
        version: previous?.version ?? current.version,
        identity: key.startsWith("address.")
          ? { ...source, address: { ...source.address, [key.slice(8)]: value } }
          : { ...source, [key]: value },
      };
    });
    setErrors((previous) => ({ ...previous, [key]: "" }));
    setError("");
  }
  async function save() {
    if (working.current || !data.manager) return;
    const invalid = businessErrors(identity);
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      document.getElementById(`${id}-${Object.keys(invalid)[0]}`)?.focus();
      return;
    }
    working.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await http.mutation(api.business.profile.save, {
        ...scope,
        identity,
        expectedVersion: draft?.version ?? current.version,
        requestId: clientRequestId(),
      });
      setSaved(result);
      setDraft(null);
      toast.success("Dados da empresa salvos.");
    } catch (reason) {
      const code = reason instanceof ConvexError ? reason.data : null;
      if (typeof code === "object" && code !== null && "fields" in code)
        setErrors(code.fields as Record<string, string>);
      setError(
        code === "business_conflict"
          ? "O cadastro mudou em outra tela. Cancele a edição para carregar os dados atuais e revise antes de salvar."
          : "Não foi possível salvar. Revise os dados e tente novamente.",
      );
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      className={`mx-auto max-w-4xl space-y-4 p-4 ${catalogReadingTextClassName}`}
      aria-label="Empresa e impressão"
    >
      <h2 className={`flex items-center gap-2 ${catalogSectionTitleClassName}`}>
        <Building2
          className="h-5 w-5 text-[#596442] dark:text-[#d6dfbd]"
          aria-hidden="true"
        />
        Empresa e impressão
      </h2>
      <form
        className={panel}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
        aria-label="Dados da empresa"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={catalogSectionTitleClassName}>Dados da empresa</h3>
          {data.manager && (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              onClick={() => setHistory((value) => !value)}
              aria-expanded={history}
            >
              Histórico
            </Button>
          )}
        </div>
        {!data.manager && <p>Alterações são autorizadas pelo gerente.</p>}
        {!current.identity && !draft && (
          <p>
            Cadastro pendente. Preencha os dados que aparecerão nos
            comprovantes.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map(([key, label, required]) => (
            <div
              key={key}
              className={
                key === "legalName" || key === "address.street"
                  ? "sm:col-span-2"
                  : ""
              }
            >
              <label className="block font-semibold" htmlFor={`${id}-${key}`}>
                {label}
              </label>
              <Input
                id={`${id}-${key}`}
                value={
                  key === "cnpj" && !draft
                    ? formatCnpj(identity.cnpj)
                    : fieldValue(identity, key)
                }
                readOnly={!data.manager}
                disabled={busy}
                required={required}
                aria-invalid={!!errors[key]}
                aria-describedby={
                  errors[key] ? `${id}-${key}-error` : undefined
                }
                maxLength={
                  key === "address.state" ? 2 : key === "cnpj" ? 18 : 160
                }
                inputMode={key === "address.postalCode" ? "numeric" : "text"}
                className={`mt-2 min-h-11 border-[#ded9cf] bg-[#fbfaf7] dark:border-border dark:bg-background ${catalogReadingTextClassName}`}
                onChange={(event) => change(key, event.target.value)}
              />
              {errors[key] && (
                <p
                  id={`${id}-${key}-error`}
                  role="alert"
                  className="mt-1 text-red-700 dark:text-red-300"
                >
                  {errors[key]}
                </p>
              )}
            </div>
          ))}
        </div>
        {data.updatedAt && (
          <p className="text-muted-foreground">
            Atualizado em {new Date(data.updatedAt).toLocaleString("pt-BR")}
          </p>
        )}
        {data.manager && (
          <div className="flex flex-wrap gap-2">
            <Button
              className="min-h-11"
              type="submit"
              disabled={busy || (!draft && !!current.identity)}
            >
              {busy ? "Salvando…" : "Salvar dados"}
            </Button>
            {draft && (
              <Button
                className="min-h-11"
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setDraft(null);
                  setErrors({});
                  setError("");
                }}
              >
                Cancelar edição
              </Button>
            )}
          </div>
        )}
        {history && data.manager && (
          <div
            className="space-y-2 border-t pt-3"
            aria-label="Histórico do cadastro"
          >
            {events === undefined ? (
              <p role="status">Carregando histórico…</p>
            ) : events.length === 0 ? (
              <p>Nenhuma alteração registrada.</p>
            ) : (
              events.map((event) => (
                <p key={event._id}>
                  Versão {event.version} · {event.fact.actor.name} ·{" "}
                  {new Date(event.fact.at).toLocaleString("pt-BR")}
                </p>
              ))
            )}
          </div>
        )}
      </form>
      <CashPrintStationPanel scope={scope} />
      {error && (
        <p role="alert" className="text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </section>
  );
}
