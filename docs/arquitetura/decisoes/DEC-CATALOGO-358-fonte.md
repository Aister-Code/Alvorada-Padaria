# DEC-CATALOGO-358 — Dez ajustes da jornada operacional

Status: approved_later. Fonte verificavel: aprovacao textual do usuario em 15/10/2026, transcrita: “aprovado, implemente os dez pontos em todos os elegiveis, no modo dia e noite, mantendo as autorizacoes que jah temos e comunicando cada etapa concluida.”

Proposta imediatamente anterior aprovada:
1. Cadastrar novo endereco dentro de Alterar entrega, reusar cadastro/campos e recalcular taxa/total antes de confirmar.
2. Zero enderecos abre formulario; um mostra dados sem seletor; varios mostram seletor. Cadastro de outro sempre disponivel.
3. Ocultar lixeira com uma unica linha ativa, manter edicao/cancelamento; varias linhas seguem permissao gerencial.
4. Cancelar pedido para quem tem autorizacao propria/responsabilidade, Solicitar cancelamento para demais. Manter motivo, historico, avisos, estornos e configuracao de responsavel.
5. Apos aceite nao parar em Aceitos: fila Em preparo conforme setor. Aceite factual fica no historico; preparo real nao e marcado concluido automaticamente. Sem preparo de cozinha segue separacao/conferencia.
6. Prontos: conferir itens, identificar cestinhas e liberar, reutilizando conferencia/numero existentes.
7. Entregador confirma recebimento apos conferir itens, observacoes e cestinhas antes de sair; fato distinto da conferencia do separador.
8. Conferido, saiu, entregue e recebido quando necessario; saldo parcial e quitacao factual.
9. Devolucao/recebimento de cestinhas e prestacao/conferencia de contas reutilizam registros existentes; entrega nao fecha pendencias.
10. Linha do tempo por setor, concluidas laranja, atual destacada, futuras discretas/inacessiveis; resumo/expansao sem duplicidade, autor/horario.

Evidencias de codigo: OrderFulfillmentControl mostra select para qualquer quantidade; CustomerEditor tem campos canonicos de endereco; changeFulfillment le cadastro atual. OrderItemsPreview.useItemRemoval nao exclui ultimo item do trigger, embora OrderItemRemoval ja bloqueie. OrderActionsMenu usa copy fixa; OrderChanges/changes.save ja reconhecem cancelamento proprio. Tracking/ManagerSummary expõem Aceitos. Dispatch possui assign/depart/deliver sem confirmacao propria de recebimento. OperationalTimelines, BasketControl, fulfillment e finance ja guardam fatos de etapas.

Escopo: acessos operacionais existentes elegiveis, componentes canonicos e permissoes mantidas. Nao conceder acesso a contas reais. Sem excluir historicos, iniciar/concluir preparo ficticio, receber dinheiro automaticamente, publicar HTTPS ou enviar mensagens externas. Novos enderecos sao acrescidos ao cliente correto, sem alterar Consumidor final global; mudanca efetiva do pedido segue DEC357 e autorizacao posterior. Ativacao local somente apos backup completo antes/depois na qa334 ja autorizada. Sem commit/push.
