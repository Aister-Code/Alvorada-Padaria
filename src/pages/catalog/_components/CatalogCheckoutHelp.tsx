import { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const guides = {
  address: { title: "Dados e endereço", text: "Informe seu celular com DDD. Para entrega, preencha e salve o endereço para abrir o pagamento. Você pode conferir os dados na revisão do pedido." },
  payment: { title: "Formas de pagamento", text: "O Pix é pago online. Se o catálogo oferecer pagamento na entrega ou retirada, você pode escolher maquineta ou dinheiro. Informe se precisa de troco." },
  estimate: { title: "Previsão de entrega", text: "Quando disponível, o carrinho mostra uma faixa estimada. Em momentos de maior movimento, ele informa os minutos extras da fila da cozinha." },
  review: { title: "Revisar pedido", text: "Confira os itens, o endereço ou a retirada e a forma de pagamento antes de continuar." },
  pix: { title: "Pagar com Pix", text: "Escaneie o QR Code ou copie o código e pague pelo banco. Aguarde a confirmação. O pedido entra na fila da loja depois que o banco confirma o pagamento." },
  receipt: { title: "Acompanhar pedido", text: "Abra Seu pedido para consultar o andamento. Se a opção de WhatsApp estiver disponível e você a selecionou, a loja também pode enviar avisos da jornada." },
};
export type CatalogCheckoutTopic = keyof typeof guides;

const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function CatalogCheckoutHelp({ topic }: { topic: CatalogCheckoutTopic }) {
  const [general, setGeneral] = useState(false);
  const [search, setSearch] = useState("");
  const canRead = typeof window.speechSynthesis !== "undefined" && typeof SpeechSynthesisUtterance !== "undefined";
  useEffect(() => () => { if (canRead) window.speechSynthesis.cancel(); }, [canRead]);
  const results = general
    ? Object.values(guides).filter(({ title, text }) => fold(`${title} ${text}`).includes(fold(search.trim())))
    : [guides[topic]];

  function read(title: string, text: string) {
    const speech = new SpeechSynthesisUtterance(`${title}. ${text}`);
    speech.lang = "pt-BR";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(speech);
  }

  return <section className="space-y-2 border-t px-4 py-3" aria-label="Guia do checkout">
    <div className="grid grid-cols-2 gap-2">
      <Button type="button" variant={!general ? "default" : "outline"} aria-pressed={!general} onClick={() => setGeneral(false)}>Guia desta etapa</Button>
      <Button type="button" variant={general ? "default" : "outline"} aria-pressed={general} onClick={() => setGeneral(true)}>Lista Geral</Button>
    </div>
    {general && <Input type="search" aria-label="Buscar no guia do checkout" placeholder="Ex. Pix ou troco"
      value={search} onChange={event => setSearch(event.target.value)} />}
    {results.length === 0 && <p role="status">Nenhuma instrução encontrada.</p>}
    {results.map(({ title, text }) => <div key={title} className="rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">{title}</h3>
        {canRead && <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0"
          aria-label={`Ouvir ${title}`} onClick={() => read(title, text)}><Volume2 aria-hidden="true" className="size-5" /></Button>}
      </div>
      <p>{text}</p>
    </div>)}
  </section>;
}
