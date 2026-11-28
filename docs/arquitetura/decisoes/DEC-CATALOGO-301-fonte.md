# DEC-CATALOGO-301 — Venda por peso no PDV

Status: approved_later. Fonte: resposta explicita nesta conversa em 08/10/2026.

Pergunta: Para mortadela, mucarela e apresuntado, nesta etapa de nome e imagem, deixo preco e pesagem pendentes para o gerente? O PDV atual ainda nao aceita peso fracionado.
Resposta do usuario: Implementar tambem venda por peso no PDV agora.

Implementacao: produto declara saleUnit kg, peso positivo em quilogramas com precisao de gramas (exemplo 0,250 kg). Servidor valida quantidade contra a unidade do produto; produtos por unidade continuam inteiros positivos. Preco provisorio R$ 1/kg com revisao no Centro de Atencao conforme DEC-CATALOGO-288. Total arredondado em centavos a cada linha; snapshots preservam unidade, peso e preco/kg para editar carrinho, confirmar e fechar. Reutilizar CatalogItemQuantity e OrderItemCard canonicos. Unidade opcional nos registros antigos equivale a unidade; nenhuma reescrita em massa do banco.

Fontes de implementacao verificadas: convex/catalog/bagResolver.ts (resolucao comercial), convex/venda/cart.ts (PDV), convex/venda/pedidos.ts (quantidade/snapshot), convex/venda/configuredItems.ts (persistencia e agrupamento), src/pages/catalog/_components/CatalogItemActions.tsx (controle canonico), ProductSheet.tsx (selecao), OrderItemCard.tsx (recibo). Testar fracionamento, arredondamento, rejeicao de quantidade invalida, preservacao de antigos registros e idempotencia/confirmacao existentes.

## Evidencia de validacao — 08/10/2026

Testes de peso cobrem inclusao, agrupamento por gramas, edicao, confirmacao idempotente, rejeicao de quantidades invalidas e arredondamento exato em centavos. Regressoes de PDV, caixa, catalogo e fichas: rodada final de nove arquivos com 128 testes aprovados. Verificacao final dos helpers, resolucao comercial, pedidos, imagens e migracao: seis arquivos com 84 testes aprovados. TypeScript, build Vite e ESLint aprovados.

Conferencia no componente real ProductSheet, em preview local sem mutacao de pedidos: Mortadela Bolonha 0,250 kg, preco R$ 1,00/kg, CTA e recibo R$ 0,25. Unidade opcional em registros antigos preserva o comportamento de venda por unidade. Comparacao das exportacoes do banco preservou os 679 registros existentes, sem alteracao ou exclusao; somente os onze produtos autorizados foram incluidos.
