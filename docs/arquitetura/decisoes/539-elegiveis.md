# DEC539 — Elegíveis

## Aplicação compartilhada

- Delivery: ficha recolhida/expandida e conferência de preparo/recebimento.
- Balcão: ficha recolhida/expandida e conferência equivalente.
- Mesas: fichas/comandas que utilizam o cabeçalho compartilhado e conferência por item.
- Encomendas: ficha e preparo/recebimento equivalentes.
- Conferência final e correções com `OrderConferenceChecklist`.
- Postos Tradicionais, Artesanais, Pizzas e Padaria, sem modificar os vínculos existentes.
- Itens de separação: mesma hierarquia e divisórias, preservando a delegação.
- Dia/noite, escala normal/ampliada e larguras mobile/desktop.

## Fontes de propagação

`PaperPreparationChecklist`: presencial/page, encomendas/page, DispatchPanel, OrderTracking, OrderConferenceBoard e OrderPreparationControl.

`OrderConferenceChecklist`: OrderConferenceBoard, OrderCorrectionActions, OrderCorrectionQueue e OrderCorrectionTasks.

`OrderSummaryCard`: cabeçalho e controles das apresentações internas; rascunhos e catálogo público mantêm seus comportamentos anteriores.

## Preservação

Sem alteração de catálogo, cadastro, senha, permissão, quantidade, preço, pagamento, etapa, histórico, destino, produtor, prazo ou impressão. Nenhum dado de loja será modificado para validar o layout.
