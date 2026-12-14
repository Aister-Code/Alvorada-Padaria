# DEC-CATALOGO-458 — completar o padrão de quantidades

Fonte humana nesta conversa em 25/10/2026, após a auditoria das lacunas da DEC457:

> implemente passo a passo e confira se todos foram implementados ao final

A autorização refere-se à lista apresentada imediatamente antes: detalhe do acompanhamento; adicionais das fichas completas; adicionais projetados de pedidos antigos; resumos do Caixa; produtos de Encomendas; novos eventos do atendimento presencial; resumos de conferência e entrega; impressão de produção; comprovante e contagens de progresso. Inclui o componente anterior do WhatsApp para não reintroduzir o padrão antigo se for reutilizado, distinguindo-o da tela ativa de Conversas.

## Regras aprovadas

1. Completar `01 un.` a `09 un.`, 10 ou mais sem truncamento, em quantidades estruturadas. Nas contagens manter item/itens com zero inicial; no progresso usar 01/02 itens. Preservar zero, pesos, valores, dados e validações.
2. Compartilhar o formatador puro entre servidor, telas e impressões. Não criar estilos, controles ou layouts novos. Modos dia e noite usam a mesma regra de apresentação.
3. Formatar os adicionais a partir dos dados numéricos disponíveis. Não interpretar nem reescrever texto livre, nomes ou mensagens históricas armazenadas. Registros anteriores permanecem intactos; novos eventos automáticos passam a ser gerados no padrão aprovado.
4. Conservar os identificadores de versão da conferência: textos compatíveis com a representação anterior podem continuar exclusivamente no cálculo interno de fingerprint. Não expor essa representação nas leituras e documentos novos. Preservar concorrência, autorização e idempotência.
5. Na impressão, padronizar a quantidade; conservar o sinal matemático entre quantidade e preço unitário. Manter metadados kg e o formato existente de pesos, inclusive 1,000 kg. Não executar impressão física nem operações financeiras para esta verificação.
6. Auditar novamente todas as ocorrências de quantidade com x/× e os consumidores, classificando como corrigido, compatibilidade interna ou histórico literal. Não declarar cobertura visual universal a partir de uma varredura textual.

## Evidências verificáveis da auditoria

- `src/pages/acompanhamento/_components/ItemLinhaDetalhe.tsx`: detalhe usa × antes da quantidade.
- `convex/catalog/preparationRecipe.ts`: adicionais numéricos usam x, consumidos em catálogo, PDV, mesas e produção.
- `src/pages/venda/_components/Carrinho.tsx`: adicionais do snapshot anterior concatenam quantidade e x.
- `convex/operations/orderCardHelpers.ts`: resumo breve usa quantidade × produto.
- `convex/encomendas/orders.ts`: resumo usa o formatador antigo compartilhado.
- `convex/venda/presencial.ts`, `mesas.ts`, `cart.ts`, `convex/operations/operationalOrderPolicy.ts`, `conferenceDivergences.ts`, `fulfillment.ts`: textos automáticos de quantidade.
- `convex/operations/fulfillment.ts`: fingerprint presencial incorpora os detalhes projetados dos itens; preservar sua representação anterior internamente.
- `src/pages/operations/productionPrinting.ts` e `receiptPrinting.ts`: documentos de impressão.
- `src/pages/production/ProductionItemCard.tsx`, `ProductionBoard.tsx` e acompanhamento: contagens de progresso.
- `src/pages/whatsapp/page.tsx`: componente anterior ainda possui quantidades com x; exportação default atual abre Conversas/NativeInbox.

Esta decisão amplia o escopo da DEC457 para as projeções do servidor, geração de eventos e impressões listadas. Não substitui as regras de quantidade, peso e preservação do histórico das decisões anteriores.
