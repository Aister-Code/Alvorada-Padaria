import { useContext, useEffect, useId, useRef, useState } from "react";
import { Bike, ChevronRight, FolderOpen, House, Info, ListChecks, Map, Menu, NotebookPen, Package, Receipt, Search, Square, UserRound, Volume2, Wallet, type LucideIcon } from "lucide-react";
import { Tabs } from "radix-ui";
import { OperatorContext, OperatorDelegationContext } from "@/auth/sessionCredential";
import { useOperatorAppearance } from "@/components/providers/operatorAppearance";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { hasSoloShiftAuthorization } from "@/convex/auth/rolePermissions";
import { canReceiveCatalog } from "@/pages/catalog-reception/access";
import { getModulesForRole, getQuickSectors, type QuickSectorPage } from "../_lib/modules";
import { OperationalDialog } from "./OperationalDialog";
import { operationalMenuRowClassName } from "./OperationalMenuSection";
import { OperationalSectorContext } from "./OperationalSectorSwitcher";

type GuideKey = "inicio" | QuickSectorPage;
type GuideItem = { label: string; text: string; icon: LucideIcon };
type GuideSection = { title: string; items: GuideItem[] };
type GuideDefinition = { name: string; title: string; description: string; sections: GuideSection[] };
type GuideEntry = { id: GuideKey; icon: LucideIcon };
type GuideSector = Pick<ReturnType<typeof getQuickSectors>[number], "page" | "icon">;

const guides: Record<GuideKey, GuideDefinition> = {
  inicio: {
    name: "Início", title: "Guia do Início", description: "Cartões, contadores e atalhos",
    sections: [
      { title: "Cabeçalho e busca", items: [
        { icon: UserRound, label: "Perfil e turno", text: "Mostra o operador, a unidade e quem está no turno." },
        { icon: Search, label: "Lupa", text: "Procura pedidos que seu perfil pode consultar." },
        { icon: Menu, label: "Menu", text: "Reúne ações do sistema e a chave Exibir Guia da Página." },
      ] },
      { title: "Setores e atalhos", items: [
        { icon: FolderOpen, label: "Contadores dos cartões", text: "O selo de pasta mostra o total em andamento. Os números abaixo mostram cada etapa." },
        { icon: NotebookPen, label: "Pedidos", text: "Mostra o total que você pode consultar e quantos desses pedidos têm novidades." },
      ] },
    ],
  },
  delivery: {
    name: "Delivery", title: "Guia do Delivery", description: "Recebidos, preparo, entrega e acerto",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: ListChecks, label: "Etapas e contadores", text: "O número maior mostra quantos pedidos estão na etapa. O sino aparece depois do número de pendências da etapa. No Início, a pasta do Delivery mostra os pedidos em aberto." },
        { icon: Search, label: "Lupa", text: "Procura pedidos que seu perfil pode consultar." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: Bike, label: "Liberar para entrega", text: "Em Prontos, abra a ficha, confira os itens e selecione o entregador. Use Liberar para entrega quando a conferência estiver concluída." },
      ] },
    ],
  },
  presencial: {
    name: "Balcão", title: "Guia do Balcão", description: "Fila, preparo e conferência",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: ListChecks, label: "Fila do Balcão", text: "Em andamento reúne os pedidos da fila. Aguardando preparo indica quantos ainda esperam entrar em preparo. Use Em preparo ou Prontos para filtrar." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: Receipt, label: "Fichas", text: "Abra a ficha para acompanhar os itens e as ações disponíveis na etapa." },
      ] },
    ],
  },
  mesas: {
    name: "Mesas", title: "Guia de Mesas", description: "Mapa e comandas",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: Map, label: "Mapa de mesas", text: "Abre a visão das mesas. Os filtros mostram os pedidos da etapa selecionada." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: NotebookPen, label: "Comandas", text: "Escolha a mesa e abra a comanda para consultar os itens registrados." },
      ] },
    ],
  },
  caixa: {
    name: "Caixa", title: "Guia do Caixa", description: "Recebimentos e turno",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: Wallet, label: "Recebimentos", text: "Reúne pagamentos a tratar. Abra o registro para conferir os valores." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: ListChecks, label: "Turno do caixa", text: "Abra os lançamentos e as ações autorizadas para o turno." },
      ] },
    ],
  },
  venda: {
    name: "PDV", title: "Guia do PDV", description: "Novo pedido",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: Receipt, label: "Novo pedido", text: "Use Novo pedido para iniciar um atendimento." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: ListChecks, label: "Itens e recebimento", text: "Escolha os produtos e revise o pedido antes de confirmar o recebimento." },
      ] },
    ],
  },
  estoque: {
    name: "Estoque", title: "Guia do Estoque", description: "Lista de preços e sachês",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: Package, label: "Lista de preços", text: "Localize o produto para consultar preço e disponibilidade." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: FolderOpen, label: "Cadastro de sachês", text: "O acesso a esse cadastro aparece conforme a autorização." },
      ] },
    ],
  },
  entregas: {
    name: "Minhas entregas", title: "Guia de Minhas entregas", description: "Pedidos atribuídos e acerto",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: Bike, label: "Filas de entrega", text: "Os quadros mostram os pedidos atribuídos a você em cada etapa." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: ListChecks, label: "Saída e retorno", text: "Abra a ficha para confirmar o recebimento, registrar a saída e verificar as ações de retorno ou acerto disponíveis." },
      ] },
    ],
  },
};

