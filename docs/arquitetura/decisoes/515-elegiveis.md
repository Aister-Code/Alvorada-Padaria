# DEC-CATALOGO-515 — elegíveis

Lista comunicada antes de editar: pizza simples, pizza com dois sabores, outros produtos configurados e itens simples/legados, nas entradas autorizadas de Balcão/PDV, Mesas/comandas, Retirada, Delivery/Atendimento, Encomendas e demais áreas internas.

- OrderChanges.OrderChangeEditor fornece o preço manual em uma única origem e encaminha para OrderConfiguredItemEditor/PizzaBuilder/ProductSheet ou OperationalSaleLineDialog. O campo sai desses corpos e passa ao menu individual, com a elegibilidade existente.
- Configurados: headerActions já existente recebe o menu e conserva remoção. Os editores do cardápio e seus rodapés permanecem protegidos.
- Simples/legados: slot opcional headerActions de OperationalSaleLineDialog, encaminhado ao diálogo canônico. Quantidade, nota e subtotal existentes preservados.
- Demais entradas OperationalRegisteredLineEditor, novo PDV e consumo ainda não registrado que não ofereciam preço manual não recebem essa permissão nem uma nova ação.
- Preço automático, editor bloqueado, conflito e perfis sem elegibilidade não passam a editar valores. Aplicar preço só prepara o rascunho; confirmar/salvar a alteração continua no fluxo existente.
- Dia/noite, mobile/desktop, unidade/peso. Sem mudanças de etapa, contadores, histórico ou valores calculados.
