# DEC-CATALOGO-514 — elegíveis

Aplicação pelos componentes canônicos, lista comunicada na conversa antes de editar implementação:

| Contexto | Composição existente | Aplicação |
| --- | --- | --- |
| Balcão/PDV, Retirada | presencial/page.tsx | Metadados recolhidos; itens, Total e ações da expandida |
| Mesas/comandas | presencial/page.tsx e TablesPanel | Cabeçalho quando recolhido; separação e ações da conta/pedido expandido |
| Delivery e recepção interna | DispatchPanel, OrderTracking | Identificação e margens conforme composição configurada |
| Encomendas | encomendas/page.tsx | Grade/lista, ficha e ações |
| Caixa/Financeiro | FilaPedidoCard, FinanceQueue | Fichas compartilhadas, preservando controles financeiros |
| Pesquisa/destino | OrderSearchResults e OrderSearchDestination | Identificação recolhida e ficha no ambiente de destino |
| Conferência, correções e produção | OrderConferenceBoard, OrderCorrectionQueue, PresencialWorkPanel/CatalogWorkPanel | Somente as fichas que usam a composição compartilhada e já expõem itens/total ao perfil |
| Edição em diálogo | OrderChanges via OrderActionRow | Apenas normalização de largura da linha canônica de ações, sem novo espaçamento ou dado no editor |

Restrições: não alterar quantidades, personalizados, totais, recebimentos, permissões, etapa, histórico nem contadores. Separação antes do Total só na ficha operacional expandida com lista e itens; não no compacto, rascunho ou sem lista. Quando já alinhados, os CTAs preservam a posição; linha ocupa margens do conteúdo e controles auxiliares continuam disponíveis. Dia/noite, mobile/desktop e fontes proporcionais existentes.