function currentGuide(name: string, active: QuickSectorPage | undefined): GuideDefinition {
  if (active && (name === "Presencial" || name === "Lista de preços")) return guides[active];
  return Object.values(guides).find((guide) => guide.name === name) ?? {
    name,
    title: `Guia da Página · ${name}`,
    description: "",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: ListChecks, label: "Título e filtros", text: "O título identifica a rotina. Os filtros e as ações aparecem conforme a etapa e o seu acesso." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: Receipt, label: "Fichas", text: "Abra a ficha para consultar os dados e as ações disponíveis." },
      ] },
    ],
  };
}

// Position the shared dialog at the bottom on mobile while leaving space for any operational notice.
const guideDialogPlacement = `
  [data-operational-dialog-panel] > div:has(> div > [data-operational-guide-emblem]) {
    position: relative;
    padding-inline-start: 3.5rem;
  }
  @media (max-width: 639px) {
    [role="dialog"]:has(> [data-operational-dialog-panel] > [data-operational-dialog-body] > [data-operational-page-guide]):not(:has(> [data-operational-notice-slot])) {
      top: auto !important;
      bottom: env(safe-area-inset-bottom, 0px);
      min-height: min(34rem, calc(100dvh - 4rem - env(safe-area-inset-bottom, 0px)));
      max-height: calc(100dvh - 4rem - env(safe-area-inset-bottom, 0px)) !important;
      width: min(100vw, 32rem);
      border-radius: 1.25rem 1.25rem 0 0;
    }
  }
`;

export function PageGuidePreference() {
  const appearance = useOperatorAppearance();
  const switchId = useId();
  if (!appearance) return null;
  return <div className="flex items-center justify-between gap-2 px-2">
    <label htmlFor={switchId} className="grid cursor-pointer py-1">
      <strong>Exibir Guia da Página</strong>
      <span className="text-sm text-muted-foreground">
        {appearance.showPageGuide ? "Ativado em todas as telas" : "Oculto em todas as telas"}
      </span>
    </label>
    <Switch id={switchId} checked={appearance.showPageGuide} onCheckedChange={appearance.setPageGuide} />
  </div>;
}

