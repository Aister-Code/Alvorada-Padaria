import { useState } from "react";
import { useMutation, usePaginatedQuery } from "convex/react";
import { ArrowLeft, MessageCircle, Settings } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import MessageTimeline from "./_components/MessageTimeline";
import type { WhatsAppConversation } from "./_components/types";

export function MetaWhatsAppInbox({
  credential,
  unit,
  onStartOrder,
  onConfigure,
  inline = false,
}: {
  credential: string;
  unit: string;
  onStartOrder?: () => void;
  onConfigure?: () => void;
  inline?: boolean;
}) {
  const scope = { credential, unit };
  const inbox = usePaginatedQuery(api.ojc.whatsapp.metaInbox, scope, { initialNumItems: 20 });
  const markRead = useMutation(api.ojc.whatsapp.marcarConversaLida);
  const [selected, setSelected] = useState<WhatsAppConversation | null>(null);
  const messages = usePaginatedQuery(
    api.ojc.whatsapp.metaMessages,
    selected ? { ...scope, conversaId: selected._id } : "skip",
    { initialNumItems: 24 },
  );
  if (!inline && !inbox.results.length && !selected && inbox.status !== "CanLoadMore") return null;

  const title = selected?.clienteNomeSnapshot || selected?.clienteTelefoneSnapshot || "WhatsApp";
  const phone = selected?.telefoneNormalizado;
  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      {phone && /^[1-9]\d{9,14}$/.test(phone) && (
        <Button asChild variant="outline" className="min-h-11 whitespace-normal">
          <a href={`https://wa.me/${phone}`} target="_blank" rel="noopener noreferrer">
            Responder no WhatsApp
          </a>
        </Button>
      )}
      {onStartOrder && (
        <Button type="button" className="min-h-11" onClick={() => {
          setSelected(null);
          onStartOrder();
        }}>
          Nova venda
        </Button>
      )}
    </div>
  );
  const history = selected && (
    <>
      {messages.status === "CanLoadMore" && (
        <Button type="button" variant="ghost" onClick={() => messages.loadMore(24)}>
          Mensagens anteriores
        </Button>
      )}
      <MessageTimeline messages={messages.status === "LoadingFirstPage" ? undefined : [...messages.results].reverse()} />
    </>
  );
  if (inline && selected) {
    return (
      <section aria-label={title} className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="icon" variant="ghost"
            aria-label="Voltar às conversas do WhatsApp" onClick={() => setSelected(null)}>
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Button>
          <h3 className="min-w-0 break-words font-semibold">{title}</h3>
        </div>
        {history}
        {actions}
      </section>
    );
  }
  return (
    <section aria-label="Conversas do WhatsApp" className="space-y-2">
      {!inline && <h2 className="font-semibold">WhatsApp</h2>}
      {inline && inbox.status === "LoadingFirstPage" && <p role="status">Carregando conversas…</p>}
      {inline && inbox.status === "Exhausted" && !inbox.results.length && (
        <p className="py-2">Nenhuma conversa do WhatsApp nesta unidade.</p>
      )}
      {inbox.results.map((row) => (
        <Button
          key={row._id}
          type="button"
          variant="outline"
          className="h-auto min-h-12 w-full justify-start whitespace-normal py-2 text-left"
          onClick={() => {
            setSelected(row);
            if (row.naoLidas) void markRead({ ...scope, conversaId: row._id }).catch(() => {});
          }}
        >
          <MessageCircle className="size-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 break-words">
            <strong className="block">{row.clienteNomeSnapshot || row.clienteTelefoneSnapshot}</strong>
            {row.ultimoTextoSnapshot && <span className="line-clamp-2">{row.ultimoTextoSnapshot}</span>}
          </span>
          {row.naoLidas > 0 && <span aria-label={`${row.naoLidas} mensagens não lidas`}>{row.naoLidas}</span>}
        </Button>
      ))}
      {inbox.status === "CanLoadMore" && (
        <Button type="button" variant="ghost" onClick={() => inbox.loadMore(20)}>
          Mais conversas do WhatsApp
        </Button>
      )}
      {onConfigure && (
        <Button type="button" variant="ghost" className="min-h-11 gap-2" onClick={onConfigure}>
          <Settings className="size-4" aria-hidden="true" />
          Configurar WhatsApp
        </Button>
      )}
      {selected && (
        <OperationalDialog open title={title} onClose={() => setSelected(null)} footer={actions}>
          {history}
        </OperationalDialog>
      )}
    </section>
  );
}
