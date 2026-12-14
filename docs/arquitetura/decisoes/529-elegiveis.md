# Elegíveis DEC529

- [x] Delivery do catálogo: ficha expandida e menu autorizado.
- [x] Delivery do PDV: ficha expandida e menu autorizado.
- [x] Preparo, prontos e demais filas que utilizam a ficha operacional comum.
- [x] Expedição/Delivery e Caixa: endereço único e recebido/cobrança diferenciados.
- [x] Encomendas com entrega: endereço, cidade excepcional e prazo preservado; prazo é linha estática quando o endereço já está visível.
- [x] Cabeçalho: contato, endereço, metadados e atendente com espaçamento uniforme; cidade ausente não é inferida.
- [x] Parcial, integral, sem recebimento e problema financeiro; sem alterar valores. Cancelado preserva endereço histórico sem sugerir nova cobrança.
- [x] Dia/noite; mobile/desktop; recolhida e catálogo comercial preservados.
- [x] Validação automatizada e visual, baseline preservada, publicação no backend local e HTTPS. Resultado do guard em `529-auditoria.json`.

Aplicação por componente compartilhado: `OrderSummaryCard`, `InlineOrderSection`, `OperationalOrderFacts`, `OrderActionsMenu` e projeção `operationalCardSummary`. Conferência visual: pedido fictício do PDV na Recepção, dia/mobile e noite/desktop, cidade local e Ji-Paraná; demais superfícies cobertas pela integração comum e testes. Nenhum pedido real foi alterado na demonstração.
