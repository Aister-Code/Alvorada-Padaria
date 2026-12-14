# DEC-CATALOGO-418 — Validação de Recebidos e avisos e revisão do cartão

Status: approved_later. Data: 21/10/2026.

## Fonte humana verificável

O usuário aprovou nesta conversa: “Aprovado, registre a validação da 01.01 e dos avisos 00.01 a 00.03. Vamos para a 01.02 — Cartão resumido, mostrando como está hoje e a proposta antes de implementar.”

A apresentação imediatamente anterior definiu os seguintes pontos para validação:

1. Contexto Atendimento com a fila Recebidos em destaque, na visão do atendimento.
2. Lista como padrão no celular e Grade disponível. O refinamento interno do cartão permanece na 01.02.
3. Avisos 00.01 compactos, com contagem separada de pedidos e atualizações, agrupamento somente com relação verificável e identificação dos avisos de outras etapas. Não eliminar fatos distintos nem ocultar bloqueios operacionais.
4. Aviso 00.02: Abrir correção nas correções; retirar a ciência que o servidor rejeita nesse tipo de entrada. Preservar ciência nos tipos que a admitem, regras do servidor e permissões.
5. Aviso 00.03: abrir o pedido correto e preservar fila e busca na volta. Bloqueios também devem aparecer junto ao pedido afetado.
6. Musgo no dia e grafite com controles cinza à noite, em continuidade às decisões vigentes.

Referência visual aprovada: arquivo local C:/Users/aiste/.codex/visualizations/2026/10/20/01a15ab8-9292-7803-a72a-c733a36870b4/recebidos-comparacao.html, variante “Proposta · foco na fila”. SHA-256: 8b896a968caeadbdd8a25d54a33c6c13e1dc19c8472556e629d14100d1f74960. A interação entregue na conversa identifica essa variante como selecionada. O esquema atual usava o código e o print de Entrega; os cartões eram ilustrativos, sem representar pedidos reais da fila Recebidos.

## Alcance aprovado nesta tarefa

- Registrar a validação humana de 01.01, 00.01, 00.02 e 00.03 no mapa e no capítulo de Entrada/Atendimento.
- Manter implementação e aceite do resultado pendentes. A aprovação da apresentação da lista não aprova o refinamento do cartão nem autoriza implementar o produto durante a revisão documental.
- Detalhar a 01.02 com situação verificável no componente canônico, riscos e uma proposta de hierarquia para validação. Identificar como proposta qualquer novo posicionamento, agrupamento, copy ou comportamento de resumo.
- Mostrar o cartão resumido atual na Grade e explicar que a Lista atual monta os detalhes/apoio. A proposta de resumo na Lista precisa de validação própria.
- Não alterar código de produto, permissões, banco, pedidos, preview ou regras de aceite. Nenhuma ação operacional de exemplo deve ser executada.
- Preservar baseline, branch, HEAD e staging. Executar npm run guard:all e comparação de escopo no fechamento.

## Fontes locais da análise de 01.02

- src/pages/catalog/_components/OrderSummaryCard.tsx: OperationalOrderHeading, gridSummary, showBody, header/tools, summary, footer e fluxo operational.
- src/pages/catalog/_components/OrderTracking.tsx: CatalogOperationalOrderCard, dados, ferramentas, atenção por alteração/cancelamento e CTA contextual.
- src/pages/operations/OrderActionsMenu.tsx: cancelamento integrado, condição do retorno e ações comerciais autorizadas.
- src/pages/whatsapp/CatalogReceptionPanel.tsx: integração de OrderActionsMenu e CatalogAcceptance compact.
- src/pages/whatsapp/CatalogAcceptance.tsx: Aceitar/Revisar, versão, bloqueios, busy e feedback existentes.
- docs/arquitetura/decisoes/DEC-CATALOGO-417-fonte.md e docs/arquitetura/jornada-do-pedido/01-entrada-atendimento.md: revisão por ID e referências S03/S04/S15.

A proposta 01.02 permanece pendente de aprovação humana; esta decisão não a aprova por antecipação.
