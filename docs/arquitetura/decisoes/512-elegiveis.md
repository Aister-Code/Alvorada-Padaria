# DEC-CATALOGO-512 — elegíveis apresentados antes da implementação

A apresentação é única em OrderCardFinancialSummary, usada por OrderSummaryCard. Os leitores atuais determinam se há pagamento parcial factual e autorizado; esta tarefa não adiciona dados financeiros a nenhuma tela.

| Local | Fonte existente | Alcance |
| --- | --- | --- |
| Balcão/PDV — pedidos já abertos | presencial/page.tsx, CounterOrderPayment, OrderPaymentDetails | Retraído e expandido, filas aplicáveis |
| Mesas/comandas | presencial/page.tsx, TablesPanel.tsx, OperationalAccountPayment | Resumo retraído e conta expandida |
| Retirada | presencial/page.tsx, OrderPaymentDetails | Filas e ficha operacional |
| Delivery | operations/DispatchPanel.tsx | Atendimento, despacho e acompanhamento interno |
| Encomendas | encomendas/page.tsx | Fichas com recebimento parcial |
| Caixa/Financeiro | caixa/_components/FilaPedidoCard.tsx, operations/FinanceQueue.tsx | Resumos já disponibilizados ao perfil |
| Pesquisa de pedidos | operations/OrderSearchResults.tsx, GeneralHistorySearch/OrderSearchDestination | Miniaturas com pagamento e ficha no destino atual |
| Conferência e correções | operations/OrderConferenceBoard.tsx, OrderCorrectionQueue.tsx e componentes que compõem suas fichas | Apenas onde o resumo Parcial já é fornecido |
| Produção | production/PresencialWorkPanel.tsx, CatalogWorkPanel.tsx | Apenas se o servidor já fornecer resumo parcial ao perfil autorizado |

Aplicação pela composição canônica em mobile/desktop, grade/lista e dia/noite. As telas de recebimento, eventos do histórico, valores dos itens, tags Pago, Rascunho e etapas mantêm seus padrões. Sem recebimento, quitação completa, saldo inconsistente ou ausência de permissão não passam a exibir Parcial.
