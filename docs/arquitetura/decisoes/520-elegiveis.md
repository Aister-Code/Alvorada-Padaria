# DEC520 — elegíveis e cobertura

1. OrderChanges: Adicionar itens a partir da ficha expandida ou edição coletiva em Balcão/PDV, Delivery/Atendimento/Cardápio, Mesas e Encomendas. O cabeçalho já existe; corrigir posição pela camada comum.
2. EncomendaForm: Adicionar produto com cabeçalho existente, mesma camada e corpo em fluxo.
3. OrderDraftResume/BalcaoOrderConfirmation: páginas em fluxo que compartilham a camada; preservar retomada/revisão e retorno.
4. OperationalProductPicker, OperationalSaleEntry, OperationalItemEditor e OrderConfiguredItemEditor: produto e pizza usam descendentes fixos com top/height próprios. Conferir que a correção no pai não some novamente a altura da tarja.
5. CounterOrderPayment: página fixa já consome top/height; verificar sem deslocamento duplo e sem alteração financeira.
6. OrderItemExchange: usa a mesma camada para escolha. Herda deslocamento; não alterar conteúdo, comandos ou inventar cabeçalho novo neste ajuste de posição.

Fora de escopo: catálogo público, inclusão nativa embutida em Mesas sem OperationalCatalogLayer, novos textos/menus, alterações de seleção, pedidos, pagamento, autorização ou backend.

Implementação concentrada em OperationalCatalogLayer.tsx e testes do mesmo componente. Demais consumidores permanecem protegidos e são referências/verificações.
