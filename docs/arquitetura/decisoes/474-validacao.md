# DEC-CATALOGO-474 — retirada principal e Entregue factual

Decisões usadas: DEC-CATALOGO-474, DEC-CATALOGO-473, DEC-CATALOGO-472, DEC-CATALOGO-412, DEC-CATALOGO-340. Fonte humana, proposta e limites em [DEC-CATALOGO-474-fonte.md](DEC-CATALOGO-474-fonte.md).

## Implementação

A ficha do Balcão usa journeyStage, já retornado pela consulta que alimenta filas e contadores, para apresentar Entregue após o fato físico, incluindo conclusão factual de pedidos ativos. O estado financeiro continua separado em CounterOrderPayment: receber não entrega, retirar não confere o Caixa e Pago continua exigindo recebimento factual e saldo zerado. Contextos históricos legados, cancelamentos, Mesas e rascunhos conservam suas regras.

Nos pedidos elegíveis de Prontos, CounterOrderReadyAction ocupa o slot primário existente. Há apenas um caminho por pedido: OrderConferencePrimary mantém a revisão/liberação e suas permissões quando há conferência; ausência de registro usa somente a ação serve do PaymentControl existente. A consulta indefinida não libera fallback. A prontidão financeira continua derivada de conferenceReleased; a retirada não ignora conferência exigida, mudança de conteúdo, cancelamento, serviço anterior, entrega externa ou comanda de mesa.

A cópia Confirmar retirada e o DeliveryActionButton são compartilhados entre os dois caminhos. Não há novo endpoint, controle local alternativo, pré-condição de recebimento adicionada ou mudança de backend. Versões, fingerprints aplicáveis, idempotência, papéis, unidades, histórico e feedback permanecem nativos. A ficha bloqueia outras ações em voo. A seleção de Prontos é liberada após sucesso para não reinserir o snapshot antigo; a política de retenção de edições/paginação em andamento permanece. A tela financeira do Balcão deixa de repetir a ação física, mantendo as demais ações e os outros consumidores com o padrão anterior.

## Validação

171 testes aprovados em seis suítes: page.test.tsx (42), CounterOrderPayment.test.tsx (19), CounterOrderReadyAction.test.tsx (7), OrderConferenceActions.test.tsx (25), OrderPaymentDetails.test.tsx (23), OrderSummaryCard.test.tsx (55). TypeScript e ESLint aprovados. Testes cobrem etapa delivered/completed, liberação da seleção antiga, roteamento de papéis, consulta pendente, conferência, autorização revogada, erros, operação em voo, repetição idempotente, ausência de retirada duplicada e preservação de Mesas/histórico/rascunhos.

Verificação com componentes reais e Convex em memória, sem pedidos reais: no dia, a ação direta retirou o pedido pronto/pago; Prontos passou 1→0 e Entregues 0→1, sem ficha antiga reinserida. Em Entregues, a ficha mostrou Entregue e Pago. No modo noite, conferência pendente mostrou Pedido conferido; a revisão e a liberação nativas foram executadas antes de aparecer Confirmar retirada. A confirmação física manteve Pago e reproduziu os contadores 1→0/0→1. Não houve cobrança ou conferência de Caixa automática.

A largura mobile efetiva foi 319px no dia e 319px na noite, com largura do documento igual à viewport e controles nas proporções canônicas. Há rolagem natural para fichas altas. Capturas 01–07 e ui-verificacao.json estão em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-retirada-474. O módulo novo da aplicação principal respondeu HTTP 200 em https://padaria.local:5173/.

Prévia isolada: https://padaria.local:5201/.codex/qa/474-mobile.html; modo noite com ?theme=night&case=conference-pending. As recargas iniciam novos dados de teste. O servidor anterior de demonstração foi substituído para liberar memória; a aplicação principal continua disponível.

Comando obrigatório de fechamento: npm run guard:all, com saída integral em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-retirada-474/guard-all.log. A auditoria consolidada está em [474-auditoria.json](474-auditoria.json). Linha de base capturada antes das alterações funcionais, preservando o trabalho anterior. Sem staging, commit ou push.
