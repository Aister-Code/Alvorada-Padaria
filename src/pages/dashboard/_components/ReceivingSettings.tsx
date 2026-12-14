import { useState, type FormEvent } from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules, type FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import type * as ReceivingApi from "@/convex/business/receivingSetup";
import type { BankDestination, ChannelPolicy, ReceivingService } from "@/convex/business/receivingSetupContracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { BusinessProfilePanel } from "../../operations/BusinessProfilePanel";
import { EquipmentWorkspace } from "../../operations/EquipmentWorkspace";
import { CashPrintStationPanel } from "../../operations/CashPrintStationPanel";
import { DeliveryPaymentSettings } from "../../operations/DeliveryPaymentSettings";
import { useClientRequests } from "../../clientes/clientRequests";
import { OperationalPageHeader } from "./OperationalPageHeader";
import { CatalogOnlineSettings } from "./CatalogOnlineSettings";

type Api = ApiFromModules<{ "business/receivingSetup": typeof ReceivingApi }>["business"]["receivingSetup"];
type Data = FunctionReturnType<Api["read"]>;
type Scope = { credential: string; unit: string };
const read = makeFunctionReference<"query", Scope, Data>("business/receivingSetup:read");
const change = makeFunctionReference("business/receivingSetup:change") as Api["change"];
const sections = {
  empresa: "Dados da empresa", banco: "Contas bancárias", formas: "Formas de pagamento",
  pix: "Pix e conexão bancária", cartao: "Cartões e maquinetas", concilia: "Conciliação e relatórios",
  whatsapp: "WhatsApp e comprovantes", fiscal: "Impressão e fiscal", implantacao: "Implantação e acessos",
  catalogo: "Catálogo Online e APIs",
  equipamentos: "Equipamentos do turno",
};
export type ReceivingSection = keyof typeof sections;
const serviceLabels: Record<ReceivingService, string> = {
  cash: "Caixa e fechamento", pix: "Pix no ERP", terminal: "QR Pix na maquineta",
  whatsapp: "API do WhatsApp", fiscal: "Emissão fiscal",
};
const whatsappFlowLabels = {
  odoo: "Pedido recebido e pronto",
  delivery: "Em preparo e saiu para entrega",
};
const methodLabels = { cash: "Dinheiro", pix: "Pix", credit: "Crédito", debit: "Débito" } as const;
const channelLabels = { delivery: "Delivery", counter: "Balcão e retirada", table: "Mesas", encomendas: "Encomendas" } as const;
const bankLabels: Record<keyof BankDestination, string> = {
  bank: "Banco ou instituição", holder: "Titular da conta", document: "CNPJ do titular", agency: "Agência e dígito",
  account: "Conta e dígito", pixKey: "Chave Pix", sipag: "Destino do repasse Sipag", cielo: "Destino do repasse Cielo",
};
const emptyBank: BankDestination = { bank: "", holder: "", document: "", agency: "", account: "", pixKey: "", sipag: "", cielo: "" };
const panel = "space-y-3 rounded-[14px] border bg-card p-4";
const field = "min-h-11 w-full rounded-lg border bg-background px-3";

export function ReceivingSettings({ scope, initialSection, onBack, openReport }: {
  scope: Scope; initialSection?: ReceivingSection; onBack: () => void; openReport: () => void;
}) {
  const [section, setSection] = useState<ReceivingSection>(initialSection ?? "empresa");
  const data = useQuery(read, section === "equipamentos" ? "skip" : scope);
  if (section === "equipamentos") return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <OperationalPageHeader title="Equipamentos do turno" guideId="equipment" unit={scope.unit} onBack={onBack} />
      <main className="mx-auto w-full max-w-2xl space-y-4 overflow-y-auto p-3">
        {scope.unit === "matriz" ? <EquipmentWorkspace scope={scope} showTitle={false} /> : <p>Equipamentos do turno está disponível na Matriz.</p>}
      </main>
    </div>
  );
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <OperationalPageHeader title={section === "catalogo" ? sections.catalogo : "Empresa e recebimentos"} guideId={section === "catalogo" ? "onlineCatalog" : undefined} unit={scope.unit} onBack={onBack} />
      <main className="mx-auto w-full max-w-2xl space-y-4 overflow-y-auto p-3">
        <label className="block space-y-1 font-semibold">
          Seção
          <select className={field} value={section} onChange={(event) => setSection(event.target.value as ReceivingSection)}>
            {Object.entries(sections).filter(([id]) => id !== "equipamentos" || scope.unit === "matriz")
              .map(([id, label], index) => <option key={id} value={id}>{index + 1}. {label}</option>)}
          </select>
        </label>
        {data ? section === "catalogo" ? <CatalogOnlineSettings scope={scope}
          pix={<><ReceivingSectionPanel {...{ scope, data, openReport }} section="pix" />
            <Button type="button" variant="outline" onClick={() => setSection("banco")}>Conta recebedora</Button></>}
          whatsapp={<ReceivingSectionPanel {...{ scope, data, openReport }} section="whatsapp" />}
          whatsappReady={data.whatsapp.catalogJourneyReady} />
          : <ReceivingSectionPanel key={section} {...{ scope, data, section, openReport }} />
          : <p role="status">Carregando configurações da unidade…</p>}
        {section === "cartao" && scope.unit === "matriz" &&
          <Button type="button" variant="outline" className="min-h-11" onClick={() => setSection("equipamentos")}>Equipamentos do turno</Button>}
      </main>
    </div>
  );
}

