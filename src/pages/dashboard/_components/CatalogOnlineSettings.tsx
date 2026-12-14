import { useState, type ReactNode } from "react";
import { useMutation, useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules, type FunctionArgs, type FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type * as Catalog from "@/convex/business/catalogCheckout";
import { useOperatorAccess } from "@/auth/sessionCredential";
import CatalogDeliverySettings from "./CatalogDeliverySettings";
import CatalogAttendanceSettings from "./CatalogAttendanceSettings";
import { DeliveryEstimateSettings } from "@/pages/operations/DeliveryEstimateSettings";

type Api = ApiFromModules<{ "business/catalogCheckout": typeof Catalog }>["business"]["catalogCheckout"];
type Scope = FunctionArgs<Api["read"]>;
type Data = FunctionReturnType<Api["read"]>;
type Window = NonNullable<Data["hours"]>[number];
const read = makeFunctionReference<"query", Scope, Data>("business/catalogCheckout:read");
const save = makeFunctionReference<"mutation", FunctionArgs<Api["save"]>>("business/catalogCheckout:save");
const days = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const clock = (minutes: number) => String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0");
const minutes = (value: string) => {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
};
const newWindow = (): Window => ({ days: [1, 2, 3, 4, 5, 6], startMinute: 1_080, endMinute: 1_380 });
const panel = "space-y-3 rounded-[14px] border bg-card p-4";

export function CatalogAutomationSettings({ scope }: { scope: Scope }) {
  const data = useQuery(read, scope);
  return data ? <CatalogOnlinePolicy key={data.version} scope={scope} data={data} />
    : <p role="status">Carregando chaves do catálogo…</p>;
}

export function CatalogOnlineSettings({ scope, pix, whatsapp, whatsappReady }: {
  scope: Scope; pix: ReactNode; whatsapp: ReactNode; whatsappReady: boolean;
}) {
  const data = useQuery(read, scope.unit === "matriz" ? scope : "skip");
  const { operator } = useOperatorAccess();
  if (scope.unit !== "matriz") return <p>O catálogo público atende a Matriz.</p>;
  if (!data) return <p role="status">Carregando configurações do catálogo…</p>;
  return <div className="space-y-4">
    <CatalogOnlinePolicy key={data.version} scope={scope} data={data} />
    <DeliveryEstimateSettings scope={scope} />
    <section className={panel}>
      <h2 className="text-lg font-bold">Integrações</h2>
      <details className="border-b pb-2">
        <summary className="py-3 font-semibold">Pix online · {data.pixReady ? "Disponível" : "A configurar"}</summary>
        {pix}
      </details>
      <details className="border-b pb-2">
        <summary className="py-3 font-semibold">Cartão online · A integrar</summary>
        <p>O cartão online ficará disponível após a configuração e a homologação de um provedor.</p>
      </details>
      <details>
        <summary className="py-3 font-semibold">WhatsApp · {whatsappReady ? "Disponível" : "A configurar"}</summary>
        <p className="mb-3">Os avisos do catálogo exigem consentimento do cliente e modelos homologados para cada etapa.</p>
        {whatsapp}
        {operator && <CatalogAttendanceSettings operatorId={operator.operatorId} collapsible />}
      </details>
    </section>
    <CatalogDeliverySettings collapsible />
  </div>;
}

function CatalogOnlinePolicy({ scope, data }: { scope: Scope; data: Data }) {
  const update = useMutation(save);
  const [onlineOnly, setOnlineOnly] = useState(data.onlineOnly);
  const [hours, setHours] = useState(data.hours);
  const [showCartEstimate, setShowCartEstimate] = useState(data.showCartEstimate ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const changeWindow = (index: number, window: Window) =>
    setHours((current) => current?.map((entry, i) => i === index ? window : entry) ?? null);
  const estimateChanged = showCartEstimate !== (data.showCartEstimate ?? false);
  const dirty = estimateChanged || onlineOnly !== data.onlineOnly || JSON.stringify(hours) !== JSON.stringify(data.hours);
  return <form className="space-y-4" onSubmit={async (event) => {
    event.preventDefault();
    if (!dirty || busy) return;
    setBusy(true);
    setError("");
    try {
      await update({ ...scope, expectedVersion: data.version, onlineOnly, hours,
        ...(estimateChanged && { showCartEstimate }) });
    } catch (cause) {
      const code = cause instanceof ConvexError ? cause.data : null;
      setError(code === "catalog_hours_invalid" ? "Confira os dias e horários de cada faixa."
        : code === "catalog_pix_unavailable" ? "Ative a integração Pix antes de exigir pagamento online."
          : "Não foi possível salvar. Confira a configuração atual e tente novamente.");
    } finally {
      setBusy(false);
    }
  }}>
    <section className={panel}>
      <h2 className="text-lg font-bold">Pagamentos do catálogo</h2>
      <label className="flex min-h-11 items-center justify-between gap-3 font-semibold">
        Exigir pagamento 100% online
        <Switch checked={onlineOnly} onCheckedChange={setOnlineOnly}
          disabled={busy || !data.canSetOnlineOnly || (!data.pixReady && !onlineOnly)} />
      </label>
      <p>{onlineOnly ? "Entrega e retirada exigem pagamento online." : "Entrega e retirada aceitam maquineta ou dinheiro."}</p>
      {!data.canSetOnlineOnly && <p>A proprietária ou o proprietário pode alterar esta chave.</p>}
    </section>
    <section className={panel}>
      <h2 className="text-lg font-bold">Horário do catálogo</h2>
      <label className="flex min-h-11 items-center justify-between gap-3">
        Limitar o envio de pedidos por horário
        <Switch checked={hours !== null} onCheckedChange={(checked) => setHours(checked ? [newWindow()] : null)} disabled={busy} />
      </label>
      {hours !== null && <>
        <p>Horário da Matriz. Uma faixa que termina antes de começar segue até o dia seguinte.</p>
        {hours.length === 0 && <p>Catálogo fechado todos os dias.</p>}
        {hours.map((window, index) => <fieldset className="grid gap-2 rounded-lg border p-2" key={index}>
          <legend className="px-1 font-semibold">Faixa {index + 1}</legend>
          <div className="flex flex-wrap gap-1">
            {days.map((day, value) => <Button key={day} type="button" variant={window.days.includes(value) ? "default" : "outline"}
              className="min-h-11 px-2" aria-pressed={window.days.includes(value)} disabled={busy}
              onClick={() => changeWindow(index, { ...window, days: window.days.includes(value)
                ? window.days.filter((d) => d !== value) : [...window.days, value] })}>{day}</Button>)}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="min-w-0">Início<Input type="time" className="min-h-11" value={clock(window.startMinute)} required disabled={busy}
              onChange={(event) => { if (event.target.value) changeWindow(index, { ...window, startMinute: minutes(event.target.value) }); }} /></label>
            <label className="min-w-0">Fim<Input type="time" className="min-h-11" value={clock(window.endMinute === 1_440 ? 0 : window.endMinute)} required disabled={busy}
              onChange={(event) => { if (event.target.value) changeWindow(index, { ...window, endMinute: minutes(event.target.value) }); }} /></label>
          </div>
          <Button type="button" variant="ghost" className="justify-self-start" disabled={busy}
            onClick={() => setHours((current) => current?.filter((_, i) => i !== index) ?? null)}>Remover faixa</Button>
        </fieldset>)}
        <Button type="button" variant="outline" disabled={busy || hours.length >= 21}
          onClick={() => setHours([...hours, newWindow()])}>Adicionar horário</Button>
      </>}
    </section>
    <section className={panel}>
      <h2 className="text-lg font-bold">Previsão de entrega</h2>
      <label className="flex min-h-11 items-center justify-between gap-3 font-semibold">
        Exibir previsão de entrega no carrinho
        <Switch checked={showCartEstimate} onCheckedChange={setShowCartEstimate} disabled={busy} />
      </label>
      <p>Usa os prazos da faixa vigente e considera a fila da cozinha.</p>
    </section>
    {error && <p role="alert">{error}</p>}
    <Button type="submit" className="min-h-11" disabled={!dirty || busy}>{busy ? "Salvando…" : "Salvar regras do catálogo"}</Button>
  </form>;
}