export function OperationalPageGuide({ title, sector, unit, sectors, onOpenHelp }: {
  title: string;
  sector?: string;
  unit?: string;
  sectors?: readonly GuideSector[];
  onOpenHelp?: () => void;
}) {
  const appearance = useOperatorAppearance();
  const access = useContext(OperatorContext);
  const delegation = useContext(OperatorDelegationContext);
  const navigation = useContext(OperationalSectorContext);
  if (!appearance?.showPageGuide) return null;

  const operator = access?.operator;
  const activeUnit = unit ?? operator?.units.find((item) => item !== "*");
  const current = currentGuide(sector ?? title, navigation?.active);
  const entries: GuideEntry[] = [];
  if (access?.ready && operator && activeUnit && operator.units.some((item) => item === activeUnit || item === "*")) {
    if (delegation?.active) {
      const matching = (Object.keys(guides) as GuideKey[]).find((key) => guides[key] === current);
      if (matching) entries.push({ id: matching, icon: Info });
    } else {
      const catalogAvailable = canReceiveCatalog(operator);
      const solo = hasSoloShiftAuthorization(operator, activeUnit);
      const courier = operator.role === "delivery" && (!solo || !catalogAvailable);
      const authorizedSectors = sectors ?? navigation?.sectors ??
        getQuickSectors(operator, activeUnit, catalogAvailable, solo, true);
      if (!courier) entries.push({ id: "inicio", icon: House });
      entries.push(...authorizedSectors.map(({ page, icon }) => ({ id: page, icon })));
      if (!entries.some(({ id }) => id === "estoque") &&
          getModulesForRole(operator, { unit: activeUnit, production: false }).some(({ id }) => id === "estoque")) {
        entries.push({ id: "estoque", icon: Package });
      }
    }
  }

  return <PageGuideDialog
    key={JSON.stringify([operator?.operatorId, activeUnit, delegation?.active?.access, current.name])}
    current={current}
    entries={entries}
    buttonLabel={sector ? `Guia da Página · ${sector}` : "Guia da Página"}
    onOpenHelp={onOpenHelp}
  />;
}

