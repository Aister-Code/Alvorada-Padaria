# DEC-CATALOGO-624 — Formas de pagamento em destaque no Em preparo

Aprovação nesta conversa: “Aprovado, pode usar a DEC-CATALOGO-624, atualizar o contrato e implementar as formas de pagamento conforme o Visualize, com mais destaque na ficha recolhida. Valide e atualize o mobile pra eu conferir no Redmi.”

## Fontes

- Visualize aprovado em C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/delivery-em-preparo-formas-de-pagamento.html, SHA-256 72C6B08AA137ABC5F04723BE7E5104BF00B4B47741E1A828642D07A2E471F7AE.
- DEC-CATALOGO-623 para a ficha mobile de Em preparo e seus controles.
- convex/operations/orderDeliveryModel.ts e convex/operations/paymentPlan.ts para preferências, recebimentos, saldo e situações reais.
- src/pages/catalog/_components/OrderDeliveryPayment.tsx e src/pages/operations/OperationalFinancialBadge.tsx para apresentação canônica dos pagamentos.

## Escopo

- Destacar o nome da forma de pagamento na ficha recolhida de Em preparo, usando ícone e selo compacto da situação, conforme o Visualize.
- Distinguir Pix, cartão de crédito, cartão de débito, dinheiro e pagamento dividido. Usar Pago, Aguardando, Na entrega, A receber, Parcial e Conferir conforme os fatos registrados.
- Nos exemplos de dinheiro e dividido, apresentar os dados de troco e das parcelas recebidas e a receber quando aplicáveis. Preservar a origem dos valores, as permissões e os cálculos existentes.
- Apresentar Pagamento a definir para registros sem uma forma identificada. Divergências de pagamento usam a situação de conferência.
- Reutilizar o componente e o selo financeiros canônicos. Preservar o padrão anterior dos demais consumidores.
- Validar as formas de pagamento, situações, dados legados e larguras mobile e atualizar a prévia HTTPS usada no Redmi.
