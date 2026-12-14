# DEC-CATALOGO-316 — Títulos do checkout e entrega antes da revisão

Status: approved_later.

## Fonte verificável e autorização

Na conversa local, após aprovar os ajustes de confirmação e pagamento,
o usuário pediu: “a valor da entrega deve ser antes de revisao de pedido.
o titulo da revisao de pedido esta fechar pedido, a aba de dados para
entrega tbm esta com titulo fechar pedido. deveria ajustar esses pontos,
correto?”

O pedido autoriza corrigir esses títulos e antecipar a informação de entrega.
Esta decisão complementa DEC-CATALOGO-315: altera os títulos de dados e revisão,
preservando a confirmação verde, o guia contextual, Pagamento, Revisar pedido
e Enviar pedido já aprovados.

## Aplicação aprovada

- Etapa inicial/retirada: “Seus dados”. Quando Entrega estiver selecionada:
  “Dados para entrega”. Etapa pagamento: “Pagamento”. Conferência final:
  “Revisão do pedido”. Recibo confirmado: “Pedido enviado”.
- Ocultar títulos internos equivalentes quando o cabeçalho já identifica a
  etapa. Preservar os nomes das seções internas e a identificação acessível.
- Mostrar Subtotal, Entrega e Total no dock de Pagamento, acima de Revisar
  pedido. Reutilizar CheckoutReviewTotals com os mesmos valores do checkout.
  Manter o quadro completo na revisão e no recibo. Não calcular outra taxa.
- Suprimir o antigo total isolado no pagamento, que fica duplicado pelo
  quadro canônico. Os detalhes de troco permanecem na área de pagamento e
  no quadro da revisão; o quadro antecipado não emite alerta prematuro.
- Não alterar fluxo, validações, cotação no servidor, confirmação de mudanças,
  persistência, idempotência, envio, cores ou primitivas aprovadas.

## Evidências locais

`src/pages/catalog/page.tsx`: cabeçalho visual-bag-title, checkoutTotals,
advanceCheckout e dock do pagamento.
`CheckoutCustomerStep.tsx`, `CheckoutPaymentStep.tsx` e
`CheckoutReviewSummary.tsx`: seções e quadro financeiro canônicos existentes.
`checkout.test.tsx` e `customerContext.test.tsx`: integração isolada com dados
de teste, entrega urbana/rural, retirada, revisão, mudança de taxa e envio.