function PageGuideDialog({ current, entries, buttonLabel, onOpenHelp }: {
  current: GuideDefinition;
  entries: GuideEntry[];
  buttonLabel: string;
  onOpenHelp?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"tela" | "geral">("tela");
  const [guideId, setGuideId] = useState<GuideKey>();
  const [speaking, setSpeaking] = useState<number>();
  const [audioError, setAudioError] = useState(false);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const screenTab = useRef<HTMLButtonElement>(null);
  const speech = typeof window !== "undefined" ? window.speechSynthesis : undefined;
  const canSpeak = Boolean(speech && typeof SpeechSynthesisUtterance !== "undefined");
  const guide = guideId && entries.some(({ id }) => id === guideId) ? guides[guideId] : current;
  useEffect(() => {
    return () => {
      if (!utterance.current) return;
      utterance.current = null;
      speech?.cancel();
    };
  }, [speech]);

  function stopReading() {
    const wasReading = Boolean(utterance.current);
    utterance.current = null;
    if (wasReading) speech?.cancel();
    setSpeaking(undefined);
    setAudioError(false);
  }

  function changeTab(next: "tela" | "geral") {
    stopReading();
    setTab(next);
    const body = tabs.current?.closest<HTMLElement>("[data-operational-dialog-body]");
    if (body) body.scrollTop = 0;
  }

  function play(index: number, section: GuideSection) {
    const alreadyReading = speaking === index;
    utterance.current = null;
    speech?.cancel();
    setAudioError(false);
    if (alreadyReading || !speech) {
      setSpeaking(undefined);
      return;
    }
    const content = section.items.map(({ label, text }) => `${label}. ${text}`).join(" ");
    const reading = new SpeechSynthesisUtterance(content);
    reading.lang = "pt-BR";
    utterance.current = reading;
    const reset = () => {
      if (utterance.current !== reading) return;
      utterance.current = null;
      setSpeaking(undefined);
    };
    reading.onend = reset;
    reading.onerror = (event) => {
      if (utterance.current !== reading) return;
      reset();
      if (event.error !== "canceled" && event.error !== "interrupted") setAudioError(true);
    };
    setSpeaking(index);
    speech.speak(reading);
  }
  return <>
    <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0 text-current hover:bg-white/10 hover:text-current"
      aria-label={buttonLabel} title="Guia da Página" onClick={() => {
        setGuideId(undefined);
        setTab("tela");
        setOpen(true);
      }}>
      <Info aria-hidden="true" className="size-5" />
    </Button>
    <OperationalDialog open={open} title={guide.title} subtitle="Ícones, contadores e ações da tela"
      headerActions={<span aria-hidden="true" data-operational-guide-emblem
        className="absolute start-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg bg-[#f6e9db] text-[#8c402b] dark:bg-[#49392b] dark:text-[#ffbf9f]">
        <Info className="size-5" />
      </span>}
      onClose={() => { stopReading(); setOpen(false); }}>
      <style>{guideDialogPlacement}</style>
      <Tabs.Root value={tab} onValueChange={(value) => changeTab(value === "geral" ? "geral" : "tela")}
        data-operational-page-guide>
        <div className="sticky top-0 z-10 bg-[#fffdfa] pb-3 dark:bg-card">
          <Tabs.List ref={tabs} aria-label="Conteúdo do guia" className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted p-1">
            <Tabs.Trigger ref={screenTab} value="tela" className={guideTabClassName}>Guia desta tela</Tabs.Trigger>
            <Tabs.Trigger value="geral" className={guideTabClassName}>Lista Geral</Tabs.Trigger>
          </Tabs.List>
        </div>
        <Tabs.Content value="tela" className="space-y-2.5">
          {guide.sections.map((section, index) => (
            <section key={section.title} className="rounded-xl border border-border bg-muted/50 px-3 pb-3 pt-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">{index + 1} · {section.title}</h3>
                <Button type="button" variant="ghost" className="min-h-11 shrink-0 gap-1 px-2 text-[#8c402b] dark:text-[#ffbf9f]"
                  disabled={!canSpeak} aria-label={speaking === index ? `Parar áudio · ${section.title}` : `Ouvir · ${section.title}`}
                  onClick={() => play(index, section)}>
                  {speaking === index ? <Square aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
                  {speaking === index ? "Parar" : "Ouvir"}
                </Button>
              </div>
              <ul className="space-y-2.5">
                {section.items.map(({ icon: Icon, label, text }) => (
                  <li key={label} className="flex items-start gap-2 text-sm leading-snug">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#f6e9db] text-[#8c402b] dark:bg-[#49392b] dark:text-[#ffbf9f]">
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <div><strong>{label}</strong><p className="text-muted-foreground">{text}</p></div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {(!canSpeak || audioError) && <p role="status" className="py-2 text-sm">Áudio indisponível neste navegador.</p>}
        </Tabs.Content>
        <Tabs.Content value="geral" className="space-y-2">
          <p className="text-sm text-muted-foreground">Telas disponíveis para seu perfil</p>
          <ul className="space-y-1.5">
            {entries.map(({ id, icon: Icon }) => (
              <li key={id}>
                <Button type="button" variant="ghost"
                  className={`${operationalMenuRowClassName} h-auto min-h-11 border border-border bg-muted/50 px-2 py-1.5 whitespace-normal`}
                  onClick={() => {
                    setGuideId(id);
                    changeTab("tela");
                    screenTab.current?.focus();
                  }}>
                  <Icon aria-hidden="true" className="size-4 shrink-0 text-[#8c402b] dark:text-[#ffbf9f]" />
                  <span className="min-w-0 flex-1 text-left">
                    <strong className="block">{guides[id].name}</strong>
                    <span className="block text-xs font-normal text-muted-foreground">{guides[id].description}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
                </Button>
              </li>
            ))}
          </ul>
        </Tabs.Content>
      </Tabs.Root>
      {onOpenHelp && <Button type="button" variant="ghost" className={operationalMenuRowClassName}
        onClick={() => { stopReading(); setOpen(false); onOpenHelp(); }}>Ajuda e suporte</Button>}
    </OperationalDialog>
  </>;
}

const guideTabClassName = "min-h-11 min-w-0 rounded-lg border border-transparent px-2 py-1 text-sm font-semibold text-muted-foreground data-[state=active]:border-border data-[state=active]:bg-[#fffdfa] data-[state=active]:text-foreground dark:data-[state=active]:bg-card";
