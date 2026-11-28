# DEC-CATALOGO-379 — Avisos, chat e Encomendas

Status: approved_later. Fonte: conversa local de 16/10/2026, aprovação explícita do usuário.

> aprovado, implemente as duas propostas: ajustes dos avisos e chat e card de Encomendas, em Grade/Lista, no modo dia e noite, mantendo as autorizações que jah temos e comunicando cada etapa concluída.

## Propostas aprovadas na avaliação imediatamente anterior

1. Retirar o aviso agregado de assuntos aguardando atenção do topo, mantendo a contagem em Pendências e preservando alertas persistentes que exigem decisão.
2. Colocar a conversa na extremidade direita da linha do nome do cliente, com sinal de nova mensagem ou atendimento pendente. Abrir a conversa não encerra atendimento. Preservar os atalhos de conversa por fila.
3. Card próprio Encomendas no painel do gerente; Hoje, Amanhã e Próximas, ordenados pelo prazo.
4. Resumo com cliente, produto, quantidade e data/hora de entrega ou retirada; detalhes expansíveis com escolhas, peso/unidades, decoração, observações e fotos de referência.
5. Sinal recebido e saldo restante derivados dos recebimentos efetivamente registrados, sem marcar valores como pagos por simples preenchimento.
6. A confirmar → Agendadas → Em preparo → Prontas → Concluídas. Integrar ao pedido, produção, conferência, entrega/retirada, financeiro e conversa existentes; não duplicar estes serviços.
7. Grade/Lista, dia/noite, componentes canônicos e permissões existentes. Preservar usuários, PINs, funções e alterações autorizadas anteriores.

## Fontes locais de implementação

- `src/pages/dashboard/_components/ManagerSectorCard.tsx`: card canônico de setor e tons diurnos/noturnos.
- `src/pages/catalog/_components/OrderSummaryCard.tsx`, `OrderQueueLayout.tsx`, `InlineOrderSection.tsx`: Grade/Lista e expansões.
- `convex/venda/configuredItems.ts`, `convex/venda/presencialPreparation.ts`: preço autoritativo e produção por posto.
- `convex/operations/fulfillment.ts`, `serviceJourney.ts`, `finance.ts`: conferência, entrega e recebimentos reais.
- `convex/clients/registry.ts`, `convex/chat/nativeAccess.ts`: vínculo privado do cliente; telefone isolado não comprova propriedade do chat.

Escopo: cadastro de encomenda por colaborador já autorizado, com cliente identificado e produtos configurados do catálogo; confirmação e envio ao preparo explícitos. O fluxo financeiro existente registra sinal/saldo, sem nova política de preço ou baixa automática. Conversa de encomenda usa somente o contexto de cliente vinculado no cadastro, nunca associação por telefone. Sem alterações em usuários ou permissões reais. Novos dados opcionais, sem migrar/apagar pedidos históricos ou cestinhas arquivadas.
