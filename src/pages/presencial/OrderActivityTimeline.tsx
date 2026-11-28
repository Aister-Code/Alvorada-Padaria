import { useState } from "react";
import { HistoryRecord } from "../operations/OperationalHistory";
import { historyTimestamp } from "../operations/OperationalHistory";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { ServiceElapsedHistory } from "../catalog/_components/ServiceCommunication";
import {
  catalogReadingTextClassName,
  catalogProductDescriptionToneClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
type Scope = { credential: string; unit: string };
const money = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const eventLabels: Record<string, string> = {
  pedido_criado: "Pedido aberto",
  item_adicionado: "Item adicionado",
  item_removido: "Item removido",
  item_alterado: "Quantidade alterada",
  pedido_enviado_producao: "Enviado à produção",
  pedido_em_producao: "Em produção",
  pedido_pronto: "Pedido pronto",
  pedido_entregue: "Entregue ao cliente",
  pedido_cancelado: "Pedido cancelado",
  pedido_reaberto: "Pedido reaberto",
  venda_fechada: "Venda fechada",
  rodada_registrada: "Rodada registrada",
  comanda_fechamento_solicitado: "Fechamento solicitado",
  comanda_retomada: "Comanda retomada",
  comanda_mesa_liberada: "Saída confirmada · mesa liberada",
  comanda_encerrada: "Atendimento finalizado",
  comanda_fechada_sem_consumo: "Fechada sem consumo",
  pedido_alterado: "Pedido atualizado",
  itens_servidos: "Itens entregues",
  item_preparo_iniciado: "Preparo iniciado",
  item_preparo_concluido: "Preparo concluído",
  item_separacao_concluida: "Separação concluída",
  pedido_transferido: "Atendimento transferido",
};
const date = (value: string) => new Date(value).toLocaleString("pt-BR");
export function OrderActivityTimeline({
  scope,
  pedidoId,
  cursor = null,
}: {
  scope: Scope;
  pedidoId: Id<"pedidos">;
  cursor?: string | null;
}) {
  const data = useQuery(api.venda.presencial.events, {
    ...scope,
    pedidoId,
    paginationOpts: { numItems: 20, cursor },
  });
  const [more, setMore] = useState<string | null>(null);
  if (data === undefined)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando...
      </p>
    );
  return (
    <>
      <OrderActivityRecords events={data.page} />
      {more ? (
        <OrderActivityTimeline
          key={more}
          scope={scope}
          pedidoId={pedidoId}
          cursor={more}
        />
      ) : !data.isDone ? (
        <Button
          variant="contextual"
          className="min-h-11 w-full"
          onClick={() => setMore(data.continueCursor)}
        >
          Carregar mais
        </Button>
      ) : null}
    </>
  );
}
export function OrderActivityRecords({
  events,
}: {
  events: FunctionReturnType<typeof api.venda.presencial.events>["page"];
}) {
  return (
    <>
      {events.map((event) => (
        <HistoryRecord
          key={event.id}
          as="p"
          eventKey={`presencial:${event.id}`}
          at={historyTimestamp(event.horario)}
          summary={event.resumo || eventLabels[event.tipo] || event.tipo}
          actor={event.colaborador}
          details={
            <>
              <time dateTime={event.horario}>{date(event.horario)}</time>
              {event.tipo === "item_adicionado" && (
                <ServiceElapsedHistory at={historyTimestamp(event.horario)} />
              )}
              {event.tela && <span className="block">{event.tela}</span>}
              {event.valorAntes !== null &&
                event.valorAntes !== undefined &&
                event.valorDepois !== null &&
                event.valorDepois !== undefined &&
                event.valorAntes !== event.valorDepois && (
                  <span className="block">
                    {money(event.valorAntes / 100)} →{" "}
                    {money(event.valorDepois / 100)}
                  </span>
                )}
            </>
          }
          className={`border-l-2 border-[#cbd3ba] py-1 pl-3 ${catalogReadingTextClassName}`}
        >
          <span className="block font-semibold">
            {event.resumo || eventLabels[event.tipo] || event.tipo}
          </span>
          {event.tipo === "item_adicionado" && (
            <ServiceElapsedHistory at={historyTimestamp(event.horario)} />
          )}
          <span className={`block ${catalogProductDescriptionToneClassName}`}>
            {event.colaborador} ·{" "}
            <time dateTime={event.horario}>{date(event.horario)}</time>
            {event.tela && <> · {event.tela}</>}
          </span>
          {event.valorAntes !== null &&
            event.valorAntes !== undefined &&
            event.valorDepois !== null &&
            event.valorDepois !== undefined &&
            event.valorAntes !== event.valorDepois && (
              <span
                className={`block ${catalogProductDescriptionToneClassName}`}
              >
                {money(event.valorAntes / 100)} →{" "}
                {money(event.valorDepois / 100)}
              </span>
            )}
        </HistoryRecord>
      ))}
    </>
  );
}
