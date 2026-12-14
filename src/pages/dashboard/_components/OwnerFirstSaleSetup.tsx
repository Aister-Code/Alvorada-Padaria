import { useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { ConvexError } from "convex/values";
import { ArrowRight, Check, ClipboardCheck, CreditCard, Package, ReceiptText, Store, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import type * as SetupModule from "@/convex/management/firstSaleSetup";
import { OperationalMenuGroup, operationalMenuRowClassName } from "./OperationalMenuSection";
import { formatPaymentCents } from "@/convex/operations/financeContracts";

type Api = ApiFromModules<{ setup: typeof SetupModule }>["setup"];
const read = makeFunctionReference<"query", Api["read"]["_args"], Api["read"]["_returnType"]>("management/firstSaleSetup:read");
const complete = makeFunctionReference<"mutation", Api["complete"]["_args"], Api["complete"]["_returnType"]>("management/firstSaleSetup:complete");
type Checks = Api["read"]["_returnType"]["checks"];

export type SetupDestination = "company" | "catalog" | "payments" | "equipment" | "people" | "schedule" |
  "stock" | "prices" | "costs" | "commissions" | "inventory";

const steps = [
  { title: "Dados da Empresa e Unidades", icon: Store, checks: ["company", "catalog"],
    description: "Cadastre o nome e o endereço da unidade. Na Matriz, confira também os horários do cardápio e as taxas de entrega.",
    links: [{ to: "company", label: "Abrir dados da empresa" }, { to: "catalog", label: "Horários e taxas", matriz: true }] },
  { title: "Recebimentos e Equipamentos", icon: CreditCard, checks: ["payments", "equipment"],
    description: "Configure dinheiro, Pix e cartão conforme a unidade. Cadastre as maquinetas e prepare a impressora do Caixa.",
    links: [{ to: "payments", label: "Abrir formas de pagamento" }, { to: "equipment", label: "Abrir equipamentos", matriz: true }] },
  { title: "Equipe, Permissões e Escala", icon: Users, checks: ["team", "schedule"],
    description: "Cadastre colaboradores e PINs, escolha os acessos e monte os primeiros turnos.",
    links: [{ to: "people", label: "Abrir colaboradores" }, { to: "schedule", label: "Abrir escala" }] },
  { title: "Insumos, Ficha Técnica e Lista de Preços", icon: Package, checks: ["prices", "recipe"],
    description: "Separe fabricação própria, revenda e insumos. Vincule ingredientes às fichas técnicas e confira os preços da unidade.",
    links: [{ to: "stock", label: "Abrir cadastro e ficha técnica" }, { to: "prices", label: "Abrir Lista de Preços" }] },
  { title: "Custos Fixos, Margens e Comissões", icon: ReceiptText, checks: ["costs", "commissions"],
    description: "Registre os custos do mês, defina a margem mínima e confira as regras de comissão da equipe.",
    links: [{ to: "costs", label: "Abrir custos e margem" }, { to: "commissions", label: "Abrir comissões" }] },
  { title: "Estoque Inicial (Inventário)", icon: ClipboardCheck, checks: ["inventory"],
    description: "Conte o estoque e aprove a primeira contagem para ativar a baixa automática nesta unidade.",
    links: [{ to: "inventory", label: "Abrir inventário inicial" }] },
] as const satisfies readonly { title: string; icon: typeof Store; checks: readonly (keyof Checks)[]; description: string;
  links: readonly { to: SetupDestination; label: string; matriz?: boolean }[] }[];

const rehearsal = [
  { title: "Registrar o pedido", detail: "Balcão · 1 item de teste", action: "Enviar para preparo" },
  { title: "Preparar o pedido", detail: "Confira o item produzido.", action: "Enviar para conferência" },
  { title: "Conferir e liberar", detail: "Confira o item e a embalagem.", action: "Liberar para retirada" },
  { title: "Receber no Caixa", detail: "Pagamento simulado em dinheiro.", action: "Confirmar pagamento" },
  { title: "Conferir a gaveta", detail: "Fundo de R$ 100,00 + R$ 12,00 da venda = R$ 112,00.", action: "Concluir simulação" },
] as const;

export function OwnerFirstSaleSetup({ scope, openDestination }: {
  scope: Api["read"]["_args"];
  openDestination: (target: SetupDestination) => void;
}) {
  const data = useQuery(read, scope);
  const save = useMutation(complete);
  const [phase, setPhase] = useState<number>();
  const [recorded, setRecorded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);
  if (!data) return <p role="status">Consultando a configuração desta unidade…</p>;
  const readiness = steps.map(step => step.checks.every(key => data.checks[key]));
  const remaining = readiness.filter(done => !done).length;
  const completed = data.rehearsalAt !== null || recorded;
  const current = phase === undefined ? undefined : rehearsal[phase];

  async function advance() {
    if (phase === undefined || saving.current) return;
    if (phase + 1 < rehearsal.length) {
      setPhase(phase + 1);
      return;
    }
    if (completed) {
      setPhase(undefined);
      return;
    }
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      await save(scope);
      setRecorded(true);
      setPhase(undefined);
    } catch (failure) {
      setError(failure instanceof ConvexError && failure.data === "first_sale_setup_pending"
        ? "Uma etapa da configuração voltou a ficar pendente. Confira a lista."
        : "Não foi possível registrar a simulação. Tente novamente.");
    } finally {
      setBusy(false);
      saving.current = false;
    }
  }

  return <section className="grid min-w-0 gap-2" aria-label="Passo a passo até a primeira venda">
    <p className="text-sm text-muted-foreground">Acesso confirmado. Compartilhe o link do ERP com a equipe e use um código e PIN por colaborador.</p>
    {steps.map(({ title, description, icon, links }, index) => {
      const done = readiness[index];
      return <OperationalMenuGroup key={title} title={`${index + 1}. ${title}`} icon={icon}
        defaultOpen={index === readiness.indexOf(false)} summary={done ? "Concluído" : "Pendente"}>
        <p className="px-3 text-sm text-muted-foreground">{description}</p>
        {links.filter(link => !("matriz" in link) || scope.unit === "matriz").map(link =>
          <Button key={link.to} type="button" variant="ghost" className={operationalMenuRowClassName}
            onClick={() => openDestination(link.to)}><ArrowRight aria-hidden="true" />{link.label}</Button>)}
      </OperationalMenuGroup>;
    })}
    <OperationalMenuGroup title="7. Teste da Primeira Venda" icon={ClipboardCheck} defaultOpen={remaining === 0}
      summary={completed ? "Concluído" : "Pendente"}>
      <div className="grid gap-2 px-3 py-2">
        <p className="text-sm text-muted-foreground">Simulação com valores de exemplo. O resultado registra apenas a conclusão do ensaio.</p>
        {remaining > 0 && !completed && <p role="status" className="text-sm">
          Conclua {remaining === 1 ? "a etapa pendente" : `as ${remaining} etapas pendentes`} antes da simulação.
        </p>}
        {current ? <div className="grid gap-2 rounded-xl border bg-card p-3">
          <p className="text-sm text-muted-foreground">Passo {phase! + 1} de {rehearsal.length}</p>
          <h3 className="font-bold">{current.title}</h3>
          <p className="text-sm">{current.detail}</p>
          <p className="font-semibold">Total · {formatPaymentCents(1200)}</p>
          <Button type="button" className="min-h-11 whitespace-normal" disabled={busy || (!completed && remaining > 0)}
            onClick={() => void advance()}>{busy ? "Salvando…" : current.action}</Button>
          <Button type="button" variant="ghost" className="min-h-11" disabled={busy} onClick={() => setPhase(undefined)}>Voltar ao roteiro</Button>
        </div> : <Button type="button" className="min-h-11 whitespace-normal" disabled={!completed && remaining > 0}
          onClick={() => { setError(""); setPhase(0); }}>
          {completed ? <Check aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
          {completed ? "Repetir simulação" : "Iniciar simulação"}
        </Button>}
        {recorded && !current && <p role="status">Simulação concluída nesta unidade.</p>}
        {error && <p role="alert">{error}</p>}
      </div>
    </OperationalMenuGroup>
  </section>;
}
