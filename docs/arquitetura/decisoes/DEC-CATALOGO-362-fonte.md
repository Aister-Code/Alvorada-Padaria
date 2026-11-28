# DEC-CATALOGO-362 — Etapas e divisao da conta aprovadas

Status: approved_later. Fonte: usuario nesta conversa, 15/10/2026: “aprovado, implemente os dez pontos de delivery, balcão, mesas e divisão da conta, em todos os elegíveis, no modo dia e noite, mantendo as autorizações que já temos e comunicando cada etapa concluída.”

Proposta imediatamente anterior aprovada, registrada para verificacao local:

1. Delivery: Recebidos, Em preparo, Prontos, Entrega, Concluidos. Entrega reune subpassos dentro do card.
2. Conferencia em Prontos: preparo finalizado; conferir quantidade, escolhas, observacoes, embalagem e numeros das cestinhas antes da liberacao.
3. Gerente define responsavel padrao do setor, com substituicao por pedido e historico de autoria. Reutilizar autorizacao existente; nao promover colaborador nem mudar permissoes.
4. Entrega: conferencia do entregador, saida, entrega, recebimento quando devido, retorno das cestinhas e acerto com caixa quando necessario. Atual e proxima visiveis; demais no historico.
5. Balcao: Prontos, Entregues, Concluidos. Retirada fisica separada de pagamento e pendencias.
6. Mesa: Prontos, Servidos, Concluidos. Conta continua aberta para rodadas; conclusao exige fechamento, pagamento e liberacao.
7. Dividir conta compartilhada igualmente por pessoas ou valores personalizados, centavos exatos. Preservar comandas individuais existentes.
8. Participante pode pagar em varias formas; mostrar devido, recebido, restante por pessoa e total geral. Planejar nao registra recebimento.
9. Pendencias fisicas, financeiras e de cestinhas impedem conclusao. Uma unica venda com recebimentos vinculados.
10. Mesmos fatos em cabecalhos, seletores, cards Grade/Lista, linhas do tempo, consultas e contagens, nos temas dia/noite. Preservar autorizacoes, impressoes, conversas, alertas e historicos aprovados.

Evidencias locais antes da implementacao: convex/operations/fulfillment.ts (canSeparate, enqueueConference, changeConference e service); convex/production/stations.ts (designacoes pelo gerente); convex/operations/finance.ts e financeHelpers.ts (recebimentos parciais, venda unica, finalizacao condicionada); convex/venda/mesas.ts e src/pages/presencial/TablesPanel.tsx (comandas por pessoa e rodadas); src/pages/operations/OperationalTimelines.tsx; convex/catalog/tracking.ts; convex/dashboard/summary.ts. Copias anteriores e hashes em qa362/before-source e source-before.json no diretorio de visualizacoes desta conversa.

Autorizacao inclui registrar esta decisao, contrato e baseline para a implementacao aprovada. Schema apenas aditivo para responsabilidade e identificacao de participantes. Nao editar usuarios/PINs, ambiente, HTTPS nem permissoes existentes; nao operar pedidos reais, enviar mensagens ou imprimir fisicamente. Nao navegar no preview anteriormente negado. Validar com banco isolado de testes e fixture visual local. Sem staging, commit ou push.
