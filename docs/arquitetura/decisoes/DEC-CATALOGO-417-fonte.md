# DEC-CATALOGO-417 — Mapa numerado das telas do pedido

Status: approved_later. Data: 21/10/2026.

## Fonte humana verificável

O usuário aprovou nesta conversa: “Aprovado, faça o mapa do caminho do pedido, começando por Entrada/Atendimento, com situação atual, pontos confusos e proposta de ajuste. Vamos validar tela por tela antes de implementar. Inclusive a tela de aviso de pendencias esta ultra confusa, precisa ser verificada tbm, vamos avaliar todas as telas possiveis de cada etapa, fazendo etapa por etapa, inclusive enumere pra nao nos perdermos, ok?”

Complemento explícito: “obs.: qndo clica em ciente aparece a mensagem de quen nao foi possivel registrar a ciencia”.

Evidência: imagem recebida nesta conversa, C:/Users/aiste/AppData/Local/Temp/codex-clipboard-6c412d7d-b88f-4f3f-b266-16b6df6e0fae.jpg. Preservar cópia em docs/arquitetura/jornada-do-pedido/fontes/00-01-pendencias.jpg. O print mostra Delivery/Entrega, Pendências para sua atenção · 2, Correção · #000002, Ciente/Abrir correção, erro ao registrar ciência e uma segunda entrada Impedimento na conferência #000002 com Ciente/Ver resposta.

## Alcance aprovado

- Criar um mapa persistente e numerado das etapas e superfícies possíveis: filas, cartão resumido/expandido, formulários, diálogos, avisos, confirmações e estados de erro. Incluir canais de entrada, retirada/mesa/encomenda, correções, percurso e financeiro. Distinguir componentes ativos de código demonstrativo ou não alcançado pela navegação atual.
- Detalhar primeiro Entrada/Atendimento e os avisos transversais apontados no print. Para cada item: situação atual verificável, confusão constatada ou hipótese identificada, proposta, responsável/próxima ação e condição de validação. As demais etapas ficam inventariadas para análise posterior, sem fingir validação visual completa.
- Usar identificadores estáveis por etapa e tela. Manter um registro de validação humana; a aprovação do mapa não aprova as propostas individuais nem sua implementação.
- Diagnosticar 00.02/Ciente por leitura da ligação entre AdministrativeArrivalNotice.confirm e central.acknowledgeNotification. Não executar a mutação em pedido real para reproduzir a falha. Documentar a proposta de alinhar as ações da interface ao contrato do servidor, preservando autorização e fatos operacionais.
- Nenhuma mudança de produto, copy, aparência, permissão, banco, pedido ou preview nesta tarefa. O teste operacional de DEC416 fica como contexto anterior; esta revisão não continua nem reinicia o ciclo do #000002.
- Preservar baseline e alterações anteriores. Reaproveitar as fontes canônicas e decisões vigentes; registrar propostas como pendentes. Executar npm run guard:all no fechamento. Sem staging, commit ou push.

## Fontes locais verificadas

App.tsx/navegação; catalog-reception/page.tsx/Reception; CatalogReceptionPanel e CatalogAcceptance; OrderTracking/CatalogOperationalOrderCard; NovoPedidoModal, VendaPage e OrderReview; presencial/page e TablesPanel; encomendas/page e contracts; ProductionPage, CatalogWorkPanel e PresencialWorkPanel; OrderConferenceBoard; DispatchPanel e DispatchReceiptControl; OrderCorrectionQueue/Actions; FinanceQueue/PaymentControl; AdministrativeArrivalNotice, AttentionCenterPanel, AdministrativeInbox e convex/administration/central.ts.

Decisões de referência: DEC-CATALOGO-389 (escolha em Prontos), 395/397 (correções e retorno), 412 (ordem de leitura), 413 (escolha/troca), 414 (conferência e recusa). As propostas de revisão do mapa não substituem essas regras até aprovação explícita por tela.
