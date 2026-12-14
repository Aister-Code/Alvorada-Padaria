# DEC-CATALOGO-381 — Entrega, retorno e acerto

Status: aprovado.

## Evidencia e aprovacao

Usuario: “aprovado, implemente os seis pontos do fluxo de entrega e acerto em todos os elegíveis, na Grade e Lista, no modo dia e noite, mantendo as autorizações que já temos e comunicando cada etapa concluída.”

Mockup aprovado: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/entrega-proxima-acao-e-acerto.html.

## Seis pontos

1. Conferencia do embalador: Encaminhar à entrega (oliva), com a mutacao de liberacao existente.
2. Entregador: Receber pedido (laranja), Sair para entrega (azul), Confirmar entrega (teal).
3. Receber pagamento (ambar) somente com saldo real positivo, reutilizando o formulario financeiro canonico e pagamentos parciais existentes.
4. Cheguei à loja (violeta), fato auditavel e idempotente. Novas saidas compartilham identificador por unidade e entregador ate a volta registrada; chegada abrange os pedidos entregues dessa saida. Pedido ainda em rota impede encerrar a saida; cancelamento conserva retorno proprio. Pedidos antigos finalizados nao sao reabertos.
5. Apresentar acerto / Aguardando caixa / Conferir no caixa: apresentacao pelo entregador ou gerente e conferencia apenas por acesso de caixa ja autorizado. Saldo, diferencas e ocorrencias conservam pendencia.
6. Concluido (verde) somente apos fatos fisicos e financeiros necessarios, sem simular pagamento ou conferir caixa automaticamente.

## Fontes tecnicas verificaveis

- convex/operations/dispatch.ts e dispatchContracts.ts: designacao, recebimento, saida, entrega, autoria, versao e idempotencia.
- convex/operations/finance.ts, financeContracts.ts e financeHelpers.ts: pagamentos, fundos, apresentacao, conferencia, diferencas e conclusao.
- convex/operations/serviceJourney.ts: projecao de fila, sem reescrever status financeiro.
- convex/operations/changes.ts: novo preparo autorizado limpa a volta atual e conserva os fatos anteriores no evento de entrega.
- src/pages/encomendas/page.tsx: encomendas prontas para entrega reutilizam conferencia, recebimento e acoes de entrega no resumo.
- src/pages/operations/DispatchPanel.tsx, OrderConferenceBoard.tsx e PaymentControl.tsx: componentes canonicos de acoes.
- DEC-CATALOGO-380: organizacao dos cards; DEC-CATALOGO-371: fluxo sem cestinhas.

## Limites

Uma acao principal por card, responsavel e estado legiveis, Grade/Lista e ambas as paletas do mockup. Reutilizar formularios e permissoes existentes. Novos campos opcionais preservam contratos historicos. Sem mudanca em usuarios, permissoes, PINs, valores reais ou registros de pedidos durante validacao. Sem commit, staging, push ou publicacao externa.

Entrega que ja estava em rota antes da atualizacao recebe identificador proprio ao ser confirmada, sem inferir outros pedidos daquela saida. Pedidos finalizados anteriormente conservam a conclusao. O recebimento no atendimento e a conferencia no caixa continuam usando os acessos existentes; o fluxo nao concede acesso financeiro ao entregador.
