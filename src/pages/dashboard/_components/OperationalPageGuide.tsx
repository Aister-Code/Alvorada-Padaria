import { useEffect, useId, useRef, useState } from "react";
import { Info, Square, Volume2 } from "lucide-react";
import { useOperatorAppearance } from "@/components/providers/operatorAppearance";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { OperationalDialog } from "./OperationalDialog";

const pageTopics: Record<string, [string, string]> = {
  Delivery: [
    "O número na pasta mostra os pedidos em aberto. O número grande mostra quantos pedidos estão na etapa. Onde aparece o sinal de exclamação, o segundo número mostra as pendências. A lupa procura pedidos.",
    "Em Prontos, abra a ficha, confira os itens e selecione o entregador. Use Liberar para entrega quando a conferência estiver concluída.",
  ],
  Balcão: [
    "Todos do balcão reúne os pedidos em andamento, incluindo Abertos. Em preparo e Prontos filtram cada etapa.",
    "Abra o pedido para acompanhar os itens e as ações disponíveis na etapa.",
  ],
  Mesas: [
    "Mapa de mesas abre a visão das mesas. Os filtros mostram pedidos na etapa selecionada.",
    "Escolha a mesa e abra a comanda para consultar os itens registrados.",
  ],
  Caixa: [
    "Recebimentos reúne pagamentos a tratar. Turno do caixa abre os lançamentos e as ações do turno.",
    "Abra o registro para conferir os valores e ver as ações autorizadas para o turno.",
  ],
  PDV: [
    "O título identifica o ponto de venda. Use Novo pedido para iniciar o atendimento.",
    "Escolha os produtos e revise o pedido antes de confirmar o recebimento.",
  ],
  Estoque: [
    "Lista de preços dá acesso aos produtos. Cadastro de sachês aparece para a gerência.",
    "Na Lista de preços, localize o produto para consultar preço e disponibilidade.",
  ],
};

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

export function OperationalPageGuide({ title, sector }: { title: string; sector?: string }) {
  const appearance = useOperatorAppearance();
  const [open, setOpen] = useState(false);
  const [speaking, setSpeaking] = useState<string>();
  const [audioError, setAudioError] = useState(false);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const speech = typeof window !== "undefined" ? window.speechSynthesis : undefined;
  const canSpeak = Boolean(speech && typeof SpeechSynthesisUtterance !== "undefined");
  const enabled = Boolean(appearance?.showPageGuide);
  useEffect(() => {
    if (!open || !enabled) return;
    return () => {
      utterance.current = null;
      speech?.cancel();
    };
  }, [open, enabled, speech]);

  if (!enabled) return null;
  const [top, actions] = pageTopics[sector ?? title] ?? [
    title === "Início" ? "O seletor ao lado do nome mostra o perfil, a unidade e o turno. A lupa pesquisa pedidos e o menu reúne as opções do sistema."
      : "O título identifica a rotina. Os filtros e as ações aparecem de acordo com a etapa e o acesso do seu perfil.",
    "Abra a ficha para consultar os dados e as ações disponíveis.",
  ];
  const topics = [["1 · Topo e filtros", top], ["2 · Ações da rotina", actions]];
  function play(label: string, content: string) {
    utterance.current = null;
    speech?.cancel();
    setAudioError(false);
    if (speaking === label || !speech) {
      setSpeaking(undefined);
      return;
    }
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
    setSpeaking(label);
    speech.speak(reading);
  }
  return <>
    <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0 text-current hover:bg-white/10 hover:text-current"
      aria-label={sector ? `Guia da Página · ${sector}` : "Guia da Página"} title="Guia da Página" onClick={() => { setAudioError(false); setOpen(true); }}>
      <Info aria-hidden="true" className="size-5" />
    </Button>
    <OperationalDialog open={open} title={`Guia da Página · ${sector ?? title}`} onClose={() => { setOpen(false); setSpeaking(undefined); }}>
      {topics.map(([label, content]) => <section key={label} className="border-b border-border py-2 last:border-b-0">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold">{label}</h3>
          <Button type="button" variant="ghost" className="min-h-11 shrink-0 gap-2 px-2"
            disabled={!canSpeak} aria-label={speaking === label ? `Parar áudio · ${label}` : `Ouvir · ${label}`}
            onClick={() => play(label, content)}>
            {speaking === label ? <Square aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
            {speaking === label ? "Parar" : "Ouvir"}
          </Button>
        </div>
        <p className="text-sm leading-relaxed">{content}</p>
      </section>)}
      {(!canSpeak || audioError) && <p role="status" className="py-2 text-sm">Áudio indisponível neste navegador.</p>}
    </OperationalDialog>
  </>;
}
