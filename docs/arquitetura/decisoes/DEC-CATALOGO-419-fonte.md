# DEC-CATALOGO-419 — Validação do cartão e revisão dos itens

Status: approved_later. Data: 21/10/2026.

## Fonte humana verificável

O usuário aprovou nesta conversa: “Aprovado, registre a validação da 01.02. Vamos para a 01.03 — Pedido expandido e detalhes dos itens, mostrando como está hoje e a proposta antes de implementar, dia e noite.”

A apresentação anterior propôs para a 01.02:

1. Identificação compacta com nome completo e número/horário juntos abaixo.
2. Quantidade e total na mesma faixa, eliminando a caixa interna.
3. Aceitar ou Revisar em destaque e conversa/expansão em controles tonais menores.
4. Impressão e cancelamento/solicitação em Mais ações conforme as permissões; autorizações pendentes continuam perceptíveis.
5. Lista iniciando resumida; expandir revela Pedido antes da ação principal e informações de apoio depois. Manter os avisos necessários e a mesma hierarquia dia e noite.

Referência: C:/Users/aiste/.codex/visualizations/2026/10/20/01a15ab8-9292-7803-a72a-c733a36870b4/cartao-resumido-comparacao.html, variantes Atual · Grade e Proposta · Resumo. SHA-256: 8baa91ef0d9a18134b7d5d090dfd24f5f460e215c148ee6d9ba71e6814718d0c. A referência é esquemática e usa dados ilustrativos; não representa uma operação executada em pedidos reais.

## Alcance aprovado nesta tarefa

- Registrar 01.02 como proposta validada, com implementação e aceite do resultado pendentes, preservando a aprovação anterior de 01.01 e 00.01–00.03 em DEC-CATALOGO-418.
- Avançar para a análise detalhada de 01.03, incluindo situação atual, pontos confusos ou riscos identificados, proposta e comparação visual dia/noite para validação própria.
- Reutilizar como fontes os componentes canônicos e a projeção autorizada de itens. Preservar nome, quantidade/unidade, preço disponível ao perfil, tamanho/opção, borda, adicionais, retiradas, observação e vínculo de cada metade/global. Não confundir composição original com a configuração solicitada.
- Manter 01.03 pendente de aprovação humana. Nenhuma nova hierarquia, copy, expansão automática ou agrupamento de ferramentas desta análise está aprovado por antecipação.
- Não alterar código de produto, banco, pedidos, permissões ou preview mobile. Não testar aceite, exclusão, edição ou ações de preparo em pedidos reais nesta tarefa.
- Preservar alterações anteriores, baseline, branch, HEAD e staging; executar npm run guard:all no fechamento.

## Fontes locais de 01.03

- src/pages/catalog/_components/OrderSummaryCard.tsx: gridSummary, showBody e fluxo Pedido → footer → apoio.
- src/pages/catalog/_components/OrderTracking.tsx: parts.pedido inicialmente false e CatalogOrderItemsSection controlada.
- src/pages/catalog/_components/InlineOrderSection.tsx: abertura independente e montagem da consulta após expansão.
- src/pages/catalog/_components/OrderItemsPreview.tsx: CatalogOrderItemsSection/CatalogItems e adaptadores autorizados; carregamento, ferramentas condicionais e exclusão.
- src/pages/catalog/_components/OperationalItemCard.tsx e OrderItemCard.tsx: composição, tamanho, borda, escolhas por seção, nota e apresentação do preço.
- convex/catalog/preparationRecipe.ts: projeção de cada metade, pizza inteira, adicionais, retiradas e observação; convex/catalog/bagContracts.ts e operations/orderCardHelpers.ts: valores persistidos e contagem factual.
- src/pages/operations/OrderSectionActions.tsx e OrderActionsMenu.tsx: ferramentas comerciais e permissões.
- docs/arquitetura/jornada-do-pedido/01-entrada-atendimento.md: critérios por ID e dependências com 01.02/01.07/01.09.

A aprovação da 01.02 não aprova o conteúdo proposto da 01.03 nem autoriza implementação durante esta revisão documental.
