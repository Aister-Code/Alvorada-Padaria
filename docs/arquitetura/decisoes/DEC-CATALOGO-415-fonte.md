# DEC-CATALOGO-415 — Regularização dos cinco pedidos sem entregador

Status: approved_later. Data: 20/10/2026.

## Fonte humana verificável

Nesta conversa o usuário aprovou: “Aprovado, registre a nova decisão e regularize os pedidos #000002 a #000006 em Prontos, preservando o histórico, para escolher o entregador e seguir com Conferido → Recebido / Não recebido, dia e noite.”

Evidência visual: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-fda45a07-ae27-4e31-8be7-4d08a5b8a18e.jpg. O pedido #000002 estava na Entrega com Aguardando entregador. Consulta local somente leitura confirmou os cinco pedidos do catálogo Matriz com preparo e conferência/liberação antigos, sem orderDispatches. #000002 a #000005 foram liberados em 16/10/2026; #000006 em 19/10/2026.

## Exceção aprovada e alcance

Esta decisão autoriza somente a regularização administrativa dos cinco pedidos identificados, substituindo, para eles, a restrição de DEC413 contra migração de pedidos antigos. A escolha inicial continua em Prontos; não inserir um seletor inicial na Entrega nem alterar outros pedidos.

- Fazer backup consistente antes da execução. Operação interna administrativa, com prévia somente leitura, revisão/versionamento, lote atômico e repetição sem efeito adicional. Conferir número, unidade, vínculo, preparo, conteúdo conferido e ausência de entregador, serviço, cancelamento, impedimento ou correção ativa; divergência impede a execução.
- Retirar apenas a liberação atual e recolocar a conferência em pending/Prontos. Reutilizar como confirmação o fato de conferência já existente na liberação combinada, com seu autor e horário originais; não fabricar conferência física, recebimento, recusa, designação ou fatos financeiros. Preservar eventos, preparo, itens, valores, mídias e operadores.
- Arquivar no próprio registro a decisão, horário administrativo, versão e liberação anteriores, incluindo a confirmação anterior quando existente. Expor a regularização no histórico compartilhado sem atribuí-la a um operador que não executou a ação. Manter cópias verificáveis antes/depois e provar que apenas as cinco conferências mudaram.
- Reutilizar OrderConferencePrimary/ConferenceConfirmation/CourierAssignment para escolher em Prontos e encaminhar; depois DispatchReceiptControl para Conferido → Recebido / Não recebido. As regras de posse, permissões, Correções, retorno autorizado, mídias e validações de DEC389/413/414 permanecem. Os mesmos componentes atendem dia/noite; nenhuma variante visual nova.
- A execução desta regularização altera os cinco pedidos por instrução explícita do usuário. Não usar pedidos reais para simular a escolha, recebimento ou recusa; esses passos ficam para a operação normal.

Fontes locais: fulfillment.ts/conferenceSource e conferenceReadyForCourier; fulfillmentContracts.ts/confirmedConference; serviceJourney.ts/readServiceJourney; schema.ts/orderConferences; orderHistoryPrelude.ts; OrderConferenceBoard.tsx/ConferenceConfirmation; DispatchPanel.tsx e DispatchReceiptControl.tsx. Evidências externas em %LOCALAPPDATA%/AlvoradaERP/qa415.

## Validação

Testar prévia sem escrita, preservação do fato e eventos, entrada em Prontos, escolha sem encaminhamento antecipado, recebimento bloqueado até nova liberação, sequência posterior, idempotência inclusive após progresso normal, lote atômico e conflitos/escopo inelegível. Executar regressões canônicas dia/noite, lint, formatação, build e npm run guard:all. Ativar exclusivamente no backend local existente, sem codegen, índices removidos, credenciais, usuários ou permissões alterados. Sem staging, commit ou push Git.
