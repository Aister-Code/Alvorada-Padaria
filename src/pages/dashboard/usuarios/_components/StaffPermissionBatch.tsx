import { useState } from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { ConvexError } from "convex/values";
import { Button } from "@/components/ui/button";
import { catalogContactFieldClassName as field } from "@/pages/catalog/_components/CatalogContactFields";
import { functionNames, functionRoles } from "@/convex/production/functions";
import type * as Staff from "@/convex/operations/staffPermissions";
import { contextualActionLabels, type ContextualAction } from "@/pages/operations/ContextualResolution";
import { clientRequestId, useClientRequests } from "@/pages/clientes/clientRequests";

type StaffApi = ApiFromModules<{ staff: typeof Staff }>["staff"];
type Preview = StaffApi["preview"]["_returnType"];
type Option = { value: string; label: string; permission: Staff.StaffPermission };
const previewRef = makeFunctionReference<"query", StaffApi["preview"]["_args"], Preview>("operations/staffPermissions:preview");
const applyRef = makeFunctionReference<"mutation", StaffApi["applyBatch"]["_args"], StaffApi["applyBatch"]["_returnType"]>(
  "operations/staffPermissions:applyBatch",
);
const operationalOptions: Option[] = functionRoles.map(action => ({
  value: `function:${action}`, label: functionNames[action], permission: { kind: "function", action },
}));
const extraOptions: Option[] = (Object.keys(contextualActionLabels) as ContextualAction[]).map(action => ({
  value: `extra:${action}`, label: contextualActionLabels[action], permission: { kind: "extra", action },
}));
const terminal: Option = {
  value: "extra:terminal", label: "Vincular maquineta ao entregador do pedido",
  permission: { kind: "extra", action: "link_delivery_terminal" },
};
const sectors: { id: Staff.StaffPermissionSector; label: string }[] = [
  ...functionRoles.map(id => ({ id, label: functionNames[id] })),
  { id: "financeiro", label: "Financeiro" },
];

export default function StaffPermissionBatch({ credential, unit, bySector }: {
  credential: string; unit: string; bySector: boolean;
}) {
  const extras = unit === "matriz" ? [...extraOptions, terminal] : extraOptions;
  const [sector, setSector] = useState<Staff.StaffPermissionSector>("producao");
  const [selected, setSelected] = useState(extraOptions[0].value);
  const [enabled, setEnabled] = useState(true);
  const [review, setReview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const option = [...operationalOptions, ...extras].find(item => item.value === selected) ?? extraOptions[0];
  const args = { credential, unit, sector: bySector ? sector : undefined, permission: option.permission, enabled };
  const preview = useQuery(previewRef, args);
  const http = useClientRequests();
  const stale = Boolean(review && preview && review.revision !== preview.revision);
  const sectorLabel = sectors.find(item => item.id === sector)?.label;

  async function apply() {
    if (!review?.changed.length || stale || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await http.mutation(applyRef, { ...args, revision: review.revision, requestId: clientRequestId() });
      setReview(null);
      setMessage(result.changed === 1 ? "Permissão atualizada para 1 colaborador."
        : `Permissão atualizada para ${result.changed} colaboradores.`);
    } catch (cause) {
      setError(cause instanceof ConvexError && cause.data === "staff_permissions_changed"
        ? "A lista mudou. Volte e revise novamente." : "Não foi possível aplicar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return <section aria-label="Alteração em lote" className="space-y-3 rounded-xl border border-border bg-card p-3">
    {review ? <>
      <h2 className="font-bold">Revisar alteração em lote</h2>
      <p>{enabled ? "Conceder" : "Remover"} · <strong>{option.label}</strong>{bySector && ` · ${sectorLabel}`}</p>
      <ul className="list-inside list-disc">
        {review.changed.map(person => <li key={person.id}>{person.code} · {person.name}</li>)}
      </ul>
      <p className="text-sm text-muted-foreground">{review.changed.length} de {review.eligible} elegíveis terão alteração.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="min-h-11" disabled={busy}
          onClick={() => { setError(""); setReview(null); }}>Voltar</Button>
        <Button type="button" className="min-h-11" disabled={stale || busy} onClick={() => void apply()}>
          {busy ? "Aplicando…" : "Aplicar alterações"}
        </Button>
      </div>
    </> : <>
      {bySector && <label className="block font-semibold">Setor
        <select className={`mt-1 ${field}`} value={sector} onChange={event => {
          const next = sectors.find(item => item.id === event.target.value);
          if (next) setSector(next.id);
          setMessage("");
        }}>{sectors.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
      </label>}
      <label className="block font-semibold">Permissão
        <select className={`mt-1 ${field}`} value={option.value} onChange={event => {
          setSelected(event.target.value);
          setMessage("");
        }}>
          <optgroup label="Funções operacionais adicionais">
            {operationalOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
          </optgroup>
          <optgroup label="Autorizações extras">
            {extras.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
          </optgroup>
        </select>
      </label>
      <label className="block font-semibold">Alteração
        <select className={`mt-1 ${field}`} value={enabled ? "grant" : "remove"} onChange={event => {
          setEnabled(event.target.value === "grant");
          setMessage("");
        }}><option value="grant">Conceder</option><option value="remove">Remover</option></select>
      </label>
      <p className="text-sm text-muted-foreground">{preview
        ? `${preview.eligible} elegíveis · ${preview.changed.length} a alterar` : "Consultando colaboradores…"}</p>
      <Button type="button" className="min-h-11" disabled={!preview?.changed.length}
        onClick={() => { setMessage(""); setReview(preview ?? null); }}>Revisar alterações</Button>
    </>}
    {message && <p role="status">{message}</p>}
    {(error || stale) && <p role="alert" className="text-destructive">{error || "A lista mudou. Volte e revise novamente."}</p>}
  </section>;
}