function ReceivingSectionPanel({ scope, data, section, openReport }: {
  scope: Scope; data: Data; section: ReceivingSection; openReport: () => void;
}) {
  const http = useClientRequests();
  const [bank, setBank] = useState(data.bankProposal ?? data.bank ?? emptyBank);
  const [channel, setChannel] = useState<ChannelPolicy["channel"]>("delivery");
  const [draft, setDraft] = useState<ChannelPolicy | null>(null);
  const [evidence, setEvidence] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const policy = draft ?? data.channels.find((item) => item.channel === channel) ??
    { channel, methods: Object.keys(methodLabels) as ChannelPolicy["methods"], split: true };

  async function save(input: import("convex/server").FunctionArgs<Api["change"]>["change"]) {
    if (busy) return;
    setBusy(true);
    setFeedback("");
    setError("");
    try {
      await http.mutation(change, { ...scope, expectedVersion: data.version, change: input });
      setFeedback("Configuração registrada.");
    } catch (cause) {
      const code = cause instanceof ConvexError ? cause.data : null;
      setError(code === "receiving_bank_has_open_charges"
        ? "Conclua a conferência das cobranças Pix abertas antes de trocar a conta."
        : code === "receiving_service_not_ready"
          ? "Confira a conta aprovada, a configuração do provedor e a referência do teste."
          : "Não foi possível salvar. Confira os campos e o estado atual da configuração.");
    } finally {
      setBusy(false);
    }
  }

  function serviceRow(item: Data["services"][number]) {
    const { service, state, providerReady } = item;
    const status = { unconfigured: "A configurar", tested: "Teste registrado", active: "Ativo", paused: "Pausado" }[state];
    const note = evidence[service] ?? "";
    return <section className={panel} key={service}>
      <h3 className="font-semibold">{serviceLabels[service]} · {status}</h3>
      {!providerReady && <p>{service === "fiscal" ? "A emissão depende da configuração fiscal validada com a contabilidade."
        : service === "pix" ? "Aprove a conta recebedora e confira a chave com a instalação."
        : service === "terminal" ? "Ative o Pix no ERP e homologue o terminal com a instalação."
        : "Aguardando configuração do provedor."}</p>}
      {providerReady && state !== "tested" && state !== "active" && (
        <label className="block space-y-1">Referência do teste
          <Input value={note} maxLength={500} onChange={(event) => setEvidence({ ...evidence, [service]: event.target.value })} />
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        {providerReady && state !== "tested" && state !== "active" && <Button type="button" disabled={busy || note.trim().length < 8}
          onClick={() => void save({ kind: "service", service, state: "tested", evidence: note })}>Registrar teste aprovado</Button>}
        {providerReady && state === "tested" && <Button type="button" disabled={busy}
          onClick={() => void save({ kind: "service", service, state: "active", evidence: "" })}>Ativar serviço</Button>}
        {service !== "cash" && service !== "fiscal" && (providerReady || state === "active") && state !== "paused" && (
          <Button type="button" variant="outline" disabled={busy}
            onClick={() => void save({ kind: "service", service, state: "paused", evidence: "" })}>Pausar serviço</Button>
        )}
      </div>
    </section>;
  }

  const service = section === "pix" ? "pix" : section === "cartao" ? "terminal" : section === "whatsapp" ? "whatsapp" : section === "fiscal" ? "fiscal" : null;
  return <div className="space-y-3">
    <h2 className="text-lg font-semibold">{sections[section]}</h2>
    {section === "empresa" && <BusinessProfilePanel scope={scope} />}
    {section === "banco" && <>
      {data.bank && <p>Conta aprovada · {data.bank.bank} · final {data.bank.account.slice(-4)}</p>}
      {data.bankProposal && <div className={panel}>
        <p>Em aprovação · {data.bankProposal.bank} · final {data.bankProposal.account.slice(-4)} · {data.bankProposal.holder}</p>
        {data.canApproveBank ? <Button type="button" disabled={busy}
          onClick={() => void save({ kind: "bank_approval" })}>Aprovar conta recebedora</Button>
          : <p>Aguardando aprovação da proprietária ou do proprietário.</p>}
      </div>}
      <form className={panel} onSubmit={(event: FormEvent) => { event.preventDefault(); void save({ kind: "bank_proposal", destination: bank }); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.entries(bankLabels) as [keyof BankDestination, string][]).map(([key, label]) =>
            <label className="block space-y-1" key={key}>{label}
              <Input value={bank[key]} maxLength={160} required={key !== "sipag" && key !== "cielo"} disabled={busy}
                onChange={(event) => setBank({ ...bank, [key]: event.target.value })} />
            </label>)}
        </div>
        <Button disabled={busy}>Enviar conta para aprovação</Button>
      </form>
    </>}
    {section === "formas" && <section className={panel}>
      <label className="block space-y-1">Canal
        <select className={field} value={channel} onChange={(event) => { setChannel(event.target.value as typeof channel); setDraft(null); }}>
          {Object.entries(channelLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      {(Object.entries(methodLabels) as [ChannelPolicy["methods"][number], string][]).map(([method, label]) => (
        <label key={method} className="flex min-h-11 items-center justify-between gap-2">
          {label}
          <Switch checked={policy.methods.includes(method)} disabled={busy} onCheckedChange={(checked) => setDraft({
            ...policy, methods: checked ? [...policy.methods, method] : policy.methods.filter((value) => value !== method),
          })} />
        </label>
      ))}
      <label className="flex min-h-11 items-center justify-between gap-2">Dividir entre formas de pagamento
        <Switch checked={policy.split} disabled={busy} onCheckedChange={(split) => setDraft({ ...policy, split })} />
      </label>
      <Button type="button" disabled={busy || !draft || !policy.methods.length}
        onClick={() => void save({ kind: "channel", policy: { channel, methods: policy.methods, split: policy.split } })}>Salvar formas do canal</Button>
      <p>Mensagens e Cardápio seguem o canal do pedido. Contas a prazo seguem a política de crédito.</p>
      <DeliveryPaymentSettings scope={scope} />
    </section>}
    {section === "pix" && <p>A baixa do Pix depende da confirmação do banco. Cobranças já emitidas continuam em conferência durante a pausa.</p>}
    {section === "concilia" && <section className={panel}>
      <p>O Caixa confere o recebimento. Diferenças de valor, taxas ou repasses ficam para revisão da gerência.</p>
      <Button type="button" onClick={openReport}>Abrir relatórios do Caixa</Button>
    </section>}
    {section === "whatsapp" && data.whatsapp && scope.unit === "matriz" && <section className={panel}>
      <h3 className="font-semibold">Conectar o número da empresa</h3>
      {data.whatsapp.callbackUrl ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="block min-w-0 flex-1 space-y-1">URL do webhook
            <Input readOnly value={data.whatsapp.callbackUrl} onFocus={(event) => event.currentTarget.select()} />
          </label>
          <Button type="button" variant="outline" onClick={async () => {
            try {
              await navigator.clipboard.writeText(data.whatsapp.callbackUrl!);
              setFeedback("URL copiada.");
            } catch {
              setFeedback("Toque na URL para selecioná-la e copiar.");
            }
          }}>Copiar URL</Button>
        </div>
      ) : <p>A URL do webhook aparece no ambiente com HTTPS público.</p>}
      <p>Configure o número, as credenciais e os modelos aprovados na Meta.</p>
      <label className="block space-y-1 font-semibold">Escolher quando avisar
        <select className={field} disabled={busy} value={data.whatsapp.flow}
          onChange={(event) => void save({
            kind: "whatsapp_flow", flow: event.target.value === "delivery" ? "delivery" : "odoo",
          })}>
          <option value="odoo">{whatsappFlowLabels.odoo}</option>
          <option value="delivery">{whatsappFlowLabels.delivery}</option>
        </select>
      </label>
      <p>Os avisos dependem da autorização do cliente. Ao trocar o fluxo, registre um novo teste para ativá-lo.</p>
    </section>}
    {section === "fiscal" && <CashPrintStationPanel scope={scope} />}
    {service && data.services.filter((item) => item.service === service).map(serviceRow)}
    {section === "implantacao" && <>
      <p>Gerência registra o teste e libera cada serviço. A instalação cuida das credenciais e a proprietária ou o proprietário aprova a conta recebedora.</p>
      {data.services.map(serviceRow)}
      {data.history.length > 0 && <details className={panel}>
        <summary>Histórico das configurações</summary>
        <ul className="space-y-1">{data.history.map(({ action, fact }, index) => {
          const [kind, subject, state] = action.split(":");
          const label = kind === "channel" ? "Formas de " + channelLabels[subject as keyof typeof channelLabels]
            : kind === "bank_proposal" ? "Conta enviada para aprovação"
            : kind === "bank_approval" ? "Conta aprovada"
            : kind === "whatsapp_flow" ? "Avisos do WhatsApp · " + whatsappFlowLabels[subject as keyof typeof whatsappFlowLabels]
            : serviceLabels[subject as ReceivingService] + " · " + ({ tested: "Teste", active: "Ativação", paused: "Pausa" }[state] ?? "");
          return <li key={index}>{label} · {fact.actor.name} · {new Date(fact.at).toLocaleString("pt-BR")}</li>;
        })}</ul>
      </details>}
    </>}
    {feedback && <p role="status">{feedback}</p>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
